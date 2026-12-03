import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeGnoFiles, computeScore, gradeForScore, scanLiveRealm, fetchAbciQrender, ONYX_RPC } from '../src/scanner.mjs';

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

test('Semantic scanner detects GNO-01, GNO-02, GNO-03, GNO-04 & GNO-06 with exact line numbers', async () => {
  const vulnerableRealm = {
    'vault.gno': `package badvault

import (
  "chain/banker"
  "chain/runtime/unsafe"
  "gno.land/r/thirdparty/untrusted"
)

var cachedBanker banker.Banker
var deposits []int64

func Deposit(cur realm) {
  sent := unsafe.OriginSend().AmountOf("ugnot")
  caller := unsafe.OriginCaller()
  untrusted.Forward(cur, caller)
  deposits = append(deposits, sent)
}
`,
  };

  const report = await analyzeGnoFiles('gno.land/r/demo/badvault', vulnerableRealm);
  const byId = Object.fromEntries(report.findings.map((f) => [f.ruleId, f]));
  assert.ok(byId['GNO-01'] && byId['GNO-01'].line === 9, `Expected GNO-01 at L9, got ${JSON.stringify(byId['GNO-01'])}`);
  assert.ok(byId['GNO-02'] && byId['GNO-02'].line === 15, `Expected GNO-02 at L15, got ${JSON.stringify(byId['GNO-02'])}`);
  assert.ok(byId['GNO-03'] && byId['GNO-03'].line === 14, `Expected GNO-03 at L14, got ${JSON.stringify(byId['GNO-03'])}`);
  assert.ok(byId['GNO-04'] && byId['GNO-04'].severity === 'HIGH' && byId['GNO-04'].line === 13);
  assert.ok(byId['GNO-06'] && byId['GNO-06'].line === 16, `Expected GNO-06 at L16, got ${JSON.stringify(byId['GNO-06'])}`);
  assert.equal(report.passedTrustGate80, false);
  assert.equal(report.score, 0);
});

test('Score & grade formulas match gno/p/verirealm/risk/risk.gno identically', () => {
  assert.equal(computeScore({ critical: 0, high: 0, medium: 0, low: 0 }), 100);
  assert.equal(gradeForScore(100), 'A+');
  assert.equal(computeScore({ critical: 1, high: 1, medium: 1, low: 1 }), 41);
  assert.equal(gradeForScore(41), 'F');
  assert.equal(computeScore({ critical: 5, high: 0, medium: 0, low: 0 }), 0);
});

test('Zero false positives on live onyx-1 core realms (wugnot, gov/dao, sys/params, sys/users)', async () => {
  const [wugnot, dao, params, users] = await Promise.all([
    scanLiveRealm(ONYX_RPC, 'gno.land/r/gnoland/wugnot'),
    scanLiveRealm(ONYX_RPC, 'gno.land/r/gov/dao'),
    scanLiveRealm(ONYX_RPC, 'gno.land/r/sys/params'),
    scanLiveRealm(ONYX_RPC, 'gno.land/r/sys/users'),
  ]);
  // wugnot uses canonical grc20 + cross(cur) + AssertOriginCall -> 97/100 (only LOW IsUserCall hardening advisory)
  assert.equal(wugnot.counts.critical, 0, `wugnot must not have false CRITICAL: ${JSON.stringify(wugnot.findings)}`);
  assert.ok(wugnot.score >= 95, `wugnot should score >=95, got ${wugnot.score}`);
  // gov/dao uses crossing Render(cur realm, p string) -> zero false GNO-02 / GNO-08
  assert.equal(dao.counts.critical, 0, `gov/dao must not have false CRITICAL: ${JSON.stringify(dao.findings)}`);
  assert.ok(dao.score >= 95, `gov/dao should score >=95, got ${dao.score}`);
  // sys/params only appends to local function slices -> zero false GNO-06
  assert.equal(params.score, 100, `sys/params should score 100, got ${JSON.stringify(params.findings)}`);
  assert.equal(users.score, 100);
});

test('Detects real live GNO-03 finding on deployed onyx-1 gno.land/r/gnoland/blog with exact line number', async () => {
  const blog = await scanLiveRealm(ONYX_RPC, 'gno.land/r/gnoland/blog');
  const gno03 = blog.findings.find((f) => f.ruleId === 'GNO-03');
  assert.ok(gno03, `Expected real GNO-03 on r/gnoland/blog, got ${JSON.stringify(blog.findings)}`);
  assert.equal(gno03.severity, 'HIGH');
  assert.ok(gno03.line > 1, `Expected exact line number, got ${gno03.line}`);
  assert.ok(gno03.snippet.includes('unsafe.OriginCaller'));
});

test('GNO-09..GNO-11 detect hardcoded g1 admin, panic inside Render() & unchecked SendCoins + live vm/qrender check', async () => {
  const bad = {
    'bad.gno': `package bad
import "chain/banker"
func AdminOp(cur realm, amt int64) {
  if cur.Previous().Address() == "g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m" {
    b := banker.NewBanker(banker.BankerTypeRealmSend)
    b.SendCoins(cur.Origin().Address(), cur.Previous().Address(), nil)
  }
}
func Render(path string) string {
  panic("boom")
}
`,
  };
  const rep = await analyzeGnoFiles('gno.land/r/demo/bad', bad);
  const byId = Object.fromEntries(rep.findings.map((f) => [f.ruleId, f]));
  assert.ok(byId['GNO-09'] && byId['GNO-09'].line === 4);
  assert.ok(byId['GNO-10'] && byId['GNO-10'].line === 10);
  assert.ok(byId['GNO-11'] && byId['GNO-11'].line === 6);
  const md = await fetchAbciQrender(ONYX_RPC, 'gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm:');
  assert.ok(md.includes('VeriRealm'), 'Live deployed onyx-1 realm Render() must return VeriRealm Markdown');
});

test('v6.0 APEX rules GNO-12..GNO-15 + Remediation Diffs + Live deployed safe_vault Composable Consumer proof', async () => {
  const bad15 = {
    'defi.gno': `package baddefi
import "chain/banker"
var feeRate float64 = 0.003
func Withdraw(cur realm, amt int64) {
  b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
  token.Transfer(cur.Previous().Address(), amt)
  _ = b
}
func Render(path string) string {
  tree.Iterate("", "", func(k string, v any) bool {
    return false
  })
  return "ok"
}
`,
  };
  const rep = await analyzeGnoFiles('gno.land/r/demo/baddefi', bad15);
  const byId = Object.fromEntries(rep.findings.map((f) => [f.ruleId, f]));
  assert.ok(byId['GNO-12']?.remediationDiff?.includes('cur.IsCurrent()'), 'Must detect GNO-12 with diff');
  assert.ok(byId['GNO-13']?.remediationDiff?.includes('return true'), 'Must detect GNO-13 with diff');
  assert.ok(byId['GNO-14']?.remediationDiff?.includes('int64'), 'Must detect GNO-14 with diff');
  assert.ok(byId['GNO-15']?.remediationDiff?.includes('if err :='), 'Must detect GNO-15 with diff');

  // Verify live deployed composable consumer safe_vault on onyx-1!
  const svMd = await fetchAbciQrender(ONYX_RPC, 'gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/safe_vault:');
  assert.ok(svMd.includes('ALLOWED') && svMd.includes('r/gnoland/blog') && svMd.includes('Blocked: score 79/100'), 'Live safe_vault must show ALLOWED + BLOCKED decisions on onyx-1');
});
