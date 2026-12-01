import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet, MemPackage } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';
import { analyzeGnoFiles, scanLiveRealm } from '../src/scanner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  }
}

function readPackageMemFiles(dirPath, replacements = []) {
  const files = [];
  for (const name of fs.readdirSync(dirPath).sort()) {
    if (name.endsWith('_test.gno')) continue; // deploy production files + gnomod.toml
    if (!name.endsWith('.gno') && name !== 'gnomod.toml') continue;
    let body = fs.readFileSync(path.join(dirPath, name), 'utf8').replace(/\r\n/g, '\n');
    for (const [from, to] of replacements) {
      body = body.replaceAll(from, to);
    }
    files.push({ name, body });
  }
  return files;
}

async function main() {
  loadEnv();
  const pkHex = process.env.GNO_PRIVATE_KEY_HEX;
  if (!pkHex || pkHex.length !== 64) {
    throw new Error('Set GNO_PRIVATE_KEY_HEX in .env (run `npm run wallet:new` first).');
  }

  const rpcUrl = process.env.GNO_RPC_URL || 'https://rpc.onyx.testnets.gno.land';
  const provider = await GnoJSONRPCProvider.create(rpcUrl);
  const wallet = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(pkHex, 'hex')));
  wallet.connect(provider);

  const addr = await wallet.getAddress();
  const bal = await provider.getBalance(addr, 'ugnot');
  console.log(`Deployer Address (onyx-1): ${addr}`);
  console.log(`Balance: ${bal} ugnot (${(Number(bal) / 1e6).toFixed(4)} GNOT)`);

  if (Number(bal) < 5_000_000) {
    throw new Error(
      `Need >= 5 GNOT (5,000,000 ugnot) on ${addr} to deploy package + realm + fund 1 GNOT bounty. Drip free onyx-1 GNOT at https://faucet.gno.land/`
    );
  }

  const riskPkgPath = `gno.land/p/${addr}/verirealm/risk`;
  const realmPath = `gno.land/r/${addr}/verirealm`;

  const fee = { gas_fee: '5000000ugnot', gas_wanted: 50_000_000n };
  const callFee = { gas_fee: '2000000ugnot', gas_wanted: 20_000_000n };
  const maxDeposit = new Map([['ugnot', 40_000_000]]);

  // 1. Deploy reusable pure-Gno package: gno.land/p/<addr>/verirealm/risk
  console.log(`\n[1/5] Deploying pure-Gno package ${riskPkgPath}...`);
  const riskFiles = readPackageMemFiles(path.join(ROOT, 'gno', 'p', 'verirealm', 'risk'), [
    ['gno.land/p/verirealm/risk', riskPkgPath],
  ]);
  const riskMemPkg = MemPackage.create({
    name: 'risk',
    path: riskPkgPath,
    files: riskFiles,
  });
  const riskTx = await wallet.deployPackage(
    riskMemPkg,
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    maxDeposit,
    fee
  );
  console.log('Package deployed! tx hash:', riskTx.hash);

  // 2. Deploy stateful VeriRealm realm: gno.land/r/<addr>/verirealm
  console.log(`\n[2/5] Deploying VeriRealm realm ${realmPath}...`);
  const realmFiles = readPackageMemFiles(path.join(ROOT, 'gno', 'r', 'verirealm'), [
    ['gno.land/p/verirealm/risk', riskPkgPath],
    ['gno.land/r/verirealm', realmPath],
  ]);
  const realmMemPkg = MemPackage.create({
    name: 'verirealm',
    path: realmPath,
    files: realmFiles,
  });
  const realmTx = await wallet.deployPackage(
    realmMemPkg,
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    maxDeposit,
    fee
  );
  console.log('Realm deployed! tx hash:', realmTx.hash);

  // 3. Scan real live onyx-1 realms & anchor deterministic audits on-chain!
  console.log('\n[3/5] Scanning live onyx-1 realms & anchoring attestations via SubmitAudit...');
  const selfMap = Object.fromEntries(realmFiles.filter((f) => f.name.endsWith('.gno')).map((f) => [f.name, f.body]));
  const targets = [
    await analyzeGnoFiles(realmPath, selfMap),
    await scanLiveRealm(rpcUrl, 'gno.land/r/sys/users'),
    await scanLiveRealm(rpcUrl, 'gno.land/r/gov/dao'),
  ];

  const auditTxs = [];
  for (const report of targets) {
    const callTx = await wallet.callMethod(
      realmPath,
      'SubmitAudit',
      [
        report.targetPath,
        report.sourceHash,
        String(report.counts.critical),
        String(report.counts.high),
        String(report.counts.medium),
        String(report.counts.low),
        report.rulesTriggered,
        report.summary,
      ],
      TransactionEndpoint.BROADCAST_TX_COMMIT,
      undefined,
      new Map([['ugnot', 5_000_000]]),
      callFee
    );
    console.log(`Anchored audit for ${report.targetPath} (${report.score}/100 ${report.grade}) -> tx ${callTx.hash}`);
    auditTxs.push({
      targetPath: report.targetPath,
      score: report.score,
      grade: report.grade,
      rulesTriggered: report.rulesTriggered,
      txHash: callTx.hash,
    });
  }

  // 4. Fund a real 1 GNOT (1,000,000 ugnot) Bug Bounty Escrow for our VeriRealm contract!
  console.log('\n[4/5] Funding real 1 GNOT bug-bounty escrow via FundBounty...');
  const bountyTx = await wallet.callMethod(
    realmPath,
    'FundBounty',
    [realmPath],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 1_000_000]]),
    new Map([['ugnot', 5_000_000]]),
    { gas_fee: '1000000ugnot', gas_wanted: 5_000_000n }
  );
  console.log('1 GNOT Bug Bounty funded! tx hash:', bountyTx.hash);

  // 5. Verify live gnoweb Render("") output directly from onyx-1!
  console.log('\n[5/5] Verifying live Render("") output from onyx-1...');
  const rendered = await provider.getRenderOutput(realmPath, '');
  console.log(rendered.slice(0, 600));

  const proof = {
    deployedAt: new Date().toISOString(),
    network: 'onyx-1',
    rpcUrl,
    deployer: addr,
    riskPackagePath: riskPkgPath,
    realmPath,
    gnowebUrl: `https://onyx.testnets.gno.land/r/${addr}/verirealm`,
    packageDeployTxHash: riskTx.hash,
    realmDeployTxHash: realmTx.hash,
    bountyFundTxHash: bountyTx.hash,
    anchoredAudits: auditTxs,
  };

  const outPath = path.join(ROOT, 'deployments', 'onyx-proof.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(proof, null, 2), 'utf8');
  console.log(`\nALL ONYX-1 DEPLOYMENT PROOFS SAVED TO ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
