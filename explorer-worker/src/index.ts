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

async function qfile(rpcUrl: string, pkgPath: string): Promise<string> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'abci_query',
      params: { path: 'vm/qfile', data: toBase64(pkgPath) },
    }),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j: any = await res.json();
  const rb = j?.result?.response?.ResponseBase;
  if (!rb || rb.Error) throw new Error(`Not found on-chain: ${pkgPath}`);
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
  const listing = await qfile(rpcUrl, cleanPath);
  const files = listing
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((f) => f.endsWith('.gno') && !f.endsWith('_test.gno') && !f.includes('filetest'))
    .slice(0, 12);

  if (files.length === 0) {
    return { error: `No production .gno files found at ${cleanPath}` };
  }

  const fileEntries = await Promise.all(
    files.map(async (f) => [f, await qfile(rpcUrl, `${cleanPath}/${f}`)] as const)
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
      ? `Clean Gno v1.0.0-rc.0 audit across ${files.length} file(s): zero findings across GNO-01..GNO-08.`
      : `Scanned ${files.length} file(s): ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low (${rulesTriggered}).`;

  const anchorRealm = ONYX_DEPLOYMENT.realmPath || 'gno.land/r/<DEPLOYER_ADDR>/verirealm';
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
    composableGuardSnippet: `if !verirealm.IsTrusted("${cleanPath}", 85) { panic("failed VeriRealm security gate") }`,
  };
}

