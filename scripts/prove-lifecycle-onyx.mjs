import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const rpcUrl = process.env.GNO_RPC_URL || 'https://rpc.onyx.testnets.gno.land';
const provider = await GnoJSONRPCProvider.create(rpcUrl);

// Primary wallet (Sponsor + Auditor #1)
const wallet1 = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(process.env.GNO_PRIVATE_KEY_HEX, 'hex')));
wallet1.connect(provider);
const addr1 = await wallet1.getAddress();
const realmPath = `gno.land/r/${addr1}/verirealm`;

// Fresh ephemeral Auditor #2 wallet (testnet-only, never printed private key)
const priv2 = crypto.randomBytes(32);
const wallet2 = await GnoWallet.fromPrivateKey(Uint8Array.from(priv2));
wallet2.connect(provider);
const addr2 = await wallet2.getAddress();
console.log('Auditor #2 public address:', addr2);

const callFee = { gas_fee: '2000000ugnot', gas_wanted: 20_000_000n };

// 1. Fund Auditor #2 with 12 GNOT for gas via transferFunds
const fundTx = await wallet1.transferFunds(
  addr2,
  new Map([['ugnot', 12_000_000]]),
  TransactionEndpoint.BROADCAST_TX_COMMIT,
  callFee
);
console.log('[FUNDED AUDITOR #2] 12 GNOT -> tx', fundTx.hash);

// 2. Auditor #2 endorses Audits #1 (verirealm), #2 (r/sys/users), #3 (r/gov/dao)
const endorsements = [];
for (const auditId of [1, 2, 3]) {
  const tx = await wallet2.callMethod(
    realmPath,
    'EndorseAudit',
    [String(auditId)],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    new Map([['ugnot', 5_000_000]]),
    callFee
  );
  console.log(`[ENDORSED] Audit #${auditId} by Auditor #2 -> tx`, tx.hash);
  endorsements.push({ auditId, endorser: addr2, txHash: tx.hash });
}

// 3. Sponsor (Wallet #1) executes REAL ugnot bug-bounty payout of 0.5 GNOT (500,000 ugnot) to Auditor #2 for r/gov/dao GNO-02 finding!
const payoutTx = await wallet1.callMethod(
  realmPath,
  'ReleaseBounty',
  ['gno.land/r/gov/dao', addr2, '500000', 'GNO-02-cur-forwarding-verified'],
  TransactionEndpoint.BROADCAST_TX_COMMIT,
  undefined,
  new Map([['ugnot', 5_000_000]]),
  callFee
);
console.log('[BOUNTY RELEASED] 0.5 GNOT (500,000 ugnot) to Auditor #2 -> tx', payoutTx.hash);

// Save proof
const proofPath = path.join(ROOT, 'deployments', 'onyx-proof.json');
const proof = JSON.parse(fs.readFileSync(proofPath, 'utf8'));
proof.lifecycleProof = {
  auditor2PublicAddress: addr2,
  fundAuditor2TxHash: fundTx.hash,
  endorsements,
  bountyRelease: {
    targetPath: 'gno.land/r/gov/dao',
    recipient: addr2,
    amountUgnot: 500000,
    findingRef: 'GNO-02-cur-forwarding-verified',
    txHash: payoutTx.hash,
  },
  verifiedAt: new Date().toISOString(),
};
fs.writeFileSync(proofPath, JSON.stringify(proof, null, 2), 'utf8');

const [homeMd, bountiesMd, auditorsMd] = await Promise.all([
  provider.getRenderOutput(realmPath, ''),
  provider.getRenderOutput(realmPath, 'bounties'),
  provider.getRenderOutput(realmPath, 'auditors'),
]);
console.log('\n=== LIVE HOME ===\n', homeMd.slice(0, 700));
console.log('\n=== LIVE BOUNTIES ===\n', bountiesMd);
console.log('\n=== LIVE AUDITORS ===\n', auditorsMd);
