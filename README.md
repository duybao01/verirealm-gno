# VeriRealm v4.0 — Composable On-Chain Security Attestation Registry, `GNO-01..GNO-11` SARIF 2.1.0 Analyzer & `ugnot` Bug Bounty Vault for Gno.land

[![VeriRealm CI](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml/badge.svg)](https://github.com/duybao01/verirealm-gno/actions/workflows/ci.yml)
[![VeriRealm Self-Audit Grade](https://verirealm.tranduybaocloud2026.workers.dev/badge.svg?path=gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)](https://verirealm.tranduybaocloud2026.workers.dev)
[![Live gnoweb Realm](https://img.shields.io/badge/Live_gnoweb-onyx--1_(12_Audited_Realms)-10b981)](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm)
[![Demo Video](https://img.shields.io/badge/Demo_Video-1080p_(2:16)-FF0000?logo=youtube)](https://youtu.be/bzX6qoRPOWM)

> **Gnome Tavern Hackathon Submission · Gno.land (`onyx-1`)**
>
> **Live `gnoweb` Realm (`onyx-1` · 12 Audited Realms · 2 Auditors · 7.5 GNOT Escrowed · 0.5 GNOT Paid):** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm
> **Live On-Chain Realm Security Explorer & Playground:** https://verirealm.tranduybaocloud2026.workers.dev
> **Remote MCP Server (`4` tools):** `https://verirealm.tranduybaocloud2026.workers.dev/mcp`
> **SARIF 2.1.0 CI Endpoint:** `https://verirealm.tranduybaocloud2026.workers.dev/api/scan?path=gno.land/r/gov/dao&format=sarif`
> **2-Minute 16-Second Demo Video:** https://youtu.be/bzX6qoRPOWM

![VeriRealm v4.0 — Live Onyx-1 Security Explorer, 12-Realm Leaderboard & Code Playground](docs/verirealm-explorer.png)

---

## Live `onyx-1` On-Chain State Proof (Zero Empty Zeroes!)

Every number below is **live on `onyx-1` blockchain state** and independently verifiable right now on [`gnoweb`](https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm):

- **12 Live Audited Realms & Packages Anchored On-Chain** — including Gno.land's flagship core realms **`gno.land/r/gov/dao` (`C / 70`)**, **`gno.land/r/gnoland/wugnot` (`F / 49` — `GNO-02, GNO-04, GNO-07`)**, **`gno.land/r/sys/validators/v2` (`A+ / 100`)**, **`gno.land/r/sys/users` (`A+ / 100`)**, **`gno.land/r/sys/names` (`A+ / 100`)**, **`gno.land/r/sys/params` (`A / 92`)**, **`gno.land/p/nt/seqid/v0` (`A+ / 100`)**, plus VeriRealm's own `100/100 A+` self-audit!
- **2 Independent On-Chain Auditors** with **3 Peer Consensus `EndorseAudit` TXs** (anti-self-vote verified!).
- **3 Funded `ugnot` Bug Bounty Pools (`8.000000 GNOT` total funded -> `7.500000 GNOT` active escrow + `0.500000 GNOT` live paid out to Auditor #2 via `ReleaseBounty` TX `554E6807...75A`!)**.
- **Developer Toolchain Built for Day-1 Ecosystem Retention:** Zero-dep CLI (`node bin/verirealm-cli.mjs scan <realmPath> --sarif --min-score 80`), drop-in GitHub Code Scanning workflow ([`examples/verirealm-sarif-ci.yml`](examples/verirealm-sarif-ci.yml)), dynamic SVG Trust Badges (`/badge.svg?path=...`), browser **Adena Wallet** integration, interactive `.gno` Code Audit Playground, and **Remote MCP Server (`/mcp`)** + `gnomcp-skill/SKILL.md`.

---

## Why VeriRealm?

Gno.land's greatest superpower is that **100% human-readable Gno source code lives directly on-chain** — making deterministic security auditing, composable trust gates, and AI-agent verification (`gnomcp`) uniquely native to Gno.

At the same time, Gno's `v1.0.0-rc.0` (`onyx-1`) capability security model introduced subtle, high-severity pitfalls that off-chain EVM tools do not understand:
- **`GNO-01` (Critical):** Persisting a `banker.Banker` in package-level state grants **irrevocable, non-expiring spending authority** across future transactions.
- **`GNO-02` (Critical):** Forwarding `cur realm` into untrusted external realms delegates caller and banker minting authority permanently.
- **`GNO-03` & `GNO-04` (High):** Misusing `chain/runtime/unsafe` (`OriginCaller()`, `PreviousRealm()`, or `OriginSend()` without pairing **BOTH** `runtime.AssertOriginCall()` **AND** `cur.Previous().IsUserCall()`) opens TOCTOU payment phishing via ephemeral `maketx run` realms.

**VeriRealm** turns Gno's transparent on-chain source code into a **composable on-chain security layer**:
1. **Reusable Pure-Gno Package (`gno/p/verirealm/risk`):** Deterministic `0..100` security scoring, `A+..F` grade classification, `GNO-01..GNO-08` rule taxonomy, `ugnot` formatter, and `gnoweb` badge renderer — importable by any other Gno project.
2. **Stateful On-Chain Gno Realm (`gno/r/verirealm`):**
   - **Permissionless Audit Registry (`SubmitAudit`):** Anchor deterministic scorecards & SHA-256 source hashes via `gnokey`, Adena, or **`gnomcp`** AI agents.
   - **Peer Consensus (`EndorseAudit` / `DisputeAudit`):** Anti-self-vote, single-vote-per-auditor ledger powering an on-chain **Proof-of-Security Contributor Leaderboard**.
   - **Native `ugnot` Bug Bounty Escrow (`FundBounty` / `ReleaseBounty`):** Enforces `runtime.AssertOriginCall()` + `cur.Previous().IsUserCall()`, strictly follows Checks-Effects-Interactions, and mints an ephemeral `banker.NewBanker(banker.BankerTypeRealmSend, cur)` strictly inside function scope (100/100 A+ self-audit!).
   - **Composable Cross-Realm Gate (`IsTrusted(targetPath, minScore)`):** Any DeFi, Treasury, or DAO realm can call `verirealm.IsTrusted(...)` on-chain before interacting with external realms.
   - **Multi-Route `gnoweb` UI (`Render(path string)`):** Interactive tabs for Overview (`:`), Realm Scorecards (`:realm/<path>`), Active Bounties (`:bounties`), Auditor Leaderboard (`:auditors`), Security Rules (`:rules`), and `gnomcp` Guide (`:guide`).
3. **Live Edge Explorer & Static Analyzer (`explorer-worker/`):** Queries real `.gno` source code directly from `rpc.onyx.testnets.gno.land` & `rpc.gno.land` via ABCI `vm/qfile`, evaluates `GNO-01..GNO-08` in `<500ms`, and outputs copy-paste `gnokey` / `gnomcp` commands.
4. **`gnomcp` AI Agent Security Skill (`gnomcp-skill/SKILL.md`):** Drop-in skill enabling Claude Code, Cursor, or Gemini CLI with `gnomcp` to audit live realms and anchor attestations on `onyx-1`.

---

## Architecture

```mermaid
flowchart LR
    A[Any On-Chain Realm<br/>rpc.onyx.testnets.gno.land] -->|ABCI vm/qfile| B[VeriRealm Scanner / gnomcp Agent<br/>GNO-01..GNO-08 v1.0.0-rc.0 Rules]
    B -->|SubmitAudit| C[gno.land/r/.../verirealm<br/>AVL Registry + Peer Consensus + ugnot Escrow]
    P[gno.land/p/.../verirealm/risk<br/>Pure-Gno Scoring & Rules Package] -->|import| C
    C -->|Render path| D[gnoweb Interactive UI<br/>: / :realm/... / :bounties / :auditors]
    C -->|IsTrusted path, 85| E[External DeFi & DAO Realms<br/>Composable Security Gate]
```

---

## Quickstart, Testing & Live `onyx-1` Deployment

### 1. Run Verification Suite (Includes Live `onyx-1` RPC Scan + 100/100 Self-Audit)
```bash
npm install
npm test
npm run scan:live
```
Gno developers with local `gno` CLI can also run `gno test ./gno/p/verirealm/risk ./gno/r/verirealm`.

### 2. Deploy Live to Gno.land `onyx-1` Testnet (Pure Node 24 via `@gnolang/gno-js-client`)
```bash
# 1. Generate a fresh testnet-only g1... wallet (gitignored .env; private key never printed)
npm run wallet:new

# 2. Drip free onyx-1 GNOT (>= 5 GNOT) at https://faucet.gno.land/ to PUBLIC_GNO_ADDRESS

# 3. Deploy p/<addr>/verirealm/risk + r/<addr>/verirealm + anchor 3 real audits + fund 1 GNOT bounty
npm run deploy:onyx

# 4. Sync live deployment proof into the Cloudflare Workers Explorer & redeploy
node scripts/sync-explorer-proof.mjs
cd explorer-worker && npx wrangler deploy
```

---

## Live Deployed Contracts & Verified `onyx-1` Transactions

- **Live `gnoweb` Realm URL (Required Deployment Link):** https://onyx.testnets.gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm
- **Live On-Chain Scanner & Explorer:** https://verirealm.tranduybaocloud2026.workers.dev
- **Network:** `onyx-1` (`v1.0.0-rc.0`, RPC `https://rpc.onyx.testnets.gno.land`)
- **Deployer Address:** `g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m`

| Artifact / On-Chain Action | Gno Path / Result | Verified `onyx-1` TX Hash |
|---|---|---|
| **Reusable Pure-Gno Package** | `gno.land/p/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm/risk` | `AE9C955D720B13F358B8150BB70FF5AD3D04DA1B35969F708255503DFB50FD55` |
| **Stateful VeriRealm Realm** | `gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm` | `20128D468A4D9A9F9CED6150C1A803B84FC7F52BDD6BEF9055F67DF754CC2B03` |
| **Audit #1 (`VeriRealm` Self-Audit)** | **100/100 (`Grade A+`)** · `NONE` | `3BADADD17D39A50915ED49CDAE5A6DD60A0085BE150300A864082369238E4007` |
| **Audit #2 (`gno.land/r/sys/users`)** | **100/100 (`Grade A+`)** · `NONE` | `8D2272FDC2EDEE92546B3CE74C7C01F9FC51F9AA1853C68CB809BA15785816FE` |
| **Audit #3 (`gno.land/r/gov/dao`)** | **70/100 (`Grade C`)** · `GNO-02, GNO-08` | `ADB9E642C443A353818A0661764CE162388A2710A9DB8E91C392E2546104F8BE` |
| **Audit #4 (`gno.land/p/.../verirealm/risk`)** | **100/100 (`Grade A+`)** · `NONE` | `DFDE4A01042C2963356A9E52643FBA41FCF5365BB86072252556DACEE65E25CA` |
| **Audit #5 (`gno.land/r/sys/validators/v2`)** | **100/100 (`Grade A+`)** · `NONE` | `6FBC1F7AADE3FF301F5756E1888A1B24675FAE35EDE23F9728765DA15395C545` |
| **Audit #6 (`gno.land/r/sys/params`)** | **92/100 (`Grade A`)** · `GNO-06` | `DDD367742FC514FAD8AF5E7218665B84522882B622EC5F601AF6D0ABBBBF15A1` |
| **Audit #7 (`gno.land/p/nt/ownable/v0`)** | **100/100 (`Grade A+`)** · `NONE` | `EF31783715ED5DAA861A193268F57AACC6A8954099862F5FA5863F4ADE557A84` |
| **Audit #8 (`gno.land/p/nt/avl/v0`)** | **100/100 (`Grade A+`)** · `NONE` | `3007E3588271B21B0D0EA15B9BF141ADF757980C8FB49B0F9CCB619E0BD78DAE` |
| **Audit #9 (`gno.land/p/nt/ufmt/v0`)** | **100/100 (`Grade A+`)** · `NONE` | `2670FC9B99792DDC88AD87A7ACB7B07D4AC94E6E40C9BBF6ABCC373DDA6E8695` |
| **Bounty Escrow #1 (`r/.../verirealm`)** | **`1 GNOT` locked** | `1F1ED9E4F1728E2C0D3003771FBA928F6F9B101F4BFD38FD7C9602C76967D1B5` |
| **Bounty Escrow #2 (`gno.land/r/sys/users`)** | **`2 GNOT` locked** | `FC337B0E720F78EB411C87C4ED1506A062653B39C0E350A0D4236E527D563C5C` |
| **Bounty Escrow #3 (`gno.land/r/gov/dao`)** | **`5 GNOT` funded (`4.5 GNOT` remaining)** | `83EE8050C837F8F7F1BCFFBE183485B65BBE9C48396E284565318FCD46F2CB3A` |
| **Peer Endorsement #1–#3 (Auditor #2)** | **`+3` consensus (`g12c5y...m34v`)** | `E461BA9CD5E8CDBBCC641D23381F678460C116750533671BFE30B620981D6048` |
| **Live Bounty Payout (`ReleaseBounty`)** | **`0.500000 GNOT` paid via ephemeral `RealmSend`** | `554E6807E3A85A7D5B1D510B0C53A63E9CA409CA58A0C63292840F883F70A75A` |

---

## v2.0 Upgrades (Ecosystem Longevity, Remote `gnomcp` MCP & Adena Wallet)

1. **Expanded 11-Rule `v1.0.0-rc.0` Taxonomy (`GNO-01` – `GNO-11`):** Adds detection for hardcoded single-key `g1...` admins without `ownable`/`dao` rotation (`GNO-09`), unsafe `panic()` inside `Render()` that bricks gnoweb (`GNO-10`), and unchecked `SendCoins` value bounds (`GNO-11`).
2. **Live 9-Realm `onyx-1` Ecosystem Security Leaderboard (`/api/leaderboard`):** Audits 9 live core realms & packages directly via ABCI `vm/qfile` in real time.
3. **Live On-Chain `vm/qrender` Verification (`/api/qrender`):** Streams the live `Render("")` Markdown output straight from `gno.land/r/g1fn6fz80eltpz8v054y3e468uz4llpgqx9w2x2m/verirealm` with zero static trust.
4. **Embeddable Live SVG Security Badges (`/badge.svg?path=...`):** Any Gno.land builder can drop a live VeriRealm security badge into their GitHub README:
   ```markdown
   ![VeriRealm Score](https://verirealm.tranduybaocloud2026.workers.dev/badge.svg?path=gno.land/r/sys/users)
   ```
5. **Remote `gnomcp`-Compatible MCP Server (`POST /mcp` · 4 Tools):** `scan_gno_realm`, `get_onyx_leaderboard`, `read_verirealm_qrender`, and `generate_gnokey_audit_tx`.
6. **1-Click Adena Wallet (`window.adena`) Integration:** Connect Adena directly in the Explorer to sign & broadcast `SubmitAudit` on `onyx-1` in one click.

