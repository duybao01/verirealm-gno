import { scanLiveRealm, ONYX_RPC } from '../src/scanner.mjs';

const targets = process.argv.slice(2);
const list = targets.length > 0 ? targets : ['gno.land/r/sys/users', 'gno.land/r/gov/dao'];

for (const pkg of list) {
  try {
    const report = await scanLiveRealm(ONYX_RPC, pkg);
    console.log(`\n=== ${report.targetPath} ===`);
    console.log(`Score: ${report.score}/100 (Grade ${report.grade}) | Files: ${report.fileCount} | Hash: ${report.sourceHash}`);
    console.log(`Rules: ${report.rulesTriggered} | Summary: ${report.summary}`);
    for (const f of report.findings) {
      console.log(`  - [${f.severity}] ${f.ruleId} (${f.file}): ${f.title}`);
    }
  } catch (err) {
    console.error(`Failed scanning ${pkg}:`, err.message);
  }
}