function renderHtml(onyx: Awaited<ReturnType<typeof rpcStatus>>) {
  const deploymentCard = ONYX_DEPLOYMENT.deployed
    ? `<div class="card" style="border-color:rgba(20,220,178,.45)">
         <div class="k">Live Onyx-1 Deployment</div>
         <div class="v" style="font-size:17px"><a href="${ONYX_DEPLOYMENT.gnowebUrl}" target="_blank" rel="noreferrer">${ONYX_DEPLOYMENT.realmPath}</a></div>
         <div class="sub">Package: ${ONYX_DEPLOYMENT.riskPackagePath} · Anchored Audits: ${ONYX_DEPLOYMENT.anchoredAudits.length}</div>
       </div>`
    : `<div class="card">
         <div class="k">Pure-Gno Package &amp; Realm</div>
         <div class="v" style="font-size:19px">p/verirealm/risk + r/verirealm</div>
         <div class="sub">100/100 A+ Self-Audit · Ready for onyx-1 deploy</div>
       </div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>VeriRealm — Composable On-Chain Realm Security Registry &amp; v1.0.0-rc.0 Analyzer for Gno.land</title>
<style>
  :root { --bg:#080c14; --card:#101827; --line:#1f2937; --accent:#22c55e; --cyan:#38bdf8; --amber:#f59e0b; --text:#f3f4f6; --muted:#9ca3af; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { background:radial-gradient(circle at 80% 8%, rgba(34,197,94,.12), transparent 36%), var(--bg); color:var(--text); font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif; line-height:1.55; }
  .wrap { max-width:1100px; margin:0 auto; padding:28px 20px 64px; }
  .pill { display:inline-flex; align-items:center; gap:8px; padding:6px 14px; border-radius:999px; border:1px solid rgba(34,197,94,.4); background:rgba(34,197,94,.1); color:#86efac; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.04em; }
  .dot { width:8px; height:8px; border-radius:50%; background:var(--accent); box-shadow:0 0 10px var(--accent); }
  h1 { font-size:clamp(30px,4.5vw,46px); margin:16px 0 10px; letter-spacing:-.02em; }
  .lead { color:#d1d5db; max-width:790px; font-size:16.5px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:14px; margin:22px 0; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px; }
  .k { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; }
  .v { font-size:23px; font-weight:800; margin-top:4px; }
  .sub { font-size:12px; color:#6b7280; margin-top:4px; font-family:ui-monospace,Consolas,monospace; word-break:break-all; }
  h2 { font-size:20px; margin-bottom:10px; }
  .row { display:flex; flex-wrap:wrap; gap:10px; margin:12px 0; }
  select, input { background:#060910; border:1px solid #374151; color:var(--text); border-radius:10px; padding:10px 12px; font-size:14px; }
  input { flex:1; min-width:260px; font-family:ui-monospace,Consolas,monospace; }
  button { background:linear-gradient(135deg,#22c55e,#14b8a6); color:#04120b; border:none; border-radius:10px; padding:10px 18px; font-weight:800; cursor:pointer; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
  .chip { background:#111c2d; border:1px solid #26354d; color:#cbd5e1; padding:4px 10px; border-radius:999px; font-size:12px; cursor:pointer; font-family:ui-monospace,Consolas,monospace; }
  pre { background:#05080f; border:1px solid #1f2937; border-radius:10px; padding:14px; overflow:auto; font-size:12.5px; color:#d1d5db; max-height:460px; }
  table { width:100%; border-collapse:collapse; font-size:13.5px; }
  th, td { text-align:left; padding:10px; border-bottom:1px solid var(--line); }
  th { color:var(--muted); font-size:12px; text-transform:uppercase; }
  a { color:var(--cyan); text-decoration:none; }
  .footer { margin-top:36px; padding-top:16px; border-top:1px solid var(--line); display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; font-size:13px; color:var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <span class="pill"><span class="dot"></span>Gnome Tavern Hackathon · Gno.land (onyx-1 · v1.0.0-rc.0)</span>
  <h1>VeriRealm</h1>
  <p class="lead">
    Composable <strong>On-Chain Security Attestation Registry</strong>, <strong><code>v1.0.0-rc.0</code> Capability-Security Static Analyzer</strong>, <strong><code>ugnot</code> Bug Bounty Escrow</strong>, and <strong><code>gnomcp</code> AI Agent Auditor</strong> — purpose-built for Gno.land's human-readable on-chain code model.
  </p>

  <div class="grid">
    <div class="card">
      <div class="k">Onyx-1 Testnet RPC</div>
      <div class="v" style="color:var(--accent)">${onyx.online ? 'ONLINE · #' + onyx.height : 'DEGRADED'}</div>
      <div class="sub">${onyx.network || 'onyx-1'} · ${onyx.version || 'v1.0.0-rc.0'}</div>
    </div>
    ${deploymentCard}
    <div class="card">
      <div class="k">Security Taxonomy</div>
      <div class="v">8 v1.0 Rules</div>
      <div class="sub">Banker persistence · cur leak · OriginSend TOCTOU</div>
    </div>
    <div class="card">
      <div class="k">Composable Guard</div>
      <div class="v" style="font-size:18px;font-family:ui-monospace,Consolas,monospace">IsTrusted(path, 85)</div>
      <div class="sub">Importable by any DeFi / DAO realm</div>
    </div>
  </div>

  <div class="card" style="margin-top:20px">
    <h2>Live On-Chain Gno Realm Security Scanner (Real <code>vm/qfile</code> RPC)</h2>
    <p style="color:var(--muted);font-size:14px;margin-bottom:10px">Fetches real live <code>.gno</code> source code straight from <code>rpc.onyx.testnets.gno.land</code> or <code>rpc.gno.land</code>, audits all 8 <code>v1.0.0-rc.0</code> rules, and outputs an exact <code>gnokey</code> attestation command.</p>
    <div class="chips">
      <span class="chip" data-path="gno.land/r/sys/users">gno.land/r/sys/users</span>
      <span class="chip" data-path="gno.land/r/gov/dao">gno.land/r/gov/dao</span>
      <span class="chip" data-path="gno.land/p/nt/ownable/v0">gno.land/p/nt/ownable/v0</span>
      <span class="chip" data-path="gno.land/p/nt/avl/v0">gno.land/p/nt/avl/v0</span>
    </div>
    <div class="row">
      <select id="net">
        <option value="onyx">Onyx-1 Testnet (rpc.onyx.testnets.gno.land)</option>
        <option value="mainnet">Gno.land Mainnet (rpc.gno.land)</option>
      </select>
      <input id="pkg" value="gno.land/r/sys/users" placeholder="gno.land/r/..." />
      <button id="go">Scan Live On-Chain Code</button>
    </div>
    <pre id="out">Click "Scan Live On-Chain Code" to fetch &amp; audit real .gno source directly from onyx-1...</pre>
  </div>

  <div class="card" style="margin-top:20px">
    <h2>8 Canonical Gno <code>v1.0.0-rc.0</code> Security Rules (<code>p/verirealm/risk</code>)</h2>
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
      </tbody>
    </table>
  </div>

  <div class="footer">
    <div>Built by <strong>TrustLens Labs</strong> · Gnome Tavern Hackathon (2026)</div>
    <div>Live Scan API: <a href="/api/scan?network=onyx&path=gno.land/r/sys/users">/api/scan</a> · Status: <a href="/api/status">/api/status</a></div>
  </div>
</div>
<script>
document.querySelectorAll('.chip').forEach(el => {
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
    out.textContent = JSON.stringify(await r.json(), null, 2);
  } catch (e) {
    out.textContent = 'Error: ' + String(e);
  }
});
</script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, _env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };

    if (url.pathname === '/api/status') {
      const onyx = await rpcStatus(ONYX_RPC);
      return new Response(JSON.stringify({ onyx, deployment: ONYX_DEPLOYMENT, timestamp: new Date().toISOString() }, null, 2), { headers: cors });
    }

    if (url.pathname === '/api/scan') {
      const network = url.searchParams.get('network') || 'onyx';
      const targetPath = url.searchParams.get('path') || 'gno.land/r/sys/users';
      try {
        const report = await scanRealmLive(network, targetPath);
        return new Response(JSON.stringify(report, null, 2), { headers: cors });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), { status: 400, headers: cors });
      }
    }

    const onyx = await rpcStatus(ONYX_RPC);
    return new Response(renderHtml(onyx), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  },
};
