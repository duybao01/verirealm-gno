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
const realmPath = `gno.land/r/${addr}/verirealm`;
const callFee = { gas_fee: '2000000ugnot', gas_wanted: 20_000_000n };

const existingProofPath = path.join(ROOT, 'deployments', 'onyx-proof.json');
const proof = JSON.parse(fs.readFileSync(existingProofPath, 'utf8'));
const alreadyAnchored = new Set((proof.anchoredAudits || []).map((a) => a.targetPath));

const extraTargets = [
  `gno.land/p/${addr}/verirealm/risk`,
  'gno.land/r/sys/validators/v2',
  'gno.land/r/sys/params',
  'gno.land/p/nt/ownable/v0',
  'gno.land/p/nt/avl/v0',
  'gno.land/p/nt/ufmt/v0',
].filter((p) => !alreadyAnchored.has(p));

for (const target of extraTargets) {
  const report = await scanLiveRealm(rpcUrl, target);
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
  console.log(`[ANCHORED] ${report.targetPath} (${report.score}/100 ${report.grade}) -> tx ${callTx.hash}`);
  proof.anchoredAudits.push({
    targetPath: report.targetPath,
    score: report.score,
    grade: report.grade,
    rulesTriggered: report.rulesTriggered,
    txHash: callTx.hash,
  });
}

// Fund 2 additional live bug-bounty escrows (2 GNOT on r/sys/users, 5 GNOT on r/gov/dao) -> 8 GNOT total across 3 realms!
const extraBounties = [
  { target: 'gno.land/r/sys/users', ugnot: 2_000_000, label: '2 GNOT' },
  { target: 'gno.land/r/gov/dao', ugnot: 5_000_000, label: '5 GNOT' },
];
proof.extraBounties = proof.extraBounties || [];
for (const b of extraBounties) {
  const tx = await wallet.callMethod(
    realmPath,
    'FundBounty',
    [b.target],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', b.ugnot]]),
    new Map([['ugnot', 5_000_000]]),
    callFee
  );
  console.log(`[BOUNTY FUNDED] ${b.label} for ${b.target} -> tx ${tx.hash}`);
  proof.extraBounties.push({ targetPath: b.target, ugnot: b.ugnot, txHash: tx.hash });
}

proof.updatedAt = new Date().toISOString();
fs.writeFileSync(existingProofPath, JSON.stringify(proof, null, 2), 'utf8');

const rendered = await provider.getRenderOutput(realmPath, '');
console.log('\n=== LIVE ONYX-1 GNOWEB RENDER OUTPUT ===\n', rendered);
