/**
 * VeriRealm v6.0 APEX — Deterministic 15-Rule Semantic Gno v1.0.0-rc.0 (onyx-1) Security Analyzer
 *
 * Line-preserving, comment/string-stripped, import-aware & function-scoped static analyzer
 * implementing all 15 canonical Gno v1.0.0-rc.0 capability-security rules (GNO-01..GNO-15)
 * plus automatic 1-Click Before/After Gno Remediation Diff Patch generation.
 * Mirrors the exact scoring weights in `gno/p/verirealm/risk/risk.gno` so off-chain scans,
 * GitHub SARIF 2.1.0 annotations, and on-chain `onyx-1` attestations match 100%.
 */

export const ONYX_RPC = 'https://rpc.onyx.testnets.gno.land/';
export const MAINNET_RPC = 'https://rpc.gno.land/';

const WEIGHTS = { CRITICAL: 30, HIGH: 18, MEDIUM: 8, LOW: 3, INFO: 0 };

const CANONICAL_SAFE_PREFIXES = [
  'chain',
  'gno.land/p/nt/',
  'gno.land/r/nt/',
  'gno.land/r/sys/',
  'gno.land/r/gov/dao',
];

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

/**
 * Strips // and /* * / comments while preserving exact line breaks (\n) and character offsets
 * so every finding resolves to its exact 1-based line number and original source snippet.
 */
export function stripCommentsPreserveLines(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let inStr = null; // '"', '`', "'"

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];

    if (inStr) {
      out += ch;
      if (inStr !== '`' && ch === '\\' && i + 1 < n) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === inStr) inStr = null;
      i++;
      continue;
    }

    if (ch === '"' || ch === '`' || ch === "'") {
      inStr = ch;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < n && src[i] !== '\n') {
        out += ' ';
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
      continue;
    }

    out += ch;
    i++;
  }
  return out;
}

function lineAtIndex(src, index) {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < src.length; i++) {
    if (src.charCodeAt(i) === 10) line++;
  }
  return line;
}

function snippetAtLine(rawSrc, lineNum) {
  const lines = rawSrc.split(/\r?\n/);
  return (lines[Math.max(0, lineNum - 1)] || '').trim().slice(0, 140);
}

/**
 * Parses Go/Gno import declarations into `{ alias -> importPath }`.
 */
function parseImports(cleanSrc) {
  const imports = new Map();
  const singleRe = /\bimport\s+(?:([a-zA-Z_]\w*)\s+)?"([^"]+)"/g;
  let m;
  while ((m = singleRe.exec(cleanSrc)) !== null) {
    const path = m[2];
    const alias = m[1] || defaultImportAlias(path);
    imports.set(alias, path);
  }
  const blockRe = /\bimport\s*\(([\s\S]*?)\)/g;
  while ((m = blockRe.exec(cleanSrc)) !== null) {
    const body = m[1];
    const lineRe = /(?:([a-zA-Z_]\w*)\s+)?"([^"]+)"/g;
    let lm;
    while ((lm = lineRe.exec(body)) !== null) {
      const path = lm[2];
      const alias = lm[1] || defaultImportAlias(path);
      imports.set(alias, path);
    }
  }
  return imports;
}

