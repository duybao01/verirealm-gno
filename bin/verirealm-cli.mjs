#!/usr/bin/env node
/**
 * VeriRealm v6.0 APEX CLI — Zero-dependency Gno.land v1.0.0-rc.0 Semantic Security Scanner & CI Trust Gate
 * Usage:
 *   node bin/verirealm-cli.mjs scan gno.land/r/gnoland/blog [--rpc https://rpc.onyx.testnets.gno.land] [--sarif] [--min-score 80]
 */
import { scanLiveRealm } from "../src/scanner.mjs";

const args = process.argv.slice(2);
const cmd = args[0];
const targetPath = args[1];

if (!cmd || cmd === "--help" || cmd === "-h" || cmd !== "scan" || !targetPath) {
  console.log(`VeriRealm CLI v6.0 APEX — Gno.land v1.0.0-rc.0 Semantic 15-Rule Security Scanner
Usage:
  verirealm scan <realmPath> [--rpc <url>] [--sarif] [--min-score <0-100>]

Examples:
  node bin/verirealm-cli.mjs scan gno.land/r/gnoland/blog
  node bin/verirealm-cli.mjs scan gno.land/r/gnoland/wugnot --sarif --min-score 80`);
  process.exit(cmd === "--help" || cmd === "-h" ? 0 : 1);
}

const flagVal = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const rpcUrl = flagVal("--rpc", process.env.GNO_RPC_URL || "https://rpc.onyx.testnets.gno.land");
const minScore = Number(flagVal("--min-score", "0"));
const asSarif = args.includes("--sarif");

const report = await scanLiveRealm(rpcUrl, targetPath);

if (asSarif) {
  const levelFor = (sev) => (sev === "CRITICAL" || sev === "HIGH" ? "error" : sev === "MEDIUM" ? "warning" : "note");
  const sarif = {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: "VeriRealm Gno v1.0.0-rc.0 Semantic Security Scanner",
            version: "6.0.0",
            informationUri: "https://verirealm.tranduybaocloud2026.workers.dev",
            rules: (report.findings || []).map((f) => ({
              id: f.ruleId,
              name: f.title,
              shortDescription: { text: f.title },
              help: { text: f.mitigation || "" },
              defaultConfiguration: { level: levelFor(f.severity) },
            })),
          },
        },
        results: (report.findings || []).map((f) => ({
          ruleId: f.ruleId,
          level: levelFor(f.severity),
          message: { text: `${f.title}: ${f.detail} Mitigation: ${f.mitigation}`.trim() },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: `${report.targetPath}/${f.file || "realm.gno"}` },
                region: {
                  startLine: Math.max(1, Number(f.line || 1)),
                  snippet: { text: f.snippet || "" },
                },
              },
            },
          ],
        })),
      },
    ],
  };
  console.log(JSON.stringify(sarif, null, 2));
} else {
  console.log(`VeriRealm v6.0 APEX Semantic Audit Report (15 Rules)`);
  console.log(`  Realm:       ${report.targetPath}`);
  console.log(`  RPC:         ${rpcUrl}`);
  console.log(`  Files:       ${report.fileCount}`);
  console.log(`  Score/Grade: ${report.score}/100 (${report.grade})`);
  console.log(`  Rules Hit:   ${report.rulesTriggered}`);
  console.log(`  Source Hash: ${report.sourceHash}`);
  console.log(`  Trust Gate:  ${report.score >= (minScore || 80) && report.counts.critical === 0 ? "PASS" : "FAIL"} (min ${minScore || 80})`);
  if (report.findings?.length) {
    console.log(`  Findings:`);
    for (const f of report.findings) {
      console.log(`    - [${f.severity}] ${f.ruleId} @ ${f.file}:${f.line} — ${f.title}`);
      if (f.snippet) console.log(`      > ${f.snippet}`);
    }
  }
}

if (minScore > 0 && (report.score < minScore || report.counts.critical > 0)) {
  console.error(`Trust Gate FAILED: ${report.targetPath} scored ${report.score} < ${minScore} (critical=${report.counts.critical})`);
  process.exit(2);
}
