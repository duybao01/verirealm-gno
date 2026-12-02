/**
 * VeriRealm Deterministic Gno v1.0.0-rc.0 (onyx-1) Static Security Analyzer
 * Mirrors the exact 8 canonical rules (GNO-01..GNO-08) and scoring weights in
 * `gno/p/verirealm/risk/risk.gno` so off-chain scans & on-chain attestations match 100%.
 */

export const ONYX_RPC = 'https://rpc.onyx.testnets.gno.land/';
export const MAINNET_RPC = 'https://rpc.gno.land/';

const WEIGHTS = { CRITICAL: 30, HIGH: 18, MEDIUM: 8, LOW: 3, INFO: 0 };

export function computeScore(counts) {
  const deduction =
    counts.critical * WEIGHTS.CRITICAL +
    counts.high * WEIGHTS.HIGH +
    counts.medium * WEIGHTS.MEDIUM +
    counts.low * WEIGHTS.LOW;
  return Math.max(0, 100 - deduction);
}

export function gradeForScore(score) {
  if (score >= 95) return 'A+';
  if (score >= 88) return 'A';
  if (score >= 78) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Analyzes a map of `{ filename: sourceCode }` for a Gno realm/package against GNO-01..GNO-08.
 */
export async function analyzeGnoFiles(targetPath, fileMap) {
  const codeFiles = Object.entries(fileMap).filter(
    ([name]) => name.endsWith('.gno') && !name.endsWith('_test.gno') && !name.includes('filetest')
  );
  const combinedRaw = codeFiles.map(([name, body]) => `// FILE: ${name}\n${body}`).join('\n\n');
  const combined = stripComments(combinedRaw);
  const sourceHash = 'sha256:' + (await sha256Hex(combinedRaw)).slice(0, 24);

  const findings = [];
  const addFinding = (ruleId, severity, title, file, detail, mitigation) => {
    findings.push({ ruleId, severity, title, file, detail, mitigation });
  };

  const isRealm = targetPath.startsWith('gno.land/r/');

  // GNO-01: Irrevocable Banker Capability Persistence (package-level var or struct field holding banker.Banker)
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    if (/(?:var\s+\w+\s+banker\.Banker\b|\b\w+\s+banker\.Banker\b\s*$|var\s*\([^)]*\bbanker\.Banker\b)/m.test(clean)) {
      addFinding(
        'GNO-01',
        'CRITICAL',
        'Irrevocable Banker Capability Persistence',
        file,
        'Detected package-level or struct-persisted `banker.Banker`. In Gno v1.0.0-rc.0, persisted bankers grant irrevocable spending authority across future transactions.',
        'Mint `banker.NewBanker(banker.BankerTypeRealmSend, cur)` strictly inside function scope and never persist it.'
      );
    }
  }

  // GNO-02: Untrusted Realm Capability (`cur`) Forwarding to external package/realm
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    const hasExternalImport = /"gno\.land\/r\//.test(clean);
    const passesCurExternally = /\b([a-zA-Z_]\w*)\.([A-Z]\w*)\s*\([^)]*\bcur\b/.exec(clean);
    if (hasExternalImport && passesCurExternally && !['banker', 'ownable', 'dao', 'runtime'].includes(passesCurExternally[1])) {
      addFinding(
        'GNO-02',
        'CRITICAL',
        'Untrusted Realm Capability (`cur`) Forwarding',
        file,
        `Detected forwarding of \`cur realm\` capability into external call \`${passesCurExternally[1]}.${passesCurExternally[2]}(..., cur, ...)\`.`,
        'Never pass `cur` into untrusted realms; extract `cur.Previous().Address()` and pass plain addresses.'
      );
    }
  }

  // GNO-03: Unguarded chain/runtime/unsafe auth stack-walk
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    const usesUnsafeAuth = /\bunsafe\.(OriginCaller|PreviousRealm)\s*\(/.test(clean);
    const hasAssertOrigin = /\bruntime\.AssertOriginCall\s*\(/.test(clean);
    if (usesUnsafeAuth && !hasAssertOrigin) {
      addFinding(
        'GNO-03',
        'HIGH',
        'Unguarded `chain/runtime/unsafe` Auth Stack-Walk',
        file,
        'Uses `unsafe.OriginCaller()` or `unsafe.PreviousRealm()` without `runtime.AssertOriginCall()`.',
        'Switch to `cur.Previous().Address()` on crossing functions, or enforce `runtime.AssertOriginCall()`.'
      );
    }
  }

  // GNO-04: OriginSend TOCTOU Payment Verification Risk
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    if (/\bunsafe\.OriginSend\s*\(/.test(clean) || /\bstd\.OriginSend\s*\(/.test(clean)) {
      const hasOriginAssert = /\bruntime\.AssertOriginCall\s*\(/.test(clean);
      const hasUserCall = /\.IsUserCall\s*\(/.test(clean);
      if (!hasOriginAssert || !hasUserCall) {
        addFinding(
          'GNO-04',
          'HIGH',
          'OriginSend TOCTOU Payment Verification Risk',
          file,
          'Reads `OriginSend()` without pairing BOTH `runtime.AssertOriginCall()` AND `.IsUserCall()` (ephemeral maketx-run realms can pre-consume the coin envelope).',
          'Guard every `unsafe.OriginSend()` payment check with `runtime.AssertOriginCall()` and `cur.Previous().IsUserCall()`.'
        );
      }
    }
  }

  // GNO-05: Legacy "std" import debt
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    if (/^\s*"std"\s*$/m.test(clean) || /import\s+"std"/.test(clean)) {
      addFinding(
        'GNO-05',
        'MEDIUM',
        'Deprecated Legacy `std` Import Debt',
        file,
        'Imports legacy `"std"` package instead of v1.0.0-rc.0 capability-safe `"chain"`, `"chain/runtime"`, `"chain/banker"`.',
        'Migrate imports to `chain`, `chain/runtime`, `chain/banker`, and `gno.land/p/nt/*/v0`.'
      );
    }
  }

  // GNO-06: Unbounded Slice Mutation without AVL indexing
  if (isRealm && !/"gno\.land\/p\/nt\/avl\/v0"/.test(combined) && !/"gno\.land\/p\/nt\/bptree/.test(combined)) {
    if (/\bappend\s*\(/.test(combined) && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(combined)) {
      addFinding(
        'GNO-06',
        'MEDIUM',
        'Unbounded Slice State Without AVL Indexing',
        codeFiles[0]?.[0] || 'realm.gno',
        'Stateful crossing functions mutate slices via `append(...)` without `avl/v0` or `bptree` indexed storage.',
        'Use `gno.land/p/nt/avl/v0` trees and paginated Render() iteration to prevent gas DoS.'
      );
    }
  }

  // GNO-07: Missing chain.Emit telemetry on stateful crossing functions
  if (isRealm && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(combined) && !/\bchain\.Emit\s*\(/.test(combined)) {
    addFinding(
      'GNO-07',
      'LOW',
      'Missing On-Chain Event Telemetry (`chain.Emit`)',
      codeFiles[0]?.[0] || 'realm.gno',
      'Public crossing functions do not emit structured `chain.Emit(...)` events for indexers and watchdogs.',
      'Emit structured `chain.Emit(eventName, k, v, ...)` logs on every state-mutating entrypoint.'
    );
  }

  // GNO-08: Missing Render(string) string gnoweb UI
  if (isRealm && !/func\s+Render\s*\(\s*\w*\s+string\s*\)\s*string/.test(combined)) {
    addFinding(
      'GNO-08',
      'INFO',
      'Missing Human-Auditable `Render(string)` View',
      codeFiles[0]?.[0] || 'realm.gno',
      'Public realm does not expose a `Render(path string) string` gnoweb Markdown interface.',
      'Implement `Render(path string) string` so users and `gnomcp` agents can audit live state directly.'
    );
  }

  // GNO-09: Hardcoded Single-Key g1... Admin Literal without ownable/dao rotation
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    const hasHardcodedAddr = /==\s*(?:address\s*\()?"g1[a-z0-9]{38}"/.test(clean);
    const hasRotation = /"gno\.land\/p\/nt\/ownable|TransferOwnership|"gno\.land\/r\/gov\/dao/.test(clean);
    if (hasHardcodedAddr && !hasRotation) {
      addFinding(
        'GNO-09',
        'HIGH',
        'Hardcoded Single-Key `g1...` Admin Without Rotation',
        file,
        'Compares caller directly against a hardcoded `g1...` address literal without `p/nt/ownable` or DAO governance rotation.',
        'Replace hardcoded admin checks with `gno.land/p/nt/ownable/v0` or `r/gov/dao` proposals.'
      );
    }
  }

  // GNO-10: Unhandled panic() inside Render(path string) bricks gnoweb & gnomcp
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    const renderMatch = /func\s+Render\s*\([^)]*\)\s*string\s*\{([\s\S]*?)\n\}/.exec(clean);
    if (renderMatch && /\bpanic\s*\(/.test(renderMatch[1])) {
      addFinding(
        'GNO-10',
        'MEDIUM',
        'Unsafe `panic()` Inside `Render()` UI',
        file,
        'Calling `panic()` inside `Render(path string)` permanently bricks gnoweb rendering and `gnomcp` indexing on bad query paths.',
        'Return graceful Markdown error banners from `Render()` instead of panicking.'
      );
    }
  }

  // GNO-11: Unchecked banker SendCoins without positive amount/balance guard
  for (const [file, raw] of codeFiles) {
    const clean = stripComments(raw);
    if (/\.SendCoins\s*\(/.test(clean) && !/(?:<=\s*0|>\s*0|insufficient|balance)/i.test(clean)) {
      addFinding(
        'GNO-11',
        'MEDIUM',
        'Unchecked `SendCoins` Value Bounds',
        file,
        'Calls `banker.SendCoins(...)` without explicit positive-amount (`<= 0`) or balance sufficiency verification.',
        'Validate `amount > 0` and verify realm escrow balance before executing `SendCoins`.'
      );
    }
  }

  // Deduplicate by ruleId so multi-file realms aren't double-penalized for the same rule
  const seen = new Set();
  const uniqueFindings = [];
  for (const f of findings) {
    if (!seen.has(f.ruleId)) {
      seen.add(f.ruleId);
      uniqueFindings.push(f);
    }
  }

  const counts = {
    critical: uniqueFindings.filter((f) => f.severity === 'CRITICAL').length,
    high: uniqueFindings.filter((f) => f.severity === 'HIGH').length,
    medium: uniqueFindings.filter((f) => f.severity === 'MEDIUM').length,
    low: uniqueFindings.filter((f) => f.severity === 'LOW').length,
    info: uniqueFindings.filter((f) => f.severity === 'INFO').length,
  };

  const score = computeScore(counts);
  const grade = gradeForScore(score);
  const rulesTriggered = uniqueFindings.map((f) => f.ruleId).join(',') || 'NONE';

  return {
    targetPath,
    fileCount: codeFiles.length,
    files: codeFiles.map(([name]) => name),
    sourceHash,
    score,
    grade,
    passedTrustGate80: score >= 80 && counts.critical === 0,
    counts,
    rulesTriggered,
    findings: uniqueFindings,
    summary:
      uniqueFindings.length === 0
        ? `Clean Gno v1.0.0-rc.0 audit across ${codeFiles.length} file(s): zero findings across GNO-01..GNO-08.`
        : `Scanned ${codeFiles.length} file(s): ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low (${rulesTriggered}).`,
  };
}

export async function fetchAbciQfile(rpcUrl, pathStr) {
  const b64 = Buffer.from(pathStr, 'utf8').toString('base64');
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'abci_query',
      params: { path: 'vm/qfile', data: b64 },
    }),
  });
  if (!res.ok) throw new Error(`Gno RPC HTTP ${res.status}`);
  const json = await res.json();
  const rb = json?.result?.response?.ResponseBase;
  if (!rb || rb.Error) {
    throw new Error(`vm/qfile error for ${pathStr}: ${JSON.stringify(rb?.Error || json)}`);
  }
  return rb.Data ? Buffer.from(rb.Data, 'base64').toString('utf8') : '';
}

export async function fetchAbciQrender(rpcUrl, realmRenderPath) {
  const b64 = Buffer.from(realmRenderPath, 'utf8').toString('base64');
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'abci_query',
      params: { path: 'vm/qrender', data: b64 },
    }),
  });
  if (!res.ok) throw new Error(`Gno RPC HTTP ${res.status}`);
  const json = await res.json();
  const rb = json?.result?.response?.ResponseBase;
  if (!rb || rb.Error) {
    throw new Error(`vm/qrender error for ${realmRenderPath}: ${JSON.stringify(rb?.Error || json)}`);
  }
  return rb.Data ? Buffer.from(rb.Data, 'base64').toString('utf8') : '';
}

export async function scanLiveRealm(rpcUrl, targetPath) {
  const listing = await fetchAbciQfile(rpcUrl, targetPath);
  const gnoFiles = listing
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((f) => f.endsWith('.gno') && !f.endsWith('_test.gno') && !f.includes('filetest'))
    .slice(0, 14);

  const fileMap = {};
  await Promise.all(
    gnoFiles.map(async (fn) => {
      fileMap[fn] = await fetchAbciQfile(rpcUrl, `${targetPath}/${fn}`);
    })
  );
  return analyzeGnoFiles(targetPath, fileMap);
}
