import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoWallet } from '@gnolang/gno-js-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

if (fs.existsSync(ENV_PATH)) {
  const existing = fs.readFileSync(ENV_PATH, 'utf8');
  const m = existing.match(/GNO_PRIVATE_KEY_HEX=([0-9a-fA-F]{64})/);
  if (m) {
    const w = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(m[1], 'hex')));
    console.log('Existing local onyx-1 testnet wallet found in .env (private key NOT printed):');
    console.log('PUBLIC_GNO_ADDRESS:', await w.getAddress());
    process.exit(0);
  }
}

const privBytes = crypto.randomBytes(32);
const wallet = await GnoWallet.fromPrivateKey(Uint8Array.from(privBytes));
const address = await wallet.getAddress();

const envContent = [
  `GNO_PRIVATE_KEY_HEX=${privBytes.toString('hex')}`,
  `GNO_RPC_URL=https://rpc.onyx.testnets.gno.land`,
  `GNO_CHAIN_ID=onyx-1`,
].join('\n') + '\n';

fs.writeFileSync(ENV_PATH, envContent, { encoding: 'utf8', mode: 0o600 });
console.log('Created fresh TESTNET-ONLY Gno onyx-1 deployer wallet in .env (gitignored; private key NOT printed).');
console.log('PUBLIC_GNO_ADDRESS:', address);
console.log('Next step: Drip free onyx-1 GNOT at https://faucet.gno.land/ to PUBLIC_GNO_ADDRESS, then run `npm run deploy:onyx`.');
