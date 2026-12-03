export interface Env {}

const ONYX_RPC = 'https://rpc.onyx.testnets.gno.land/';
const MAINNET_RPC = 'https://rpc.gno.land/';

const ONYX_DEPLOYMENT: any = {
  "deployed": true,
  "deployedAt": "2026-12-01T09:30:11.111Z",
  "network": "onyx-1",
  "rpcUrl": "https://rpc.onyx.testnets.gno.land",
  "deployer": "g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m",
  "riskPackagePath": "gno.land/p/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm/risk",
  "realmPath": "gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm",
  "gnowebUrl": "https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm",
  "packageDeployTxHash": "AE9C955D720B13F358B8150BB70FF5AD3D04DA1B35969F708255503DFB50FD55",
  "realmDeployTxHash": "20128D468A4D9A9F9CED6150C1A803B84FC7F52BDD6BEF9055F67DF754CC2B03",
  "bountyFundTxHash": "1F1ED9E4F1728E2C0D3003771FBA928F6F9B101F4BFD38FD7C9602C76967D1B5",
  "anchoredAudits": [
    {
      "targetPath": "gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm",
      "score": 100,
      "grade": "A+",
      "rulesTriggered": "NONE",
      "txHash": "3BADADD17D39A50915ED49CDAE5A6DD60A0085BE150300A864082369238E4007"
    },
    {
      "targetPath": "gno.land/r/sys/users",
      "score": 100,
      "grade": "A+",
      "rulesTriggered": "NONE",
      "txHash": "8D2272FDC2EDEE92546B3CE74C7C01F9FC51F9AA1853C68CB809BA15785816FE"
    },
    {
      "targetPath": "gno.land/r/gov/dao",
      "score": 70,
      "grade": "C",
      "rulesTriggered": "GNO-02,GNO-08",
      "txHash": "ADB9E642C443A353818A0661764CE162388A2710A9DB8E91C392E2546104F8BE"
    }
  ]
};

const ECOSYSTEM_COHORT = [
  'gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm',
  'gno.land/p/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm/risk',
  'gno.land/r/sys/users',
  'gno.land/r/sys/validators/v2',
  'gno.land/r/sys/params',
  'gno.land/r/sys/names',
  'gno.land/r/gov/dao',
  'gno.land/r/gnoland/wugnot',
  'gno.land/p/nt/ownable/v0',
  'gno.land/p/nt/avl/v0',
  'gno.land/p/nt/ufmt/v0',
  'gno.land/p/nt/seqid/v0',
];

const MCP_PROTOCOL_VERSION = '2024-11-05';
const MCP_TOOLS = [
  {
    name: 'scan_gno_realm',
    description: 'Fetches live .gno source code from onyx-1 or Gno Mainnet via ABCI vm/qfile and audits all 11 v1.0.0-rc.0 capability-security rules (GNO-01..GNO-11).',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', default: 'gno.land/r/sys/users' },
        network: { type: 'string', enum: ['onyx', 'mainnet'], default: 'onyx' },
      },
    },
  },
  {
    name: 'get_onyx_leaderboard',
    description: 'Audits 9 core live onyx-1 realms & packages in parallel via vm/qfile and returns a ranked ecosystem security leaderboard.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'read_verirealm_qrender',
    description: 'Reads live on-chain gnoweb Markdown state directly from the deployed VeriRealm onyx-1 realm via ABCI vm/qrender.',
    inputSchema: {
      type: 'object',
      properties: { subPath: { type: 'string', default: '' } },
    },
  },
  {
    name: 'generate_gnokey_audit_tx',
    description: 'Scans a Gno realm and emits the exact deterministic gnokey maketx call + composable IsTrusted() guard snippet.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: { path: { type: 'string' } },
    },
  },
];

function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

async function sha256Short(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return 'sha256:' + hex.slice(0, 24);
}

async function rpcStatus(rpcUrl: string) {
  try {
    const res = await fetch(rpcUrl.replace(/\/$/, '') + '/status');
    if (!res.ok) return { online: false, height: null, network: null, version: null };
    const j: any = await res.json();
    return {
      online: true,
      height: Number(j?.result?.sync_info?.latest_block_height || 0),
      network: j?.result?.node_info?.network || null,
      version: j?.result?.node_info?.version || null,
    };
  } catch {
    return { online: false, height: null, network: null, version: null };
  }
}

async function abciQuery(rpcUrl: string, abciPath: string, payload: string): Promise<string> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'abci_query',
      params: { path: abciPath, data: toBase64(payload) },
    }),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j: any = await res.json();
  const rb = j?.result?.response?.ResponseBase;
  if (!rb || rb.Error) throw new Error(`ABCI ${abciPath} error for ${payload}`);
  return rb.Data ? fromBase64(rb.Data) : '';
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

