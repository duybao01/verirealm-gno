import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeGnoFiles, computeScore, gradeForScore, scanLiveRealm, ONYX_RPC } from '../src/scanner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('VeriRealm self-audit: our own r/verirealm & p/verirealm/risk score 100/100 (Grade A+)', async () => {
  const realmDir = path.join(ROOT, 'gno', 'r', 'verirealm');
  const realmFiles = {};
  for (const fn of fs.readdirSync(realmDir)) {
    if (fn.endsWith('.gno')) {
      realmFiles[fn] = fs.readFileSync(path.join(realmDir, fn), 'utf8');
    }
  }
  const report = await analyzeGnoFiles('gno.land/r/verirealm', realmFiles);
  assert.equal(report.score, 100, `Expected 100/100 on our own realm, got findings: ${JSON.stringify(report.findings)}`);
  assert.equal(report.grade, 'A+');
  assert.equal(report.passedTrustGate80, true);
  assert.equal(report.findings.length, 0);
});

test('VeriRealm scanner detects GNO-01 (persisted banker), GNO-03 (unsafe auth) & GNO-04 (OriginSend TOCTOU)', async () => {
  const vulnerableRealm = {
    'vault.gno': `
package badvault

import (
  "chain/banker"
  "chain/runtime/unsafe"
)

var cachedBanker banker.Banker

func Deposit(cur realm) {
  sent := unsafe.OriginSend().AmountOf("ugnot")
  caller := unsafe.OriginCaller()
  _ = sent
  _ = caller
}
`,
  };

  const report = await analyzeGnoFiles('gno.land/r/demo/badvault', vulnerableRealm);
  const ids = report.findings.map((f) => f.ruleId);
  assert.ok(ids.includes('GNO-01'), 'Must detect persisted banker.Banker');
  assert.ok(ids.includes('GNO-03'), 'Must detect unguarded unsafe.OriginCaller');
  assert.ok(ids.includes('GNO-04'), 'Must detect OriginSend without AssertOriginCall + IsUserCall');
  assert.equal(report.passedTrustGate80, false);
  assert.ok(report.score <= 40, `Vulnerable vault score should be <= 40, got ${report.score}`);
});

test('Score & grade formulas match gno/p/verirealm/risk/risk.gno identically', () => {
  assert.equal(computeScore({ critical: 0, high: 0, medium: 0, low: 0 }), 100);
  assert.equal(gradeForScore(100), 'A+');
  assert.equal(computeScore({ critical: 1, high: 1, medium: 1, low: 1 }), 41);
  assert.equal(gradeForScore(41), 'F');
  assert.equal(computeScore({ critical: 5, high: 0, medium: 0, low: 0 }), 0);
});

test('Live onyx-1 RPC integration: scans real deployed gno.land/r/sys/users on-chain', async () => {
  const report = await scanLiveRealm(ONYX_RPC, 'gno.land/r/sys/users');
  assert.equal(report.targetPath, 'gno.land/r/sys/users');
  assert.ok(report.fileCount >= 4, `Expected >=4 .gno files on onyx-1, got ${report.fileCount}`);
  assert.ok(report.sourceHash.startsWith('sha256:'));
  assert.ok(report.score >= 70 && report.score <= 100);
});
