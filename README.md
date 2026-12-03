# VeriRealm v5.0 — Semantic Gno.land v1.0.0-rc.0 Security Registry, Line-Accurate SARIF 2.1.0 Auditor & `ugnot` Bug Bounty Vault

[![VeriRealm CI](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml/badge.svg)](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml)
[![VeriRealm Self-Audit Grade](https://verirealm.tranduybaocloud2026.workers.dev/badge.svg?path=gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)](https://verirealm.tranduybaocloud2026.workers.dev)
[![Live gnoweb Realm](https://img.shields.io/badge/Live_gnoweb-onyx--1_(14_Audited_Realms)-10b981)](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)
[![Demo Video](https://img.shields.io/badge/Demo_Video-1080p_(2:16)-FF0000?logo=youtube)](https://youtu.be/bzX6qoRPOWM)

> **Gnome Tavern Hackathon Submission · Gno.land (`onyx-1`)**
>
> **Live `gnoweb` Realm (`onyx-1` · 14 Audited Realms · 17 On-Chain Attestations · 2 Auditors · 7.5 GNOT Escrowed · 0.5 GNOT Paid):** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm
> **Live Semantic Security Workbench & Explorer:** https://verirealm.tranduybaocloud2026.workers.dev
> **Remote MCP Server (`4` tools):** `https://verirealm.tranduybaocloud2026.workers.dev/mcp`
> **Line-Accurate SARIF 2.1.0 CI Endpoint:** `https://verirealm.tranduybaocloud2026.workers.dev/api/scan?path=gno.land/r/gnoland/blog&format=sarif`
> **Demo Video:** https://youtu.be/bzX6qoRPOWM

![VeriRealm v5.0 — Semantic Gno.land Security Registry & Live 14-Realm Leaderboard](docs/verirealm-explorer.png)

---

## Live `onyx-1` On-Chain State Proof & Zero-False-Positive Benchmarks

Every metric below is **live on `onyx-1` blockchain state** and independently verifiable right now on [`gnoweb`](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm):

- **14 Live Audited Realms & Packages Anchored On-Chain (17 Attestations)** audited by our **v5.0 Import-Aware, Function-Scoped Semantic Engine** (0% false positives on core Gno standard libraries!):
  - **Real Live Vulnerability Catch — `gno.land/r/gnoland/blog` (`79/100 B`):** Pinpoints genuine **`HIGH` `GNO-03`** at **`admin.gno:66`** (`caller := unsafe.OriginCaller()` inside a crossing function without `runtime.AssertOriginCall()`) + `LOW` `GNO-07` (missing `chain.Emit`), anchored on-chain in TX `CA8186FD...0B5B`.
  - **Nuanced Capability Hardening — `gno.land/r/gnoland/wugnot` (`97/100 A+`):** Properly whitelists canonical `p/nt/grc20/v0` and safe `cross(cur)` crossing (`0` false positives!) while flagging `LOW` `GNO-04` at **`wugnot.gno:37`** (`Deposit` enforces `runtime.AssertOriginCall()` before `unsafe.OriginSend()`, recommending `cur.Previous().IsUserCall()` hardening against ephemeral `maketx run` realms) — TX `2768D984...EE7F`.
  - **12 Clean `100/100 (A+)` Core & Standard Realms:** `r/gov/dao` (recognizes crossing `Render(cur realm, p string)`), `r/sys/params` (distinguishes local function slices from persistent package-level slices), `r/sys/users`, `r/sys/validators/v2`, `r/sys/names`, `r/nt/grc20reg/v0`, `p/nt/ownable/v0`, `p/nt/avl/v0`, `p/nt/ufmt/v0`, `p/nt/seqid/v0`, plus VeriRealm's own `r/.../verirealm` and `p/.../verirealm/risk`!
- **2-Batch ABCI JSON-RPC Leaderboard (`/api/leaderboard`):** Audits all **14 live `onyx-1` realms** in exactly **2 HTTP JSON-RPC batch calls** (`<400ms` edge response).
- **Native Gno VM Tests in CI (`gno test -v`):** GitHub Actions compiles the official `gnolang/gno` `v1.8.1` CLI and runs real `gno test -v` directly on `gno/p/verirealm/risk` and `gno/r/verirealm` alongside Node 24 semantic & live `onyx-1` RPC tests.
- **2 Independent Auditors, 3 Peer Endorsements & Live Bounty Payout:** `8.000000 GNOT` funded across 3 bounty pools (`7.500000 GNOT` active escrow + **`0.500000 GNOT` paid out live** via `ReleaseBounty` TX `554E6807...75A` using ephemeral function-scoped `banker.BankerTypeRealmSend`).
- **Day-1 Ecosystem Developer Toolchain:** Zero-dep CLI (`node bin/verirealm-cli.mjs scan <realmPath> --sarif --min-score 80`), drop-in GitHub Code Scanning workflow ([`examples/verirealm-sarif-ci.yml`](examples/verirealm-sarif-ci.yml)) with exact `startLine` + `snippet` SARIF 2.1.0 annotations, dynamic SVG README badges (`/badge.svg?path=...`), browser **Adena Wallet** anchoring, and **Remote `gnomcp` MCP Server (`/mcp`)**.

---

## Architecture

```mermaid
flowchart LR
    A[Live Gno.land Realms<br/>rpc.onyx.testnets.gno.land] -->|Batched ABCI vm/qfile| B[VeriRealm v5.0 Semantic Analyzer<br/>11 Rules · Exact file:line · 0% FP]
    B -->|SARIF 2.1.0| CI[GitHub Code Scanning PR Inline Alerts]
    B -->|SubmitAudit via Adena/gnokey/MCP| C[gno.land/r/.../verirealm<br/>AVL Registry + Peer Consensus + ugnot Escrow]
    P[gno.land/p/.../verirealm/risk<br/>Pure-Gno Scoring & Rules Package] -->|import| C
    C -->|Render path| D[gnoweb Interactive UI<br/>14 Realms · 7.5 GNOT Escrow]
    C -->|IsTrusted path, 85| E[External DeFi & DAO Realms<br/>Composable Security Gate]
```

---

## Quickstart & Verification

```bash
npm install
npm test
# Audit any live onyx-1 realm with exact file:line findings or SARIF 2.1.0
node bin/verirealm-cli.mjs scan gno.land/r/gnoland/blog
node bin/verirealm-cli.mjs scan gno.land/r/gnoland/wugnot --min-score 95 --sarif
```

Native Gno VM tests (also run automatically on every push in `.github/workflows/ci.yml`):
```bash
gno test -v ./gno/p/verirealm/risk ./gno/r/verirealm
```

---

## Verified `onyx-1` Deployment & Transaction Ledger

- **Live `gnoweb` Realm URL:** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm
- **Live Explorer & Semantic Workbench:** https://verirealm.tranduybaocloud2026.workers.dev
- **Deployer Address:** `g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m` · **Network:** `onyx-1` (`v1.0.0-rc.0`)

| Artifact / On-Chain Action | Result (v5.0 Semantic) | Verified `onyx-1` TX Hash |
|---|---|---|
| **Pure-Gno Package (`p/.../verirealm/risk`)** | Deployed live on `onyx-1` | `AE9C955D720B13F358B8150BB70FF5AD3D04DA1B35969F708255503DFB50FD55` |
| **Stateful Realm (`r/.../verirealm`)** | Deployed live on `onyx-1` | `20128D468A4D9A9F9CED6150C1A803B84FC7F52BDD6BEF9055F67DF754CC2B03` |
| **`gno.land/r/gnoland/blog` (Real Live Catch)** | **79/100 (`B`) · `GNO-03` (`admin.gno:66`), `GNO-07`** | `CA8186FD4557D10DF8CBC52F67460B3CD5A59994FD76FD2E96F3E996121A0B5B` |
| **`gno.land/r/gnoland/wugnot`** | **97/100 (`A+`) · `GNO-04` LOW (`wugnot.gno:37`)** | `2768D9845EEFDD9EB62276F86F078516D4F46296F6556DB6834AB3BB3D30EE7F` |
| **`gno.land/r/gov/dao`** | **100/100 (`A+`) · `NONE`** | `550376D94BAED2ED8480F865E4D6899B90478515248902BF83469913014D2E63` |
| **`gno.land/r/sys/params`** | **100/100 (`A+`) · `NONE`** | `5C9E222BF96264DFE5356927A9EC417B059C78AF6BAC14BF6ED8247E6FD8D272` |
| **`gno.land/r/nt/grc20reg/v0`** | **100/100 (`A+`) · `NONE`** | `57A4643CCD28A3207CC82577806887D2D0590BEDBBCB1D0783802BA34C05890E` |
| **`r/.../verirealm` + 9 Other Core Realms/Packages** | **100/100 (`A+`) · `NONE`** | See [`deployments/onyx-proof.json`](deployments/onyx-proof.json) |
| **3 Funded Bug Bounty Pools** | **`8.000000 GNOT` total (`7.5` active escrow)** | `1F1ED9E4...1B5`, `FC337B0E...C5C`, `83EE8050...B3A` |
| **3 Peer Endorsements + Live Payout** | **`+3` Consensus · `0.500000 GNOT` paid** | `E461BA9C...048`, `554E6807E3A85A7D5B1D510B0C53A63E9CA409CA58A0C63292840F883F70A75A` |
