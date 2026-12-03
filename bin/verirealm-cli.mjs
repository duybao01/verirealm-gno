#!/usr/bin/env node
/**
 * VeriRealm v4.0 CLI — Zero-dependency Gno.land v1.0.0-rc.0 Security Scanner & CI Trust Gate
 * Usage:
 *   node bin/verirealm-cli.mjs scan gno.land/r/gov/dao [--rpc https://rpc.onyx.testnets.gno.land] [--sarif] [--min-score 80]
 */
import { scanLiveRealm } from "../src/scanner.mjs";

const args = process.argv.slice(2);
const cmd = args[0];
const targetPath = args[1];

if (!cmd || cmd === "--help" || cmd === "-h" || cmd !== "scan" || !targetPath) {
  console.log(`VeriRealm CLI v4.0 — Gno.land v1.0.0-rc.0 11-Rule Security Scanner
Usage:
  verirealm scan <realmPath> [--rpc <url>] [--sarif] [--min-score <0-100>]

Examples:
  node bin/verirealm-cli.mjs scan gno.land/r/gov/dao
  node bin/verirealm-cli.mjs scan gno.land/r/sys/validators/v2 --sarif --min-score 80`);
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
  const sarif = {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: "VeriRealm Gno Security Scanner",
            version: "4.0.0",
            informationUri: "https://verirealm.tranduybaocloud2026.workers.dev",
          },
        },
        results: (report.findings || []).map((f) => ({
          ruleId: f.ruleId,
          level: f.severity === "CRITICAL" || f.severity === "HIGH" ? "error" : f.severity === "MEDIUM" ? "warning" : "note",
          message: { text: `${f.title}: ${f.snippet || f.remediation || ""}`.trim() },
          locations: [{ physicalLocation: { artifactLocation: { uri: `${report.targetPath}/${f.file || "realm.gno"}` }, region: { startLine: Math.max(1, Number(f.line || 1)) } } }],
        })),
      },
    ],
  };
  console.log(JSON.stringify(sarif, null, 2));
} else {
  console.log(`VeriRealm v4.0 Audit Report`);
  console.log(`  Realm:       ${report.targetPath}`);
  console.log(`  RPC:         ${rpcUrl}`);
  console.log(`  Files:       ${report.fileCount}`);
  console.log(`  Score/Grade: ${report.score}/100 (${report.grade})`);
  console.log(`  Rules Hit:   ${report.rulesTriggered}`);
  console.log(`  Source Hash: ${report.sourceHash}`);
  console.log(`  Trust Gate:  ${report.score >= (minScore || 80) ? "PASS" : "FAIL"} (min ${minScore || 80})`);
}

if (minScore > 0 && report.score < minScore) {
  console.error(`Trust Gate FAILED: ${report.targetPath} scored ${report.score} < ${minScore}`);
  process.exit(2);
}
