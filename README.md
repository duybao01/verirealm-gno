# VeriRealm — Composable On-Chain Security Attestation Registry, `v1.0.0-rc.0` Analyzer & `ugnot` Bug Bounty Vault for Gno.land

> **Gnome Tavern Hackathon Submission · Gno.land (`onyx-1`)**
>
> Live On-Chain Realm Security Explorer: **https://verirealm.tranduybaocloud2026.workers.dev**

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

## Live Resources
- **Live On-Chain Scanner & Explorer:** https://verirealm.tranduybaocloud2026.workers.dev
- **Gno.land Onyx-1 Testnet Deployment:** *(Populated automatically in `deployments/onyx-proof.json` upon `npm run deploy:onyx`)*