function defaultImportAlias(importPath) {
  const parts = importPath.split('/');
  const last = parts[parts.length - 1];
  // Handle versioned Gno std paths like gno.land/p/nt/grc20/v0 -> grc20
  if (/^v\d+$/.test(last) && parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return last;
}

function isCanonicalSafeImport(importPath) {
  if (!importPath) return true;
  if (!importPath.startsWith('gno.land/')) return true; // stdlib packages
  return CANONICAL_SAFE_PREFIXES.some((p) => importPath === p || importPath.startsWith(p));
}

/**
 * Extracts top-level `func ... { ... }` blocks with exact character offsets & line numbers.
 */
function extractFunctions(cleanSrc) {
  const funcs = [];
  const fnRe = /\bfunc\s+(?:\([^)]*\)\s*)?([a-zA-Z_]\w*)\s*\(([^)]*)\)[^{;\n]*\{/g;
  let m;
  while ((m = fnRe.exec(cleanSrc)) !== null) {
    const name = m[1];
    const params = m[2];
    const startIdx = m.index;
    const openBrace = fnRe.lastIndex - 1;
    let depth = 0;
    let i = openBrace;
    let inStr = null;
    for (; i < cleanSrc.length; i++) {
      const ch = cleanSrc[i];
      if (inStr) {
        if (inStr !== '`' && ch === '\\') { i++; continue; }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === '`' || ch === "'") { inStr = ch; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    funcs.push({
      name,
      params,
      startIdx,
      bodyStart: openBrace,
      bodyEnd: i,
      line: lineAtIndex(cleanSrc, startIdx),
      body: cleanSrc.slice(openBrace, i + 1),
    });
  }
  return funcs;
}

/**
 * Extracts package-level persistent slice variables (`var records []T` or inside `var (...)`).
 */
function extractPackageSliceVars(cleanSrc) {
  const sliceVars = new Set();
  // Remove function bodies so we only inspect package-level declarations
  let pkgScope = cleanSrc;
  const funcs = extractFunctions(cleanSrc);
  for (let i = funcs.length - 1; i >= 0; i--) {
    pkgScope = pkgScope.slice(0, funcs[i].bodyStart) + ' ' + pkgScope.slice(funcs[i].bodyEnd + 1);
  }
  const singleVarRe = /\bvar\s+([a-zA-Z_]\w*)\s*(?:\[\s*\][^\n=;]+|=\s*\[\s*\])/g;
  let m;
  while ((m = singleVarRe.exec(pkgScope)) !== null) {
    sliceVars.add(m[1]);
  }
  const blockVarRe = /\bvar\s*\(([\s\S]*?)\)/g;
  while ((m = blockVarRe.exec(pkgScope)) !== null) {
    const lineRe = /^\s*([a-zA-Z_]\w*)\s+(?:\[\s*\]|=\s*\[\s*\])/gm;
    let lm;
    while ((lm = lineRe.exec(m[1])) !== null) {
      sliceVars.add(lm[1]);
    }
  }
  return sliceVars;
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildRemediationDiff(ruleId, snippet) {
  const cleanSnip = String(snippet || '').trim() || '// vulnerable pattern';
  const templates = {
    'GNO-01': `- ${cleanSnip}\n+ // Mint ephemeral banker inside function scope:\n+ bk := banker.NewBanker(banker.BankerTypeRealmSend, cur)\n+ bk.SendCoins(cur.Address(), recipient, coins)`,
    'GNO-02': `- ${cleanSnip}\n+ // Never forward raw cur to untrusted realms:\n+ caller := cur.Previous().Address()\n+ external.Action(cross(cur), caller)`,
    'GNO-03': `- ${cleanSnip}\n+ // Enforce explicit origin check or capability caller:\n+ runtime.AssertOriginCall()\n+ caller := cur.Previous().Address()`,
    'GNO-04': `- ${cleanSnip}\n+ runtime.AssertOriginCall()\n+ if !cur.Previous().IsUserCall() { panic("direct EOA call required") }\n+ sent := unsafe.OriginSend()`,
    'GNO-05': `- ${cleanSnip}\n+ import (\n+ \t"chain"\n+ \t"chain/banker"\n+ \t"chain/runtime"\n+ )`,
    'GNO-06': `- ${cleanSnip}\n+ // Use O(log N) AVL tree instead of unbounded slice:\n+ records.Set(key, value) // gno.land/p/nt/avl/v0`,
    'GNO-07': `- ${cleanSnip}\n+ // Emit structured on-chain telemetry event:\n+ chain.Emit("StateUpdated", "caller", cur.Previous().Address().String())`,
    'GNO-08': `- // missing gnoweb view\n+ func Render(path string) string {\n+ \treturn "# Realm Overview\\n"\n+ }`,
    'GNO-09': `- ${cleanSnip}\n+ // Replace hardcoded admin literal with rotatable ownable:\n+ admin.AssertOwnedByPrevious() // gno.land/p/nt/ownable/v0`,
    'GNO-10': `- ${cleanSnip}\n+ // Return graceful Markdown instead of panicking in Render():\n+ return "# Not Found\\nRequested path is unavailable."`,
    'GNO-11': `- ${cleanSnip}\n+ if amount <= 0 || amount > escrowBalance {\n+ \tpanic("invalid or insufficient payout amount")\n+ }\n+ bk.SendCoins(cur.Address(), recipient, coins)`,
    'GNO-12': `- ${cleanSnip}\n+ if !cur.IsCurrent() {\n+ \tpanic("invalid realm execution context")\n+ }\n+ bk := banker.NewBanker(banker.BankerTypeRealmSend, cur)`,
    'GNO-13': `- ${cleanSnip}\n+ shown := 0\n+ tree.Iterate("", "", func(k string, v any) bool {\n+ \tif shown >= 50 { return true } // pagination cap\n+ \tshown++\n+ \treturn false\n+ })`,
    'GNO-14': `- ${cleanSnip}\n+ // Replace non-deterministic floating-point with fixed-point int64 (bps):\n+ var rateBps int64 = 30 // 0.30%`,
    'GNO-15': `- ${cleanSnip}\n+ if err := token.Transfer(recipient, amount); err != nil {\n+ \tpanic("grc20 transfer failed: " + err.Error())\n+ }`,
  };
  return templates[ruleId] || `- ${cleanSnip}\n+ // Apply Gno v1.0.0-rc.0 capability-safe pattern`;
}

/**
 * Analyzes a map of `{ filename: sourceCode }` for a Gno realm/package against GNO-01..GNO-15.
 */
export async function analyzeGnoFiles(targetPath, fileMap) {
  const codeFiles = Object.entries(fileMap).filter(
    ([name]) => name.endsWith('.gno') && !name.endsWith('_test.gno') && !name.includes('filetest')
  );
  const combinedRaw = codeFiles.map(([name, body]) => `// FILE: ${name}\n${body}`).join('\n\n');
  const combined = stripCommentsPreserveLines(combinedRaw);
  const sourceHash = 'sha256:' + (await sha256Hex(combinedRaw)).slice(0, 24);

  const findings = [];
  const addFinding = (ruleId, severity, title, file, line, snippet, detail, mitigation) => {
    findings.push({
      ruleId,
      severity,
      title,
      file,
      line,
      snippet,
      detail,
      mitigation,
      remediationDiff: buildRemediationDiff(ruleId, snippet),
    });
  };

  const isRealm = targetPath.startsWith('gno.land/r/');
  const pkgSliceVars = new Set();

  for (const [file, raw] of codeFiles) {
    const clean = stripCommentsPreserveLines(raw);
    const imports = parseImports(clean);
    const funcs = extractFunctions(clean);
    for (const v of extractPackageSliceVars(clean)) pkgSliceVars.add(v);

    // GNO-01: Irrevocable Banker Capability Persistence (package-level var or struct field holding banker.Banker)
    const gno01Re = /(?:var\s+\w+\s+banker\.Banker\b|^\s*\w+\s+banker\.Banker\b\s*$|var\s*\([^)]*\bbanker\.Banker\b)/m;
    const m01 = gno01Re.exec(clean);
    if (m01) {
      const ln = lineAtIndex(clean, m01.index);
      addFinding(
        'GNO-01',
        'CRITICAL',
        'Irrevocable Banker Capability Persistence',
        file,
        ln,
        snippetAtLine(raw, ln),
        'Detected package-level or struct-persisted `banker.Banker`. In Gno v1.0.0-rc.0, persisted bankers grant irrevocable spending authority across future transactions.',
        'Mint `banker.NewBanker(banker.BankerTypeRealmSend, cur)` strictly inside function scope and never persist it.'
      );
    }

    // GNO-02: Untrusted Realm Capability (`cur`) Forwarding
    // Semantic check: exclude canonical Gno std packages (`p/nt/*`, `r/nt/*`, `r/sys/*`, `r/gov/dao`)
    // AND exclude safe explicit crossing `cross(cur)` and safe accessors `cur.Previous()`/`cur.Origin()`.
    const untrustedAliases = new Set();
    for (const [alias, impPath] of imports.entries()) {
      if (!isCanonicalSafeImport(impPath)) {
        untrustedAliases.add(alias);
      }
    }
    if (untrustedAliases.size > 0) {
      const callRe = /\b([a-zA-Z_]\w*)\.([A-Z]\w*)\s*\(([^)]*)\)/g;
      let m02;
      while ((m02 = callRe.exec(clean)) !== null) {
        const pkgAlias = m02[1];
        const fnName = m02[2];
        const argList = m02[3];
        if (!untrustedAliases.has(pkgAlias)) continue;
        // Strip safe `cross(cur)` and `cur.Method(...)` before testing for bare `cur` forwarding
        const strippedArgs = argList
          .replace(/\bcross\s*\(\s*cur\s*\)/g, '')
          .replace(/\bcur\s*\.\s*\w+\s*\(/g, '');
        if (/(?:^|[,\s(])cur(?:$|[,\s)])/.test(strippedArgs)) {
          const ln = lineAtIndex(clean, m02.index);
          addFinding(
            'GNO-02',
            'CRITICAL',
            'Untrusted Realm Capability (`cur`) Forwarding',
            file,
            ln,
            snippetAtLine(raw, ln),
            `Forwards raw \`cur realm\` capability into non-standard external package \`${pkgAlias}.${fnName}(...)\` (${imports.get(pkgAlias)}) without explicit \`cross(cur)\` isolation.`,
            'Never pass raw `cur` into third-party realms; extract `cur.Previous().Address()` or use explicit `cross(cur)` when crossing.'
          );
          break;
        }
      }
    }

    // GNO-03: Unguarded chain/runtime/unsafe auth stack-walk (function-scoped!)
    const fileHasAssertOrigin = /\bruntime\.AssertOriginCall\s*\(/.test(clean);
    for (const fn of funcs) {
      const m03 = /\bunsafe\.(OriginCaller|PreviousRealm)\s*\(/.exec(fn.body);
      if (m03) {
        const fnHasAssert = /\bruntime\.AssertOriginCall\s*\(/.test(fn.body);
        if (!fnHasAssert && !fileHasAssertOrigin) {
          const ln = lineAtIndex(clean, fn.bodyStart + m03.index);
          addFinding(
            'GNO-03',
            'HIGH',
            'Unguarded `chain/runtime/unsafe` Auth Stack-Walk',
            file,
            ln,
            snippetAtLine(raw, ln),
            `Function \`${fn.name}\` calls \`unsafe.${m03[1]}()\` without \`runtime.AssertOriginCall()\`, risking cross-realm caller spoofing.`,
            'Replace with `cur.Previous().Address()` on crossing functions, or guard entrypoints with `runtime.AssertOriginCall()`.'
          );
          break;
        }
      }
    }

    // GNO-04: OriginSend TOCTOU Payment Verification Risk (function-scoped severity!)
    // - Missing `runtime.AssertOriginCall()` -> HIGH (-18)
    // - Has `runtime.AssertOriginCall()` but missing `.IsUserCall()` -> LOW (-3) defense-in-depth advisory
    for (const fn of funcs) {
      const m04 = /\b(?:unsafe|std)\.OriginSend\s*\(/.exec(fn.body);
      if (!m04) continue;
      const fnHasOriginAssert = /\bruntime\.AssertOriginCall\s*\(/.test(fn.body);
      const fnHasUserCall = /\.IsUserCall\s*\(/.test(fn.body);
      const ln = lineAtIndex(clean, fn.bodyStart + m04.index);
      if (!fnHasOriginAssert) {
        addFinding(
          'GNO-04',
          'HIGH',
          'Unguarded `OriginSend()` Payment Verification Risk',
          file,
          ln,
          snippetAtLine(raw, ln),
          `Function \`${fn.name}\` reads \`OriginSend()\` without \`runtime.AssertOriginCall()\`, exposing payment accounting to cross-realm TOCTOU replay.`,
          'Guard every `unsafe.OriginSend()` payment check with `runtime.AssertOriginCall()` and `cur.Previous().IsUserCall()`.'
        );
        break;
      } else if (!fnHasUserCall) {
        addFinding(
          'GNO-04',
          'LOW',
          '`OriginSend()` Missing `IsUserCall()` Hardening',
          file,
          ln,
          snippetAtLine(raw, ln),
          `Function \`${fn.name}\` enforces \`runtime.AssertOriginCall()\` before \`unsafe.OriginSend()\`, but omits \`cur.Previous().IsUserCall()\` (recommended hardening against ephemeral \`maketx run\` realms).`,
          'Add `if !cur.Previous().IsUserCall() { panic("EOA call required") }` alongside `runtime.AssertOriginCall()`.'
        );
        break;
      }
    }

    // GNO-05: Legacy "std" import debt
    const m05 = /^\s*"std"\s*$|import\s+"std"/m.exec(clean);
    if (m05) {
      const ln = lineAtIndex(clean, m05.index);
      addFinding(
        'GNO-05',
        'MEDIUM',
        'Deprecated Legacy `std` Import Debt',
        file,
        ln,
        snippetAtLine(raw, ln),
        'Imports legacy `"std"` package instead of v1.0.0-rc.0 capability-safe `"chain"`, `"chain/runtime"`, `"chain/banker"`.',
        'Migrate imports to `chain`, `chain/runtime`, `chain/banker`, and `gno.land/p/nt/*/v0`.'
      );
    }

    // GNO-09: Hardcoded Single-Key g1... Admin Literal without ownable/dao rotation
    const m09 = /==\s*(?:address\s*\()?"g1[a-z0-9]{38}"/.exec(clean);
    if (m09) {
      const hasRotation = /"gno\.land\/p\/nt\/ownable|TransferOwnership|"gno\.land\/r\/gov\/dao/.test(combined);
      if (!hasRotation) {
        const ln = lineAtIndex(clean, m09.index);
        addFinding(
          'GNO-09',
          'HIGH',
          'Hardcoded Single-Key `g1...` Admin Without Rotation',
          file,
          ln,
          snippetAtLine(raw, ln),
          'Compares caller directly against a hardcoded `g1...` address literal without `p/nt/ownable` or DAO governance rotation.',
          'Replace hardcoded admin checks with `gno.land/p/nt/ownable/v0` or `r/gov/dao` proposals.'
        );
      }
    }

    // GNO-10: Unhandled panic() inside Render(...) bricks gnoweb & gnomcp
    for (const fn of funcs) {
      if (fn.name === 'Render') {
        const m10 = /\bpanic\s*\(/.exec(fn.body);
        if (m10) {
          const ln = lineAtIndex(clean, fn.bodyStart + m10.index);
          addFinding(
            'GNO-10',
            'MEDIUM',
            'Unsafe `panic()` Inside `Render()` UI',
            file,
            ln,
            snippetAtLine(raw, ln),
            'Calling `panic()` inside `Render()` permanently bricks gnoweb rendering and `gnomcp` indexing on unexpected query paths.',
            'Return graceful Markdown error banners from `Render()` instead of panicking.'
          );
        }
      }
    }

    // GNO-11: Unchecked banker SendCoins without positive amount/balance guard (function-scoped!)
    for (const fn of funcs) {
      const m11 = /\.SendCoins\s*\(/.exec(fn.body);
      if (m11 && !/(?:<=\s*0|>\s*0|>=\s*\w+|insufficient|balance|BalanceOf|MinDeposit)/i.test(fn.body)) {
        const ln = lineAtIndex(clean, fn.bodyStart + m11.index);
        addFinding(
          'GNO-11',
          'MEDIUM',
          'Unchecked `SendCoins` Value Bounds',
          file,
          ln,
          snippetAtLine(raw, ln),
          `Function \`${fn.name}\` calls \`banker.SendCoins(...)\` without explicit positive-amount or balance sufficiency validation.`,
          'Validate `amount > 0` and verify realm escrow balance before executing `SendCoins`.'
        );
        break;
      }
    }

    // GNO-12: Privileged Crossing Function Calling Banker Without cur.IsCurrent() / AssertOriginCall Guard
    for (const fn of funcs) {
      if (!/^[A-Z]/.test(fn.name) || !/\b\w+\s+realm\b/.test(fn.params)) continue;
      const m12 = /\bbanker\.NewBanker\s*\(/.exec(fn.body);
      if (m12) {
        const hasGuard = /\.IsCurrent\s*\(|\bruntime\.AssertOriginCall\s*\(/.test(fn.body);
        if (!hasGuard) {
          const ln = lineAtIndex(clean, fn.bodyStart + m12.index);
          addFinding(
            'GNO-12',
            'MEDIUM',
            'Banker Crossing Missing `cur.IsCurrent()` Guard',
            file,
            ln,
            snippetAtLine(raw, ln),
            `Exported crossing function \`${fn.name}\` mints a \`banker.Banker\` without verifying \`cur.IsCurrent()\` or \`runtime.AssertOriginCall()\`.`,
            'Add `if !cur.IsCurrent() { panic("invalid realm context") }` before minting a realm banker.'
          );
          break;
        }
      }
    }

    // GNO-13: Unbounded AVL Iteration Inside Render() Without Pagination Cap
    for (const fn of funcs) {
      if (fn.name !== 'Render') continue;
      const m13 = /\.(?:Reverse)?Iterate\s*\(/.exec(fn.body);
      if (m13 && !/\breturn\s+true\b/.test(fn.body)) {
        const ln = lineAtIndex(clean, fn.bodyStart + m13.index);
        addFinding(
          'GNO-13',
          'MEDIUM',
          'Unbounded `avl.Iterate()` Inside `Render()`',
          file,
          ln,
          snippetAtLine(raw, ln),
          'Iterates an AVL tree inside `Render()` without an early-stop pagination cap (`return true`), exposing `gnoweb` and `gnomcp` to O(N) render gas DoS.',
          'Cap `Render()` AVL iteration to a fixed page size (e.g. `if count >= 50 { return true }`).'
        );
        break;
      }
    }

    // GNO-14: Floating-Point Non-Determinism in Realm Financial / Consensus State
    if (isRealm) {
      const m14 = /\b(?:float32|float64)\b/.exec(clean);
      if (m14) {
        const ln = lineAtIndex(clean, m14.index);
        addFinding(
          'GNO-14',
          'HIGH',
          'Non-Deterministic Floating-Point (`float32`/`float64`) in Realm',
          file,
          ln,
          snippetAtLine(raw, ln),
          `Uses IEEE-754 \`${m14[0]}\` inside stateful realm code, risking rounding drift and consensus divergence in financial accounting.`,
          'Use deterministic fixed-point integer arithmetic (`int64`, `uint64`, or basis-point scaling).'
        );
      }
    }

    // GNO-15: Unchecked Error Return on GRC20 Transfer / TransferFrom / Mint / Burn
    for (const fn of funcs) {
      const m15 = /(?:^|[\n;])[ \t]+[a-zA-Z_]\w*\.(?:Transfer|TransferFrom|Mint|Burn)\s*\([^\n]*\)[ \t]*(?:\n|$)/.exec(fn.body);
      if (m15) {
        const lineText = m15[0].trim();
        if (!/^(?:return\b|if\b|_?\s*,?\s*err\b|\w+\s*:=|\w+\s*=)/.test(lineText)) {
          const ln = lineAtIndex(clean, fn.bodyStart + m15.index + (m15[0].startsWith('\n') ? 1 : 0));
          addFinding(
            'GNO-15',
            'MEDIUM',
            'Unchecked GRC20 Token Transfer Error Return',
            file,
            ln,
            snippetAtLine(raw, ln),
            `Function \`${fn.name}\` invokes a GRC20 token mutation (\`${lineText.slice(0, 60)}\`) without checking the returned \`error\`.`,
            'Always check `if err := token.Transfer(...); err != nil { panic(err) }`.'
          );
          break;
        }
      }
    }
  }

  // GNO-06: Unbounded Package-Level Persistent Slice Mutation without AVL/BPTree indexing
  // Strictly checks `append(pkgVar, ...)` on package-level slice vars (zero false positives on local slices!)
  if (
    isRealm &&
    pkgSliceVars.size > 0 &&
    !/"gno\.land\/p\/nt\/avl\/v0"/.test(combined) &&
    !/"gno\.land\/p\/nt\/bptree/.test(combined)
  ) {
    outer06: for (const [file, raw] of codeFiles) {
      const clean = stripCommentsPreserveLines(raw);
      for (const sliceName of pkgSliceVars) {
        const appRe = new RegExp(`\\b${sliceName}\\s*=\\s*append\\s*\\(\\s*${sliceName}\\b`);
        const m06 = appRe.exec(clean);
        if (m06) {
          const ln = lineAtIndex(clean, m06.index);
          addFinding(
            'GNO-06',
            'MEDIUM',
            'Unbounded Package-Level Slice State Without AVL Indexing',
            file,
            ln,
            snippetAtLine(raw, ln),
            `Appends to persistent package-level slice \`${sliceName}\` without \`p/nt/avl/v0\` or \`bptree\` indexing, risking O(N) gas DoS.`,
            'Migrate persistent collections to `gno.land/p/nt/avl/v0` trees with paginated `Render()` iteration.'
          );
          break outer06;
        }
      }
    }
  }

  // GNO-07: Missing chain.Emit telemetry on stateful crossing functions
  // Excludes realms delegating token/governance events to `p/nt/grc20` or `r/gov/dao` proxy dispatch
  const hasPublicCrossing = /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm\b/.test(combined);
  const delegatesCanonicalEvents =
    /"gno\.land\/p\/nt\/grc20\//.test(combined) ||
    targetPath === 'gno.land/r/gov/dao' ||
    /\bchain\.Emit\s*\(/.test(combined);
  if (isRealm && hasPublicCrossing && !delegatesCanonicalEvents) {
    let hitFile = codeFiles[0]?.[0] || 'realm.gno';
    let hitLine = 1;
    let hitSnippet = '';
    for (const [file, raw] of codeFiles) {
      const clean = stripCommentsPreserveLines(raw);
      const m07 = /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm\b/.exec(clean);
      if (m07) {
        hitFile = file;
        hitLine = lineAtIndex(clean, m07.index);
        hitSnippet = snippetAtLine(raw, hitLine);
        break;
      }
    }
    addFinding(
      'GNO-07',
      'LOW',
      'Missing On-Chain Event Telemetry (`chain.Emit`)',
      hitFile,
      hitLine,
      hitSnippet,
      'Public crossing functions do not emit structured `chain.Emit(...)` events for indexers and watchdogs.',
      'Emit structured `chain.Emit(eventName, k, v, ...)` logs on every state-mutating entrypoint.'
    );
  }

  // GNO-08: Missing Render() gnoweb UI (supports both `func Render(string) string` AND v1.0 `func Render(cur realm, p string) string`)
  const hasRender = /func\s+Render\s*\(\s*(?:\w+\s+realm\s*,\s*)?\w*\s+string\s*\)\s*string/.test(combined);
  if (isRealm && !hasRender) {
    addFinding(
      'GNO-08',
      'INFO',
      'Missing Human-Auditable `Render(string)` View',
      codeFiles[0]?.[0] || 'realm.gno',
      1,
      snippetAtLine(codeFiles[0]?.[1] || '', 1),
      'Public realm does not expose a `Render(path string) string` (or crossing `Render(cur realm, path string) string`) gnoweb interface.',
      'Implement `Render(path string) string` so users and `gnomcp` agents can audit live state directly.'
    );
  }

  // Deduplicate by ruleId, keeping highest severity if triggered across multiple files
  const sevRank = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFO: 0 };
  const byRule = new Map();
  for (const f of findings) {
    const prev = byRule.get(f.ruleId);
    if (!prev || sevRank[f.severity] > sevRank[prev.severity]) {
      byRule.set(f.ruleId, f);
    }
  }
  const uniqueFindings = Array.from(byRule.values());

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
    analyzerVersion: '6.0.0-apex-15rule',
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
        ? `Clean Gno v1.0.0-rc.0 semantic audit across ${codeFiles.length} file(s): zero findings across GNO-01..GNO-15.`
        : `Semantic 15-rule audit across ${codeFiles.length} file(s): ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low (${rulesTriggered}).`,
  };
}

export async function fetchAbciBatch(rpcUrl, queries) {
  if (queries.length === 0) return [];
  const payload = queries.map((q, idx) => ({
    jsonrpc: '2.0',
    id: idx + 1,
    method: 'abci_query',
    params: { path: q.path, data: Buffer.from(q.data, 'utf8').toString('base64') },
  }));
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Gno RPC Batch HTTP ${res.status}`);
  const arr = await res.json();
  if (!Array.isArray(arr)) throw new Error('Expected JSON-RPC batch array');
  arr.sort((a, b) => a.id - b.id);
  return arr.map((item) => {
    const rb = item?.result?.response?.ResponseBase;
    if (!rb || rb.Error) return { error: rb?.Error || 'ABCI error', data: '' };
    return { error: null, data: rb.Data ? Buffer.from(rb.Data, 'base64').toString('utf8') : '' };
  });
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

  const batch = await fetchAbciBatch(
    rpcUrl,
    gnoFiles.map((fn) => ({ path: 'vm/qfile', data: `${targetPath}/${fn}` }))
  );
  const fileMap = {};
  gnoFiles.forEach((fn, i) => {
    if (!batch[i].error) fileMap[fn] = batch[i].data;
  });
  return analyzeGnoFiles(targetPath, fileMap);
}
