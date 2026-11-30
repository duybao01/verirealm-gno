---
name: verirealm-gnomcp-auditor
description: >-
  Audit any Gno.land realm on onyx-1 or mainnet via gnomcp against VeriRealm's
  8 v1.0.0-rc.0 capability-security rules (GNO-01..GNO-08) and anchor the
  deterministic scorecard on-chain in VeriRealm.
---

# VeriRealm + `gnomcp` Security Attestation Workflow

Use this skill with **`gnomcp`** (`https://mcp.gno.dev/`) in Claude Code, Cursor, or Gemini CLI to turn any AI coding agent into a verifiable on-chain Gno security auditor:

## 1. Fetch Live Realm Source via `gnomcp`
- Call `gnomcp`'s read tool on `targetPath` (e.g. `gno.land/r/sys/users` or any newly deployed `onyx-1` hackathon realm) to retrieve every non-test `.gno` file.

## 2. Evaluate Canonical `v1.0.0-rc.0` Rules (`GNO-01` – `GNO-08`)
1. **`GNO-01` (CRITICAL -30):** Any package-level `var` or struct holding `banker.Banker` (irrevocable spending grant).
2. **`GNO-02` (CRITICAL -30):** Passing `cur realm` into untrusted external realm calls.
3. **`GNO-03` (HIGH -18):** Using `unsafe.OriginCaller()` / `unsafe.PreviousRealm()` for auth without `runtime.AssertOriginCall()`.
4. **`GNO-04` (HIGH -18):** Reading `unsafe.OriginSend()` without BOTH `runtime.AssertOriginCall()` AND `cur.Previous().IsUserCall()`.
5. **`GNO-05` (MEDIUM -8):** Importing legacy `"std"` instead of `chain` / `chain/runtime` / `chain/banker`.
6. **`GNO-06` (MEDIUM -8):** Unbounded slice state mutation in crossing functions without `p/nt/avl/v0`.
7. **`GNO-07` (LOW -3):** Missing `chain.Emit(...)` on state-mutating crossing entrypoints.
8. **`GNO-08` (INFO 0):** Missing `Render(path string) string` `gnoweb` UI.

## 3. Anchor Attestation On-Chain (`onyx-1` Testnet Only)
Run a dry-run simulation via `gnomcp` (or `gnokey maketx call`) targeting our deployed VeriRealm contract:

```bash
gnokey maketx call \
  -pkgpath "gno.land/r/<DEPLOYER_ADDR>/verirealm" \
  -func "SubmitAudit" \
  -args "<targetPath>" \
  -args "<sha256_source_hash>" \
  -args "<critical>" \
  -args "<high>" \
  -args "<medium>" \
  -args "<low>" \
  -args "<GNO-XX,...>" \
  -args "<concise_remediation_summary>" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
  <your_key_name>
```
