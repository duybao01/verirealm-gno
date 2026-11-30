# VeriRealm — 2-Minute 30-Second Demo Video Script (Gnome Tavern Hackathon)

- **0:00 – 0:25 | Why VeriRealm on Gno.land:**
  - Open `https://verirealm.tranduybaocloud2026.workers.dev` alongside our deployed `gnoweb` realm URL on `onyx-1`.
  - Say: *"Because Gno.land stores human-readable Gno source code directly on-chain, security audits shouldn't be PDFs buried in Discord. VeriRealm is an on-chain, composable security registry, v1.0.0-rc.0 capability analyzer, and native `ugnot` bug-bounty vault on `onyx-1`."*

- **0:25 – 1:05 | Live On-Chain Static Scan (`v1.0.0-rc.0` Rules `GNO-01..GNO-08`):**
  - Click `gno.land/r/sys/users` and `gno.land/r/gov/dao` on the live Explorer.
  - Show real `.gno` files fetched straight from `rpc.onyx.testnets.gno.land` via ABCI `vm/qfile`, deterministic score + grade, SHA-256 source hash, and rules specifically built for Gno `v1.0.0-rc.0` (`banker.Banker` persistence, `cur realm` forwarding, `OriginSend` TOCTOU `AssertOriginCall` + `IsUserCall`).

- **1:05 – 1:55 | Live Deployed `gnoweb` Realm & `ugnot` Escrow (`onyx-1`):**
  - Navigate the deployed `VeriRealm` realm directly in `gnoweb`:
    - Home leaderboard (`:`) showing anchored audits + `1 GNOT` escrowed bounty TVL
    - Realm detail scorecard (`:realm/gno.land/r/sys/users`) showing findings, peer consensus, and copy-paste `verirealm.IsTrusted(..., 85)` composable cross-realm guard
    - Active Bug Bounties (`:bounties`), Auditor Leaderboard (`:auditors`), and Canonical Rules (`:rules`)
  - Show `gno/r/verirealm/verirealm.gno` highlighting `FundBounty` (`runtime.AssertOriginCall()` + `cur.Previous().IsUserCall()`) and `ReleaseBounty` (ephemeral `banker.NewBanker(banker.BankerTypeRealmSend, cur)`).

- **1:55 – 2:30 | `gnomcp` AI Agent Integration & Reusable `p/` Package:**
  - Show `gnomcp-skill/SKILL.md` and `gno/p/verirealm/risk/risk.gno` (zero-dependency reusable package importable by any Gno project).
  - Flash `npm test` (`4/4 PASS` including 100/100 A+ self-audit + live `onyx-1` RPC scan).
  - Close: *"VeriRealm — composable on-chain security for Gno.land."*
