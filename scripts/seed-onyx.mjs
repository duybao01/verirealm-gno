import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';
import { scanLiveRealm } from '../src/scanner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const rpcUrl = process.env.GNO_RPC_URL || 'https://rpc.onyx.testnets.gno.land';
const provider = await GnoJSONRPCProvider.create(rpcUrl);
const wallet = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(process.env.GNO_PRIVATE_KEY_HEX, 'hex')));
wallet.connect(provider);

const addr = await wallet.getAddress();
const riskPkgPath = `gno.land/p/${addr}/verirealm/risk`;
const realmPath = `gno.land/r/${addr}/verirealm`;
const callFee = { gas_fee: '2000000ugnot', gas_wanted: 20_000_000n };

const targets = [
  await scanLiveRealm(rpcUrl, realmPath),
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

console.log('Funding real 1 GNOT bug-bounty escrow via FundBounty...');
const bountyTx = await wallet.callMethod(
  realmPath,
  'FundBounty',
  [realmPath],
  TransactionEndpoint.BROADCAST_TX_COMMIT,
  new Map([['ugnot', 1_000_000]]),
  new Map([['ugnot', 5_000_000]]),
  callFee
);
console.log('1 GNOT Bug Bounty funded! tx hash:', bountyTx.hash);

const rendered = await provider.getRenderOutput(realmPath, '');
console.log('\n=== LIVE RENDER OUTPUT ===\n', rendered);

const proof = {
  deployedAt: new Date().toISOString(),
  network: 'onyx-1',
  rpcUrl,
  deployer: addr,
  riskPackagePath: riskPkgPath,
  realmPath,
  gnowebUrl: `https://onyx.testnets.gno.land/r/${addr}/verirealm`,
  packageDeployTxHash: 'AE9C955D720B13F358B8150BB70FF5AD3D04DA1B35969F708255503DFB50FD55',
  realmDeployTxHash: '20128D468A4D9A9F9CED6150C1A803B84FC7F52BDD6BEF9055F67DF754CC2B03',
  bountyFundTxHash: bountyTx.hash,
  anchoredAudits: auditTxs,
};
fs.mkdirSync(path.join(ROOT, 'deployments'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'deployments', 'onyx-proof.json'), JSON.stringify(proof, null, 2), 'utf8');
console.log('Saved deployments/onyx-proof.json!');