async function scanRealmLive(network: string, targetPath: string) {
  const cleanPath = targetPath.trim().replace(/\/+$/, '');
  if (!cleanPath.startsWith('gno.land/r/') && !cleanPath.startsWith('gno.land/p/')) {
    return { error: 'Target path must start with gno.land/r/ or gno.land/p/' };
  }
  const rpcUrl = network === 'mainnet' ? MAINNET_RPC : ONYX_RPC;
  const listing = await abciQuery(rpcUrl, 'vm/qfile', cleanPath);
  const files = listing
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((f) => f.endsWith('.gno') && !f.endsWith('_test.gno') && !f.includes('filetest'))
    .slice(0, 12);

  if (files.length === 0) {
    return { error: `No production .gno files found at ${cleanPath}` };
  }

  const fileEntries = await Promise.all(
    files.map(async (f) => [f, await abciQuery(rpcUrl, 'vm/qfile', `${cleanPath}/${f}`)] as const)
  );
  const combinedRaw = fileEntries.map(([n, body]) => `// FILE: ${n}\n${body}`).join('\n\n');
  const combined = stripComments(combinedRaw);
  const sourceHash = await sha256Short(combinedRaw);
  const isRealm = cleanPath.startsWith('gno.land/r/');

  const findings: Array<{ ruleId: string; severity: string; title: string; file: string; mitigation: string }> = [];
  const add = (ruleId: string, severity: string, title: string, file: string, mitigation: string) => {
    if (!findings.some((x) => x.ruleId === ruleId)) {
      findings.push({ ruleId, severity, title, file, mitigation });
    }
  };

  for (const [file, raw] of fileEntries) {
    const clean = stripComments(raw);
    if (/(?:var\s+\w+\s+banker\.Banker\b|\b\w+\s+banker\.Banker\b\s*$|var\s*\([^)]*\bbanker\.Banker\b)/m.test(clean)) {
      add('GNO-01', 'CRITICAL', 'Irrevocable Banker Capability Persistence', file, 'Mint banker.NewBanker(banker.BankerTypeRealmSend, cur) ephemerally inside function scope.');
    }
    const extCur = /\b([a-zA-Z_]\w*)\.([A-Z]\w*)\s*\([^)]*\bcur\b/.exec(clean);
    if (/"gno\.land\/r\//.test(clean) && extCur && !['banker', 'ownable', 'dao', 'runtime'].includes(extCur[1])) {
      add('GNO-02', 'CRITICAL', 'Untrusted Realm Capability (`cur`) Forwarding', file, 'Extract cur.Previous().Address() instead of passing cur into external realms.');
    }
    if (/\bunsafe\.(OriginCaller|PreviousRealm)\s*\(/.test(clean) && !/\bruntime\.AssertOriginCall\s*\(/.test(clean)) {
      add('GNO-03', 'HIGH', 'Unguarded `chain/runtime/unsafe` Auth Stack-Walk', file, 'Prefer cur.Previous().Address() or guard with runtime.AssertOriginCall().');
    }
    if ((/\bunsafe\.OriginSend\s*\(/.test(clean) || /\bstd\.OriginSend\s*\(/.test(clean)) && (!/\bruntime\.AssertOriginCall\s*\(/.test(clean) || !/\.IsUserCall\s*\(/.test(clean))) {
      add('GNO-04', 'HIGH', 'OriginSend TOCTOU Payment Verification Risk', file, 'Require BOTH runtime.AssertOriginCall() AND cur.Previous().IsUserCall().');
    }
    if (/^\s*"std"\s*$/m.test(clean) || /import\s+"std"/.test(clean)) {
      add('GNO-05', 'MEDIUM', 'Deprecated Legacy `std` Import Debt', file, 'Migrate to chain, chain/runtime, chain/banker, and gno.land/p/nt/*/v0.');
    }
    if (/==\s*(?:address\s*\()?"g1[a-z0-9]{38}"/.test(clean) && !/"gno\.land\/p\/nt\/ownable|TransferOwnership|"gno\.land\/r\/gov\/dao/.test(clean)) {
      add('GNO-09', 'HIGH', 'Hardcoded Single-Key `g1...` Admin Without Rotation', file, 'Replace hardcoded admin checks with gno.land/p/nt/ownable/v0 or r/gov/dao.');
    }
    const renderMatch = /func\s+Render\s*\([^)]*\)\s*string\s*\{([\s\S]*?)\n\}/.exec(clean);
    if (renderMatch && /\bpanic\s*\(/.test(renderMatch[1])) {
      add('GNO-10', 'MEDIUM', 'Unsafe `panic()` Inside `Render()` UI', file, 'Return clean Markdown error banners from Render() instead of panicking.');
    }
    if (/\.SendCoins\s*\(/.test(clean) && !/(?:<=\s*0|>\s*0|insufficient|balance)/i.test(clean)) {
      add('GNO-11', 'MEDIUM', 'Unchecked `SendCoins` Value Bounds', file, 'Validate amount > 0 and balance sufficiency before executing SendCoins.');
    }
  }

  if (isRealm && !/"gno\.land\/p\/nt\/avl\/v0"/.test(combined) && !/"gno\.land\/p\/nt\/bptree/.test(combined)) {
    if (/\bappend\s*\(/.test(combined) && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(combined)) {
      add('GNO-06', 'MEDIUM', 'Unbounded Slice State Without AVL Indexing', files[0], 'Index records in gno.land/p/nt/avl/v0 to prevent gas DoS.');
    }
  }
  if (isRealm && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(combined) && !/\bchain\.Emit\s*\(/.test(combined)) {
    add('GNO-07', 'LOW', 'Missing On-Chain Event Telemetry (`chain.Emit`)', files[0], 'Emit structured chain.Emit(...) events on state-changing crossing calls.');
  }
  if (isRealm && !/func\s+Render\s*\(\s*\w*\s+string\s*\)\s*string/.test(combined)) {
    add('GNO-08', 'INFO', 'Missing Human-Auditable `Render(string)` View', files[0], 'Expose a Render(path string) string gnoweb interface.');
  }

  const counts = {
    critical: findings.filter((f) => f.severity === 'CRITICAL').length,
    high: findings.filter((f) => f.severity === 'HIGH').length,
    medium: findings.filter((f) => f.severity === 'MEDIUM').length,
    low: findings.filter((f) => f.severity === 'LOW').length,
    info: findings.filter((f) => f.severity === 'INFO').length,
  };
  const score = Math.max(0, 100 - counts.critical * 30 - counts.high * 18 - counts.medium * 8 - counts.low * 3);
  const grade = score >= 95 ? 'A+' : score >= 88 ? 'A' : score >= 78 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'F';
  const rulesTriggered = findings.map((f) => f.ruleId).join(',') || 'NONE';
  const summary =
    findings.length === 0
      ? `Clean Gno v1.0.0-rc.0 audit across ${files.length} file(s): zero findings across GNO-01..GNO-11.`
      : `Scanned ${files.length} file(s): ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low (${rulesTriggered}).`;

  const anchorRealm = ONYX_DEPLOYMENT.realmPath;
  const gnokeyCmd = `gnokey maketx call -pkgpath "${anchorRealm}" -func "SubmitAudit" -args "${cleanPath}" -args "${sourceHash}" -args "${counts.critical}" -args "${counts.high}" -args "${counts.medium}" -args "${counts.low}" -args "${rulesTriggered}" -args "${summary}" -gas-fee 1000000ugnot -gas-wanted 5000000 -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 <your_key>`;

  return {
    network: network === 'mainnet' ? 'gnoland-1' : 'onyx-1',
    targetPath: cleanPath,
    fileCount: files.length,
    files,
    sourceHash,
    score,
    grade,
    passedTrustGate80: score >= 80 && counts.critical === 0,
    counts,
    rulesTriggered,
    summary,
    findings,
    gnokeyAnchorCommand: gnokeyCmd,
    badgeUrl: `https://verirealm.tranduybaocloud2026.workers.dev/badge.svg?path=${encodeURIComponent(cleanPath)}`,
    composableGuardSnippet: `if !verirealm.IsTrusted("${cleanPath}", 85) { panic("failed VeriRealm security gate") }`,
  };
}

function toSarif(report: any) {
  const levelFor = (sev: string) => (sev === 'CRITICAL' || sev === 'HIGH' ? 'error' : sev === 'MEDIUM' ? 'warning' : 'note');
  return {
    $schema: 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'VeriRealm Gno v1.0.0-rc.0 Security Analyzer',
            version: '3.0.0',
            informationUri: 'https://verirealm.tranduybaocloud2026.workers.dev',
            rules: (report.findings || []).map((f: any) => ({
              id: f.ruleId,
              name: f.title,
              shortDescription: { text: f.title },
              help: { text: f.mitigation },
              defaultConfiguration: { level: levelFor(f.severity) },
            })),
          },
        },
        results: (report.findings || []).map((f: any) => ({
          ruleId: f.ruleId,
          level: levelFor(f.severity),
          message: { text: `${f.title} — Mitigation: ${f.mitigation}` },
          locations: [{ physicalLocation: { artifactLocation: { uri: `${report.targetPath}/${f.file}` } } }],
        })),
      },
    ],
  };
}

async function auditRawSource(targetPath: string, sourceCode: string) {
  const cleanPath = (targetPath || 'gno.land/r/custom/draft').trim();
  const raw = String(sourceCode || '');
  const clean = stripComments(raw);
  const sourceHash = await sha256Short(raw);
  const isRealm = cleanPath.startsWith('gno.land/r/');
  const findings: Array<{ ruleId: string; severity: string; title: string; file: string; mitigation: string }> = [];
  const add = (ruleId: string, severity: string, title: string, mitigation: string) => {
    if (!findings.some((x) => x.ruleId === ruleId)) findings.push({ ruleId, severity, title, file: 'draft.gno', mitigation });
  };
  if (/(?:var\s+\w+\s+banker\.Banker\b|\b\w+\s+banker\.Banker\b\s*$|var\s*\([^)]*\bbanker\.Banker\b)/m.test(clean)) add('GNO-01', 'CRITICAL', 'Irrevocable Banker Capability Persistence', 'Mint banker.NewBanker(...) inside function scope only.');
  const extCur = /\b([a-zA-Z_]\w*)\.([A-Z]\w*)\s*\([^)]*\bcur\b/.exec(clean);
  if (/"gno\.land\/r\//.test(clean) && extCur && !['banker', 'ownable', 'dao', 'runtime'].includes(extCur[1])) add('GNO-02', 'CRITICAL', 'Untrusted Realm Capability (`cur`) Forwarding', 'Pass cur.Previous().Address() instead of forwarding cur.');
  if (/\bunsafe\.(OriginCaller|PreviousRealm)\s*\(/.test(clean) && !/\bruntime\.AssertOriginCall\s*\(/.test(clean)) add('GNO-03', 'HIGH', 'Unguarded unsafe Auth Stack-Walk', 'Use cur.Previous().Address() or guard with runtime.AssertOriginCall().');
  if ((/\bunsafe\.OriginSend\s*\(/.test(clean) || /\bstd\.OriginSend\s*\(/.test(clean)) && (!/\bruntime\.AssertOriginCall\s*\(/.test(clean) || !/\.IsUserCall\s*\(/.test(clean))) add('GNO-04', 'HIGH', 'OriginSend TOCTOU Payment Verification Risk', 'Pair BOTH runtime.AssertOriginCall() AND cur.Previous().IsUserCall().');
  if (/^\s*"std"\s*$/m.test(clean) || /import\s+"std"/.test(clean)) add('GNO-05', 'MEDIUM', 'Deprecated Legacy `std` Import Debt', 'Migrate to chain, chain/runtime, chain/banker.');
  if (isRealm && !/"gno\.land\/p\/nt\/avl\/v0"/.test(clean) && /\bappend\s*\(/.test(clean) && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(clean)) add('GNO-06', 'MEDIUM', 'Unbounded Slice State Without AVL Indexing', 'Index state in gno.land/p/nt/avl/v0.');
  if (isRealm && /func\s+[A-Z]\w*\s*\(\s*\w+\s+realm/.test(clean) && !/\bchain\.Emit\s*\(/.test(clean)) add('GNO-07', 'LOW', 'Missing On-Chain Event Telemetry (`chain.Emit`)', 'Emit chain.Emit(...) on state mutations.');
  if (isRealm && !/func\s+Render\s*\(\s*\w*\s+string\s*\)\s*string/.test(clean)) add('GNO-08', 'INFO', 'Missing Human-Auditable `Render(string)` View', 'Add Render(path string) string.');
  if (/==\s*(?:address\s*\()?"g1[a-z0-9]{38}"/.test(clean) && !/"gno\.land\/p\/nt\/ownable|TransferOwnership|"gno\.land\/r\/gov\/dao/.test(clean)) add('GNO-09', 'HIGH', 'Hardcoded Single-Key `g1...` Admin', 'Use gno.land/p/nt/ownable/v0 or r/gov/dao.');
  const rm = /func\s+Render\s*\([^)]*\)\s*string\s*\{([\s\S]*?)\n\}/.exec(clean);
  if (rm && /\bpanic\s*\(/.test(rm[1])) add('GNO-10', 'MEDIUM', 'Unsafe `panic()` Inside `Render()` UI', 'Return Markdown error messages instead of panicking.');
  if (/\.SendCoins\s*\(/.test(clean) && !/(?:<=\s*0|>\s*0|insufficient|balance)/i.test(clean)) add('GNO-11', 'MEDIUM', 'Unchecked `SendCoins` Value Bounds', 'Guard amount > 0 and balance before SendCoins.');
  const counts = {
    critical: findings.filter((f) => f.severity === 'CRITICAL').length,
    high: findings.filter((f) => f.severity === 'HIGH').length,
    medium: findings.filter((f) => f.severity === 'MEDIUM').length,
    low: findings.filter((f) => f.severity === 'LOW').length,
    info: findings.filter((f) => f.severity === 'INFO').length,
  };
  const score = Math.max(0, 100 - counts.critical * 30 - counts.high * 18 - counts.medium * 8 - counts.low * 3);
  const grade = score >= 95 ? 'A+' : score >= 88 ? 'A' : score >= 78 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'F';
  return { targetPath: cleanPath, sourceHash, score, grade, passedTrustGate80: score >= 80 && counts.critical === 0, counts, rulesTriggered: findings.map((f) => f.ruleId).join(',') || 'NONE', findings };
}

async function buildEcosystemLeaderboard() {
  const results = await Promise.all(
    ECOSYSTEM_COHORT.map((p) =>
      scanRealmLive('onyx', p).catch((e) => ({ targetPath: p, error: String(e) }))
    )
  );
  const clean = results.filter((r: any) => !r.error);
  clean.sort((a: any, b: any) => b.score - a.score);
  return {
    network: 'onyx-1',
    scannedCount: clean.length,
    avgScore: clean.length ? Math.round(clean.reduce((s: number, x: any) => s + x.score, 0) / clean.length) : 0,
    checkedAt: new Date().toISOString(),
    realms: clean.map((r: any) => ({
      targetPath: r.targetPath,
      fileCount: r.fileCount,
      score: r.score,
      grade: r.grade,
      rulesTriggered: r.rulesTriggered,
      passedTrustGate80: r.passedTrustGate80,
      sourceHash: r.sourceHash,
    })),
  };
}

function renderBadgeSvg(targetPath: string, score: number, grade: string) {
  const color = score >= 90 ? '#22c55e' : score >= 75 ? '#38bdf8' : score >= 60 ? '#f59e0b' : '#f43f5e';
  const shortPath = targetPath.replace(/^gno\.land\//, '').slice(0, 32);
  const leftText = `VeriRealm · ${shortPath}`;
  const rightText = `${score}/100 (${grade})`;
  const leftW = Math.max(145, leftText.length * 6.8 + 18);
  const rightW = Math.max(92, rightText.length * 7.2 + 16);
  const totalW = Math.round(leftW + rightW);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" role="img" aria-label="${leftText}: ${rightText}">
  <rect width="${totalW}" height="24" rx="5" fill="#0f172a"/>
  <rect x="${Math.round(leftW)}" width="${Math.round(rightW)}" height="24" rx="5" fill="${color}"/>
  <rect x="${Math.round(leftW)}" width="6" height="24" fill="${color}"/>
  <text x="${Math.round(leftW / 2)}" y="16" text-anchor="middle" fill="#f8fafc" font-family="ui-monospace,Consolas,sans-serif" font-size="11" font-weight="700">${leftText}</text>
  <text x="${Math.round(leftW + rightW / 2)}" y="16" text-anchor="middle" fill="#04120b" font-family="ui-monospace,Consolas,sans-serif" font-size="11" font-weight="900">${rightText}</text>
</svg>`;
}

async function handleMcp(body: any) {
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: 'verirealm-gno-mcp', version: '2.0.0' },
      },
    };
  }
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  if (method === 'tools/call') {
    const name = params.name;
    const args = params.arguments || {};
    let data: any;
    if (name === 'scan_gno_realm' || name === 'generate_gnokey_audit_tx') {
      data = await scanRealmLive(args.network || 'onyx', args.path || 'gno.land/r/sys/users');
    } else if (name === 'get_onyx_leaderboard') {
      data = await buildEcosystemLeaderboard();
    } else if (name === 'read_verirealm_qrender') {
      const sub = String(args.subPath || '').replace(/^\/+/, '');
      const md = await abciQuery(ONYX_RPC, 'vm/qrender', `${ONYX_DEPLOYMENT.realmPath}:${sub}`);
      data = { realm: ONYX_DEPLOYMENT.realmPath, subPath: sub, markdown: md };
    } else {
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
      },
    };
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported method: ${method}` } };
}

function renderHtml(onyx: Awaited<ReturnType<typeof rpcStatus>>, origin: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>VeriRealm v2.0 — Composable On-Chain Realm Security Registry, Badge CDN &amp; MCP Auditor for Gno.land</title>
<style>
  :root { --bg:#080c14; --card:#101827; --line:#1f2937; --accent:#22c55e; --cyan:#38bdf8; --amber:#f59e0b; --crit:#fb7185; --text:#f3f4f6; --muted:#9ca3af; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { background:radial-gradient(circle at 80% 8%, rgba(34,197,94,.14), transparent 36%), var(--bg); color:var(--text); font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif; line-height:1.55; }
  .wrap { max-width:1160px; margin:0 auto; padding:26px 20px 64px; }
  .top { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; }
  .pill { display:inline-flex; align-items:center; gap:8px; padding:6px 14px; border-radius:999px; border:1px solid rgba(34,197,94,.4); background:rgba(34,197,94,.1); color:#86efac; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.04em; }
  .dot { width:8px; height:8px; border-radius:50%; background:var(--accent); box-shadow:0 0 10px var(--accent); }
  h1 { font-size:clamp(30px,4.5vw,46px); margin:16px 0 10px; letter-spacing:-.02em; }
  .lead { color:#d1d5db; max-width:820px; font-size:16px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:14px; margin:20px 0; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px; margin-top:18px; }
  .grid .card { margin-top:0; }
  .k { font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; }
  .v { font-size:22px; font-weight:800; margin-top:4px; }
  .sub { font-size:12px; color:#6b7280; margin-top:4px; font-family:ui-monospace,Consolas,monospace; word-break:break-all; }
  h2 { font-size:19px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; }
  .row { display:flex; flex-wrap:wrap; gap:10px; margin:12px 0; }
  select, input { background:#060910; border:1px solid #374151; color:var(--text); border-radius:10px; padding:10px 12px; font-size:14px; }
  input { flex:1; min-width:260px; font-family:ui-monospace,Consolas,monospace; }
  button { background:linear-gradient(135deg,#22c55e,#14b8a6); color:#04120b; border:none; border-radius:10px; padding:9px 16px; font-weight:800; cursor:pointer; font-size:13px; }
  button.sec { background:#111c2d; color:#86efac; border:1px solid rgba(34,197,94,.4); }
  button:disabled { opacity:.5; cursor:not-allowed; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
  .chip { background:#111c2d; border:1px solid #26354d; color:#cbd5e1; padding:5px 10px; border-radius:999px; font-size:12px; cursor:pointer; font-family:ui-monospace,Consolas,monospace; }
  .chip:hover { border-color:var(--accent); color:var(--accent); }
  pre { background:#05080f; border:1px solid #1f2937; border-radius:10px; padding:14px; overflow:auto; font-size:12px; color:#d1d5db; max-height:420px; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th, td { text-align:left; padding:9px 10px; border-bottom:1px solid var(--line); }
  th { color:var(--muted); font-size:11.5px; text-transform:uppercase; }
  a { color:var(--cyan); text-decoration:none; }
  a:hover { text-decoration:underline; }
  .grade { display:inline-block; padding:2px 8px; border-radius:999px; font-weight:800; font-size:12px; }
  .gA { background:rgba(34,197,94,.16); color:#86efac; }
  .gB { background:rgba(56,189,248,.16); color:#7dd3fc; }
  .gC { background:rgba(245,158,11,.16); color:#fcd34d; }
  .gF { background:rgba(244,63,94,.16); color:#fda4af; }
  .footer { margin-top:36px; padding-top:16px; border-top:1px solid var(--line); display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; font-size:13px; color:var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <span class="pill"><span class="dot"></span>Gnome Tavern Hackathon v2.0 · Gno.land (onyx-1 · v1.0.0-rc.0)</span>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="adenaBtn" class="sec">Connect Adena Wallet (onyx-1)</button>
      <a href="${ONYX_DEPLOYMENT.gnowebUrl}" target="_blank" rel="noreferrer" class="chip" style="padding:8px 12px">Open Live gnoweb Realm ↗</a>
      <a href="https://github.com/duybao01/verirealm-gno" target="_blank" rel="noreferrer" class="chip" style="padding:8px 12px">GitHub Repo</a>
    </div>
  </div>
  <h1>VeriRealm</h1>
  <p class="lead">
    Composable <strong>On-Chain Security Attestation Registry</strong>, <strong>11-Rule <code>v1.0.0-rc.0</code> Capability-Security Analyzer</strong>, <strong><code>ugnot</code> Bug Bounty Escrow</strong>, <strong>Embeddable SVG Security Badges</strong>, and <strong>Remote <code>gnomcp</code> MCP Server (<code>/mcp</code>)</strong> — live on <code>onyx-1</code>.
  </p>

  <div class="grid">
    <div class="card">
      <div class="k">Onyx-1 Testnet RPC</div>
      <div class="v" style="color:var(--accent)">${onyx.online ? 'ONLINE · #' + onyx.height : 'DEGRADED'}</div>
      <div class="sub">${onyx.network || 'onyx-1'} · ${onyx.version || 'v1.0.0-rc.0'}</div>
    </div>
    <div class="card" style="border-color:rgba(34,197,94,.45)">
      <div class="k">Live Onyx-1 Realm</div>
      <div class="v" style="font-size:15px"><a href="${ONYX_DEPLOYMENT.gnowebUrl}" target="_blank" rel="noreferrer">${ONYX_DEPLOYMENT.realmPath}</a></div>
      <div class="sub">8 GNOT Escrowed Across 3 Bounties · 9 On-Chain Audits</div>
    </div>
    <div class="card">
      <div class="k">Security Taxonomy</div>
      <div class="v">11 v1.0 Rules</div>
      <div class="sub">GNO-01..GNO-11 · Banker, cur, TOCTOU, Panic</div>
    </div>
    <div class="card">
      <div class="k">Remote gnomcp / MCP</div>
      <div class="v" style="font-size:17px;font-family:ui-monospace,Consolas,monospace">POST /mcp (4 tools)</div>
      <div class="sub">SVG Badge CDN: /badge.svg?path=...</div>
    </div>
  </div>

  <div class="card">
    <h2>
      <span>1. Live On-Chain Gno Realm Scanner + 1-Click Adena Anchoring</span>
      <button id="anchorAdenaBtn" class="sec" disabled>Anchor Scan On-Chain via Adena</button>
    </h2>
    <p style="color:var(--muted);font-size:13.5px;margin-bottom:10px">Fetches real <code>.gno</code> source code via ABCI <code>vm/qfile</code>, audits all 11 <code>v1.0.0-rc.0</code> rules, generates an embeddable SVG security badge, and lets you anchor directly on <code>onyx-1</code> via Adena Wallet or <code>gnokey</code>.</p>
    <div class="chips">
      <span class="chip" data-path="${ONYX_DEPLOYMENT.realmPath}">r/.../verirealm (Our Realm)</span>
      <span class="chip" data-path="gno.land/r/sys/users">gno.land/r/sys/users</span>
      <span class="chip" data-path="gno.land/r/sys/validators/v2">gno.land/r/sys/validators/v2</span>
      <span class="chip" data-path="gno.land/r/sys/params">gno.land/r/sys/params</span>
      <span class="chip" data-path="gno.land/r/gov/dao">gno.land/r/gov/dao</span>
      <span class="chip" data-path="gno.land/p/nt/ownable/v0">gno.land/p/nt/ownable/v0</span>
    </div>
    <div class="row">
      <select id="net">
        <option value="onyx">Onyx-1 Testnet (rpc.onyx.testnets.gno.land)</option>
        <option value="mainnet">Gno.land Mainnet (rpc.gno.land)</option>
      </select>
      <input id="pkg" value="gno.land/r/sys/users" placeholder="gno.land/r/..." />
      <button id="go">Scan Live On-Chain Code</button>
    </div>
    <div id="badgePreview" style="margin:8px 0;display:none"></div>
    <pre id="out">Click "Scan Live On-Chain Code" to audit real .gno source directly from onyx-1...</pre>
  </div>

  <div class="card">
    <h2>
      <span>2. Live Onyx-1 Ecosystem Security Leaderboard (9 Core Realms &amp; Packages)</span>
      <button id="lbBtn" class="sec">Refresh Live Ecosystem Audit</button>
    </h2>
    <table>
      <thead><tr><th>Realm / Package Path</th><th>Files</th><th>Score</th><th>Triggered Rules</th><th>Embeddable README Badge</th></tr></thead>
      <tbody id="lbBody"><tr><td colspan="5" style="color:var(--muted)">Loading live 9-realm onyx-1 security leaderboard via ABCI vm/qfile...</td></tr></tbody>
    </table>
  </div>

  <div class="card">
    <h2>
      <span>3. Live On-Chain <code>vm/qrender</code> Proof (Read Directly From Deployed Onyx-1 Realm)</span>
      <button id="qrenderBtn" class="sec">Reload Live On-Chain Render()</button>
    </h2>
    <pre id="qrenderOut">Fetching live ABCI vm/qrender from ${ONYX_DEPLOYMENT.realmPath}...</pre>
  </div>

  <div class="card">
    <h2>
      <span>4. Live Browser Pre-Deploy Gno Code Playground (Instant GNO-01..GNO-11 &amp; SARIF 2.1.0 CI Audit)</span>
      <button id="auditDraftBtn">Audit Draft Code Live</button>
    </h2>
    <p style="color:var(--muted);font-size:13px;margin-bottom:8px">Paste any draft <code>.gno</code> contract before deploying to <code>onyx-1</code>. Also supports GitHub Code Scanning via <code>/api/scan?path=...&amp;format=sarif</code>.</p>
    <textarea id="draftCode" style="width:100%;min-height:130px;background:#05080f;border:1px solid #374151;color:#d1d5db;border-radius:10px;padding:12px;font-family:ui-monospace,Consolas,monospace;font-size:12px">package badvault
import ("chain/banker"; "chain/runtime/unsafe")
var cachedBanker banker.Banker
func Deposit(cur realm) {
  if cur.Previous().Address() == "g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m" {
    _ = unsafe.OriginSend()
  }
}
func Render(path string) string { panic("broken ui") }</textarea>
    <pre id="draftOut" style="margin-top:10px">Click "Audit Draft Code Live" to run all 11 Gno v1.0.0-rc.0 rules on your pasted code...</pre>
  </div>

  <div class="card">
    <h2>4. 11 Canonical Gno <code>v1.0.0-rc.0</code> Security Rules (<code>GNO-01..GNO-11</code>)</h2>
    <table>
      <thead><tr><th>Rule</th><th>Severity</th><th>What VeriRealm Catches</th></tr></thead>
      <tbody>
        <tr><td><code>GNO-01</code></td><td><strong style="color:#fb7185">CRITICAL (-30)</strong></td><td>Persisting <code>banker.Banker</code> in package-level vars/structs (irrevocable spending grant)</td></tr>
        <tr><td><code>GNO-02</code></td><td><strong style="color:#fb7185">CRITICAL (-30)</strong></td><td>Passing <code>cur realm</code> capability into untrusted external realms</td></tr>
        <tr><td><code>GNO-03</code></td><td><strong style="color:#fbbf24">HIGH (-18)</strong></td><td><code>unsafe.OriginCaller()</code> / <code>unsafe.PreviousRealm()</code> auth without <code>runtime.AssertOriginCall()</code></td></tr>
        <tr><td><code>GNO-04</code></td><td><strong style="color:#fbbf24">HIGH (-18)</strong></td><td><code>unsafe.OriginSend()</code> payment check missing BOTH <code>AssertOriginCall()</code> AND <code>IsUserCall()</code></td></tr>
        <tr><td><code>GNO-05</code></td><td><strong>MEDIUM (-8)</strong></td><td>Legacy <code>"std"</code> import debt instead of <code>chain</code> / <code>chain/runtime</code> / <code>chain/banker</code></td></tr>
        <tr><td><code>GNO-06</code></td><td><strong>MEDIUM (-8)</strong></td><td>Unbounded slice state mutation in crossing functions without <code>p/nt/avl/v0</code></td></tr>
        <tr><td><code>GNO-07</code></td><td>LOW (-3)</td><td>State-changing crossing functions missing <code>chain.Emit(...)</code> audit telemetry</td></tr>
        <tr><td><code>GNO-08</code></td><td>INFO (0)</td><td>Public realm missing human-auditable <code>Render(path string) string</code> view</td></tr>
        <tr><td><code>GNO-09</code></td><td><strong style="color:#fbbf24">HIGH (-18)</strong></td><td>Hardcoded single-key <code>g1...</code> admin literal without <code>ownable/v0</code> or <code>r/gov/dao</code> rotation</td></tr>
        <tr><td><code>GNO-10</code></td><td><strong>MEDIUM (-8)</strong></td><td>Unsafe <code>panic()</code> inside <code>Render(path string)</code> that bricks gnoweb &amp; <code>gnomcp</code></td></tr>
        <tr><td><code>GNO-11</code></td><td><strong>MEDIUM (-8)</strong></td><td>Unchecked <code>SendCoins(...)</code> transfer without explicit <code>&gt; 0</code> or balance validation</td></tr>
      </tbody>
    </table>
  </div>

  <div class="footer">
    <div>Built by <strong>TrustLens Labs</strong> · Gnome Tavern Hackathon (2026)</div>
    <div>Remote MCP: <a href="/.well-known/mcp/server-card.json">${origin}/mcp</a> · Leaderboard API: <a href="/api/leaderboard">/api/leaderboard</a> · Badge CDN: <a href="/badge.svg?path=gno.land/r/sys/users">/badge.svg</a></div>
  </div>
</div>
<script>
let lastReport = null;
let adenaAccount = null;
const REALM_PATH = '${ONYX_DEPLOYMENT.realmPath}';

document.querySelectorAll('.chip[data-path]').forEach(el => {
  el.addEventListener('click', () => {
    document.getElementById('pkg').value = el.dataset.path;
    document.getElementById('go').click();
  });
});

document.getElementById('go').addEventListener('click', async () => {
  const net = document.getElementById('net').value;
  const pkg = document.getElementById('pkg').value.trim();
  const out = document.getElementById('out');
  out.textContent = 'Fetching live .gno source via ABCI vm/qfile from ' + net + '...';
  try {
    const r = await fetch('/api/scan?network=' + encodeURIComponent(net) + '&path=' + encodeURIComponent(pkg));
    const j = await r.json();
    lastReport = j;
    document.getElementById('anchorAdenaBtn').disabled = Boolean(j.error);
    if (!j.error && j.badgeUrl) {
      const bp = document.getElementById('badgePreview');
      bp.style.display = 'block';
      bp.innerHTML = '<img src="/badge.svg?path=' + encodeURIComponent(pkg) + '" alt="VeriRealm Badge" style="vertical-align:middle" /> &nbsp;<code style="font-size:11.5px;color:#94a3b8">![VeriRealm](' + j.badgeUrl + ')</code>';
    }
    out.textContent = JSON.stringify(j, null, 2);
  } catch (e) {
    out.textContent = 'Error: ' + String(e);
  }
});

async function loadLeaderboard() {
  const tbody = document.getElementById('lbBody');
  tbody.innerHTML = '<tr><td colspan="5" style="color:#9ca3af">Scanning 9 live onyx-1 realms via ABCI vm/qfile...</td></tr>';
  try {
    const d = await (await fetch('/api/leaderboard')).json();
    tbody.innerHTML = (d.realms || []).map(r => {
      const gCls = r.score >= 88 ? 'gA' : r.score >= 78 ? 'gB' : r.score >= 65 ? 'gC' : 'gF';
      return '<tr>' +
        '<td><a href="#" onclick="document.getElementById(\\'pkg\\').value=\\'' + r.targetPath + '\\';document.getElementById(\\'go\\').click();return false;"><code>' + r.targetPath + '</code></a></td>' +
        '<td>' + r.fileCount + '</td>' +
        '<td><span class="grade ' + gCls + '">' + r.score + '/100 (' + r.grade + ')</span></td>' +
        '<td><code>' + r.rulesTriggered + '</code></td>' +
        '<td><a href="/badge.svg?path=' + encodeURIComponent(r.targetPath) + '" target="_blank"><img src="/badge.svg?path=' + encodeURIComponent(r.targetPath) + '" height="20" /></a></td>' +
      '</tr>';
    }).join('');
  } catch (e) {
    tbody.innerHTML = '<tr><td colspan="5">Error: ' + String(e) + '</td></tr>';
  }
}

async function loadQrender() {
  const out = document.getElementById('qrenderOut');
  try {
    const d = await (await fetch('/api/qrender')).json();
    out.textContent = d.markdown || JSON.stringify(d, null, 2);
  } catch (e) {
    out.textContent = 'qrender error: ' + String(e);
  }
}

document.getElementById('adenaBtn').addEventListener('click', async () => {
  if (!window.adena) {
    alert('Adena Wallet extension not detected. Install Adena (adena.app) or copy the gnokey CLI command from any scan report!');
    return;
  }
  try {
    await window.adena.AddEstablish('VeriRealm Security Registry');
    const acc = await window.adena.GetAccount();
    adenaAccount = acc?.data?.address || 'connected';
    document.getElementById('adenaBtn').textContent = 'Adena: ' + adenaAccount.slice(0, 8) + '...' + adenaAccount.slice(-4);
  } catch (e) {
    alert('Adena connect cancelled: ' + String(e?.message || e));
  }
});

document.getElementById('anchorAdenaBtn').addEventListener('click', async () => {
  if (!lastReport || lastReport.error) return;
  if (!window.adena) {
    alert('Install Adena Wallet (adena.app) or run the exact gnokeyAnchorCommand printed below.');
    return;
  }
  try {
    if (!adenaAccount) {
      await window.adena.AddEstablish('VeriRealm Security Registry');
      const acc = await window.adena.GetAccount();
      adenaAccount = acc?.data?.address;
    }
    const res = await window.adena.DoContract({
      messages: [{
        type: '/vm.m_call',
        value: {
          caller: adenaAccount,
          send: '',
          pkg_path: REALM_PATH,
          func: 'SubmitAudit',
          args: [
            lastReport.targetPath,
            lastReport.sourceHash,
            String(lastReport.counts.critical),
            String(lastReport.counts.high),
            String(lastReport.counts.medium),
            String(lastReport.counts.low),
            lastReport.rulesTriggered,
            lastReport.summary,
          ],
        },
      }],
      gasFee: 1000000,
      gasWanted: 5000000,
      memo: 'VeriRealm v2.0 On-Chain Security Audit',
    });
    document.getElementById('out').textContent = 'Adena SubmitAudit Result:\\n' + JSON.stringify(res, null, 2);
  } catch (e) {
    alert('Adena transaction cancelled: ' + String(e?.message || e));
  }
});

document.getElementById('lbBtn').addEventListener('click', loadLeaderboard);
document.getElementById('qrenderBtn').addEventListener('click', loadQrender);
document.getElementById('auditDraftBtn').addEventListener('click', async () => {
  const out = document.getElementById('draftOut');
  out.textContent = 'Running GNO-01..GNO-11 static analysis...';
  const r = await fetch('/api/audit-source', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetPath: 'gno.land/r/custom/draft', source: document.getElementById('draftCode').value }),
  });
  out.textContent = JSON.stringify(await r.json(), null, 2);
});
loadLeaderboard();
loadQrender();
</script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, _env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }

    if (url.pathname === '/api/status') {
      const onyx = await rpcStatus(ONYX_RPC);
      return new Response(JSON.stringify({ version: '3.0.0', rulesCount: 11, sarifSupported: true, onyx, deployment: ONYX_DEPLOYMENT, timestamp: new Date().toISOString() }, null, 2), { headers: cors });
    }

    if (url.pathname === '/api/scan') {
      const network = url.searchParams.get('network') || 'onyx';
      const targetPath = url.searchParams.get('path') || 'gno.land/r/sys/users';
      const format = url.searchParams.get('format') || 'json';
      try {
        const report = await scanRealmLive(network, targetPath);
        if (format === 'sarif' && !(report as any).error) {
          return new Response(JSON.stringify(toSarif(report), null, 2), {
            headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/sarif+json; charset=utf-8' },
          });
        }
        return new Response(JSON.stringify(report, null, 2), { headers: cors });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), { status: 400, headers: cors });
      }
    }

    if (url.pathname === '/api/audit-source' && request.method === 'POST') {
      const body: any = await request.json().catch(() => ({}));
      const rep = await auditRawSource(body?.targetPath || 'gno.land/r/custom/draft', body?.source || '');
      return new Response(JSON.stringify(rep, null, 2), { headers: cors });
    }

    if (url.pathname === '/api/leaderboard') {
      try {
        const lb = await buildEcosystemLeaderboard();
        return new Response(JSON.stringify(lb, null, 2), { headers: cors });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: cors });
      }
    }

    if (url.pathname === '/api/qrender') {
      const sub = (url.searchParams.get('sub') || '').replace(/^\/+/, '');
      try {
        const md = await abciQuery(ONYX_RPC, 'vm/qrender', `${ONYX_DEPLOYMENT.realmPath}:${sub}`);
        return new Response(JSON.stringify({ realm: ONYX_DEPLOYMENT.realmPath, sub, markdown: md, fetchedAt: new Date().toISOString() }, null, 2), { headers: cors });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: cors });
      }
    }

    if (url.pathname === '/badge.svg') {
      const targetPath = url.searchParams.get('path') || ONYX_DEPLOYMENT.realmPath;
      const network = url.searchParams.get('network') || 'onyx';
      try {
        const rep: any = await scanRealmLive(network, targetPath);
        const svg = rep.error
          ? renderBadgeSvg(targetPath, 0, 'ERR')
          : renderBadgeSvg(rep.targetPath, rep.score, rep.grade);
        return new Response(svg, {
          headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=180', 'Access-Control-Allow-Origin': '*' },
        });
      } catch {
        return new Response(renderBadgeSvg(targetPath, 0, 'ERR'), {
          headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
        });
      }
    }

    if (url.pathname === '/.well-known/mcp/server-card.json') {
      return new Response(
        JSON.stringify({ name: 'VeriRealm Gno Security MCP Server', version: '2.0.0', protocolVersion: MCP_PROTOCOL_VERSION, endpoint: `${url.origin}/mcp`, transport: 'http-jsonrpc', tools: MCP_TOOLS }, null, 2),
        { headers: cors }
      );
    }

    if (url.pathname === '/mcp') {
      if (request.method === 'GET') {
        return new Response(JSON.stringify({ server: 'verirealm-gno-mcp', version: '2.0.0', protocolVersion: MCP_PROTOCOL_VERSION, tools: MCP_TOOLS }, null, 2), { headers: cors });
      }
      if (request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body) return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON' } }), { status: 400, headers: cors });
        return new Response(JSON.stringify(await handleMcp(body), null, 2), { headers: cors });
      }
    }

    const onyx = await rpcStatus(ONYX_RPC);
    return new Response(renderHtml(onyx, url.origin), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  },
};
