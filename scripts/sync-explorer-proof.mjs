import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const proofPath = path.join(ROOT, 'deployments', 'onyx-proof.json');
const workerSrcPath = path.join(ROOT, 'explorer-worker', 'src', 'index.ts');

if (!fs.existsSync(proofPath)) {
  throw new Error('Missing deployments/onyx-proof.json. Run `npm run deploy:onyx` first.');
}

const proof = JSON.parse(fs.readFileSync(proofPath, 'utf8'));
const src = fs.readFileSync(workerSrcPath, 'utf8');
const updated = src.replace(
  /const ONYX_DEPLOYMENT(?::\s*[\s\S]*?)?\s*=\s*\{[\s\S]*?\n\};/,
  `const ONYX_DEPLOYMENT: any = ${JSON.stringify({ deployed: true, ...proof }, null, 2)};`
);
if (updated === src) {
  throw new Error('Could not find ONYX_DEPLOYMENT block in explorer-worker/src/index.ts');
}
fs.writeFileSync(workerSrcPath, updated, 'utf8');
console.log(`Synced ${proof.anchoredAudits?.length || 0} anchored audits from deployments/onyx-proof.json into explorer-worker/src/index.ts!`);
