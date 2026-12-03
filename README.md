# VeriRealm v6.0 APEX — 15-Rule Gno.land Semantic Security Registry, Live Composable `safe_vault` & 1-Click Diff Patcher

[![VeriRealm CI (Native gno test + 15-Rule Semantic)](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml/badge.svg)](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml)
[![VeriRealm Self-Audit Grade](https://verirealm.tranduybaocloud2026.workers.dev/badge.svg?path=gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)](https://verirealm.tranduybaocloud2026.workers.dev)
[![Live gnoweb Registry](https://img.shields.io/badge/Live_gnoweb-onyx--1_%2819_Audited_Realms%29-10b981)](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)
[![Live Composable SafeVault](https://img.shields.io/badge/Composable_Consumer-r%2F...%2Fsafe__vault-38bdf8)](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/safe_vault)
[![Demo Video](https://img.shields.io/badge/Demo_Video-1080p_%282:16%29-FF0000?logo=youtube)](https://youtu.be/bzX6qoRPOWM)

> **Gnome Tavern Hackathon Submission · Gno.land (`onyx-1`)**
>
> **Live `gnoweb` VeriRealm Registry (`onyx-1` · 19 Audited Realms · 22 On-Chain Attestations · 2 Auditors · 7.5 GNOT Escrowed · 0.5 GNOT Paid):** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm
> **Live `gnoweb` Composable Consumer (`safe_vault` importing `verirealm.IsTrusted`):** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/safe_vault
> **Live Semantic Workbench, 19-Realm Leaderboard & 1-Click Diff Patcher:** https://verirealm.tranduybaocloud2026.workers.dev
> **Remote MCP Server (`4` tools):** `https://verirealm.tranduybaocloud2026.workers.dev/mcp`
> **Line-Accurate SARIF 2.1.0 CI Endpoint:** `https://verirealm.tranduybaocloud2026.workers.dev/api/scan?path=gno.land/r/gnoland/blog&format=sarif`

![VeriRealm v6.0 APEX — 15-Rule Gno.land Semantic Registry & Live Composable SafeVault](docs/verirealm-explorer.png)

---

## Live `onyx-1` Proof: Real Cross-Realm Composability & Zero-False-Positive 15-Rule Audits

Every metric below is **live on `onyx-1` blockchain state** and verifiable right now on [`gnoweb`](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm):

- **★ LIVE COMPOSABLE CROSS-REALM CONSUMER (`gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/safe_vault`):**
  - Deployed live on `onyx-1` (TX `D5C8490F410A9F332B17FDB218F16A9884980C9B3E8053AB3D82EEBBE933A8BC`) directly importing `verirealm.IsTrusted(target, 85)`!
  - **ALLOWED `gno.land/r/sys/users`** (`100/100 A+`, block `#1587880`, TX `8060F0F0...DB75`)
  - **ALLOWED `gno.land/r/gnoland/wugnot`** (`97/100 A+`, block `#1587881`, TX `EC508A3C...CF64`)
  - **BLOCKED `gno.land/r/gnoland/blog`** (`79/100 B < 85`, block `#1587882`, TX `ACF2DCB6...48FF`) — **autonomously rejected integration because VeriRealm caught a real `HIGH GNO-03` (`unsafe.OriginCaller()` @ `admin.gno:66`)!**
- **19 Live Audited Realms & Packages Anchored On-Chain (0% False Positives across 15 Rules `GNO-01..GNO-15`):**
  - **Real Live Catch #1 — `gno.land/r/gnoland/blog` (`79/100 B`):** Pinpoints `HIGH GNO-03` at `admin.gno:66` (`unsafe.OriginCaller()` without `AssertOriginCall()`) + `LOW GNO-07` at `admin.gno:26`, with a **1-Click Before/After Gno Remediation Diff Patch**.
  - **Real Live Catch #2 — `gno.land/r/nt/grc20reg/v0` (`92/100 A`):** New rule **`GNO-13`** flags unbounded `avl.Iterate()` inside `Render()` at **`grc20reg.gno:153`** lacking an early-stop pagination cap (`return true`).
  - **Nuanced Hardening — `gno.land/r/gnoland/wugnot` (`97/100 A+`):** Whitelists canonical `p/nt/grc20/v0` & `cross(cur)` (0 FP) while recommending `IsUserCall()` hardening at `wugnot.gno:37` (`LOW GNO-04`).
  - **16 Clean `100/100 (A+)` Core & Standard Realms:** `r/gov/dao`, `r/sys/params`, `r/sys/users`, `r/sys/validators/v2`, `r/sys/names`, `r/gnoland/coins`, `p/nt/grc20/v0`, `p/nt/ownable/v0`, `p/nt/avl/v0`, `p/nt/ufmt/v0`, `p/nt/seqid/v0`, `p/moul/md/v0`, `p/nt/fqname/v0`, plus VeriRealm's own `r/.../verirealm`, `p/.../verirealm/risk`, and `r/.../safe_vault`!
- **Native Gno VM Tests in CI (`gno test -v` across ALL 3 packages):** GitHub Actions builds official `gnolang/gno v1.8.1` and runs `gno test -v` on `./gno.land/p/verirealm/risk`, `./gno.land/r/verirealm`, AND `./gno.land/r/safe_vault`!
- **2 Independent Auditors, 3 Peer Endorsements & Live Bounty Payout:** `8.000000 GNOT` funded across 3 bounty pools (`7.500000 GNOT` active escrow + `0.500000 GNOT` paid out live via `ReleaseBounty` TX `554E6807...75A`).

---

## Quickstart & Verification

```bash
npm install
npm test
# Audit any live onyx-1 realm with exact file:line findings, 1-click diff patches & SARIF 2.1.0
node bin/verirealm-cli.mjs scan gno.land/r/gnoland/blog
node bin/verirealm-cli.mjs scan gno.land/r/gnoland/wugnot --min-score 95 --sarif
# Run native Gno VM tests across all 3 packages (pure package + registry + composable consumer)
gno test -v ./gno/p/verirealm/risk ./gno/r/verirealm ./gno/r/safe_vault
```
