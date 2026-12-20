# TapeMind OS gate and dependency map

**Build status (2026-12-16 to 2026-12-17, container clock).** All 73 roles now exist as local sandbox units (`src/os/roles/`, `docs/ROLE_MATRIX.md`). That changes no gate, dependency or restriction below, does not extend the accepted Gate 2 scope, and enables nothing live. The ecosystem phase is the unnumbered **Later** phase; it is not Gate 6.

Documentation and architecture planning only. It places all 73 catalog roles (`ROLE_CATALOG.md`) on the gated roadmap (`ROADMAP.md`). It places roles; the sandbox build of each role is described in `ROLE_MATRIX.md`. Nothing is production-ready, enabled for live use, taped out or deployed.

Gate order: **Gate 0** policy and evidence → **Gate 1** verifier + compiler → **Gate 2** sandbox / Arena → **Gate 3** Guardian / release gate → **Gate 4** restricted executor → **Gate 5** learning proposals → **Later (unnumbered)** ecosystem, economy and governance. Each gate opens only when the one before it is done, tested on the supported platforms and its limits are written down, and each later gate needs its own human decision.

Constant across every gate: the **Emergency Stop (8)** is an independent human control; **RSI (35)** and the **Evolver (34)** may only propose and can never approve or deploy a change; the Verifier (1) and the Guardian (3) stay separate.

Current state, unchanged: the BNB Smart Chain factory implementation mismatch is **UNRESOLVED**; **both warnings stand** (implementation differs from the pinned TAP list; factory not sealed); the #3151 result covers that circuit, spec and block only; the date/clock discrepancy is **unresolved**.

## Gates and their roles

### Gate 0: Policy and evidence

**Status:** Human work: one narrow policy defined. No catalog role has this as its home gate.

No catalog role has this as its home gate. The policy owner (a person) defines the policy, inputs, units, limits and defaults.

### Gate 1: Verifier + compiler

**Status:** Prototype exists: read-only Verifier + Watcher; one local compiler example (20-NAND `amount <= cap`, LOCAL ONLY — NOT TAPED OUT).

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 1 | Circuit Verifier | IMPLEMENTED PROTOTYPE | Deterministic | — | 2, 3, 5 | read-only |
| 2 | Watcher | IMPLEMENTED PROTOTYPE | Deterministic | 1 | 3, 4 | read-only |
| 4 | NAND Agent | PARTIAL | Deterministic | 1 | 2, 5 | sandbox-only |
| 5 | Architect | PARTIAL | Deterministic | 4, 12 | 2, 5 | sandbox-only, human control |
| 7 | Audit Trail | PARTIAL | Deterministic | 1 | 3, 4, 5 | — |
| 12 | Translator | PLANNED | LLM-assisted | — | 2 | sandbox-only, human control |
| 13 | Language | CONCEPT | LLM-assisted | 12 | 2 | human control |
| 44 | Chain Agent | PARTIAL | Deterministic | 1 | 4 | read-only, human control, disabled until condition |
| 67 | Support | PLANNED | LLM-assisted | 69 | 2, 3, 4 | read-only |
| 69 | Writer | PLANNED | LLM-assisted | 7 | 2, 3, 4, 5 | human control |

**Sequencing inside Gate 1:** Verifier (1) and Watcher (2) first (built); NAND (4) and Architect (5) as local candidates (one policy built); Chain Agent (44) read half only; Translator (12), Language (13), Support (67) and Writer (69) produce drafts for human review only. Audit Trail (7) exists as local reports; its approval record arrives with Gate 3.

### Gate 2: Sandbox / Arena

**Status:** COMPLETE only for the owner-accepted 4-bit `amount <= cap` local Arena scope. The other Gate 2 roles now exist as local sandbox units; the acceptance does not cover them. Every role below also exists as a local sandbox unit (`src/os/roles/`, see `docs/ROLE_MATRIX.md`) with every live action disabled; the status column keeps the source catalog status as history.

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 6 | Arena | PARTIAL | Deterministic | 1, 4, 5 | 5 | sandbox-only |
| 9 | Circuit Doctor | PLANNED | LLM-assisted | 1, 6 | 5 | sandbox-only |
| 10 | Mutation Lab | CONCEPT | Deterministic | 1, 6 | 5 | sandbox-only |
| 11 | DNA Bank | CONCEPT | Deterministic | 7, 1 | 5 | sandbox-only |
| 14 | Brain | PLANNED | LLM-assisted | 15 | 3, 4, 5 | sandbox-only |
| 15 | Main | PLANNED | Deterministic | 1, 4, 6 | 3, 4, 5 | sandbox-only |
| 20 | Soldier | CONCEPT | Deterministic | 15 | 4 | sandbox-only |
| 21 | Wizard | CONCEPT | LLM-assisted | 6, 1 | 5 | sandbox-only |
| 49 | Red Team | PLANNED | Deterministic | 6, 1 | 3, 4, 5 | sandbox-only |
| 53 | Chaos | PARTIAL | Deterministic | 2 | 4 | sandbox-only |
| 72 | Builder | CONCEPT | LLM-assisted | 49 | 3, 4, 5 | sandbox-only, human control |
| 73 | Energy | CONCEPT | Deterministic | 6 | 4 | — |

**Sequencing inside Gate 2:** the Arena (6) is accepted for the 4-bit scope only. Main (15) comes before Brain (14); Soldier (20) runs only under Main. Circuit Doctor (9), Mutation Lab (10), DNA Bank (11), Wizard (21), Red Team (49), Chaos (53), Builder (72) and Energy (73) are sandbox-only. Building any of them does not extend the accepted Gate 2 scope, and their absence does not reopen it.

### Gate 3: Guardian / release gate

**Status:** Local, deterministic, fail-closed sandbox Guardian built (role 3); release, tape-out and promotion stay disabled; not accepted as Gate 3 completion. Every role below also exists as a local sandbox unit (`src/os/roles/`, see `docs/ROLE_MATRIX.md`) with every live action disabled; the status column keeps the source catalog status as history.

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 3 | Guardian / Release Gate | PLANNED | Deterministic | 1, 2, 7, 8 | 4, 5 | human control |
| 8 | God Mode / Emergency Stop | PLANNED | Human-controlled | — | 4, 5, Later | human control |
| 16 | Super | CONCEPT | Deterministic | 15, 14 | 4, 5 | disabled until condition |
| 17 | King | CONCEPT | Deterministic | 3, 8, 16 | 4, 5 | human control, disabled until condition |
| 22 | Collection Data | PLANNED | Deterministic | 7, 2 | 4, 5 | — |
| 23 | Memory | PLANNED | Deterministic | 22 | 5 | — |
| 26 | Scout | CONCEPT | LLM-assisted | 23 | 4 | human control |
| 55 | Backup | PLANNED | Deterministic | 7, 22 | 4 | — |
| 58 | Doctor | PLANNED | Deterministic | 2, 22 | 4 | — |
| 71 | Time | CONCEPT | Deterministic | — | 4, 5 | — |

**Sequencing inside Gate 3:** Collection Data (22), Audit Trail (7, approval record) and Backup (55) before the Guardian (3) enforces; Emergency Stop (8) designed and tested before Gate 4 opens; Super (16) only after Main and Brain run in sandbox; King (17) disabled until the governance design defines it.

### Gate 4: Restricted executor

**Status:** Simulation and shadow only (SIM ledger, simulated caps); no wallet; live actions disabled. A real executor still opens only after Gate 3 and an independent security review. Every role below also exists as a local sandbox unit (`src/os/roles/`, see `docs/ROLE_MATRIX.md`) with every live action disabled; the status column keeps the source catalog status as history.

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 24 | Oracle | CONCEPT | Deterministic | 22, 8 | 5 | disabled until condition |
| 25 | Whale Watcher | CONCEPT | Deterministic | 44, 2 | — | human control |
| 27 | Shadow | CONCEPT | Deterministic | 3, 2, 22 | 5 | read-only |
| 30 | Ghost | CONCEPT | Deterministic | 71, 7 | — | disabled until condition |
| 45 | Executor | PLANNED | Deterministic | 3, 8, 27, 44, 2, 7 | 5 | human control, disabled until condition |
| 46 | Gas Fee | CONCEPT | Deterministic | 44 | — | — |
| 50 | Police | CONCEPT | Deterministic | 3, 8, 2 | 5 | human control |
| 51 | Lawyer | CONCEPT | LLM-assisted | 26 | — | human control |
| 56 | Phoenix | CONCEPT | Deterministic | 58, 55 | — | human control |
| 57 | Healer | CONCEPT | LLM-assisted | 58, 49 | — | human control |

**Sequencing inside Gate 4:** independent security review first; then Shadow (27), then a human-approved canary for the Executor (45). Chain Agent write path (44) only with per-action human authorization. Oracle (24) disabled until its source review. Police (50) needs a human appeal route before it can trigger anything.

### Gate 5: Learning proposals

**Status:** Proposal-only sandbox units built; proposals only, ever. Every role below also exists as a local sandbox unit (`src/os/roles/`, see `docs/ROLE_MATRIX.md`) with every live action disabled; the status column keeps the source catalog status as history.

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 18 | Queen | CONCEPT | LLM-assisted | 14 | Later | human control |
| 33 | Dream | CONCEPT | Deterministic | 6, 39 | — | sandbox-only |
| 34 | Evolver | CONCEPT | LLM-assisted | 6, 1, 3, 22 | — | sandbox-only, human control, disabled until condition |
| 35 | RSI | CONCEPT | LLM-assisted | 34, 6, 1, 3 | — | sandbox-only, human control, disabled until condition |
| 36 | Teacher | CONCEPT | LLM-assisted | 23, 69 | — | human control |
| 37 | Agent School | CONCEPT | Deterministic | 6, 33 | — | sandbox-only |
| 38 | Mirror | CONCEPT | LLM-assisted | 23 | — | human control |
| 39 | Time Travel | CONCEPT | Deterministic | 22, 6 | — | sandbox-only |

**Sequencing inside Gate 5:** opens only after Gates 3 and 4 are complete. Time Travel (39) and Dream (33) before Evolver (34) and RSI (35). Every proposal re-enters at Gate 1.

### Later (unnumbered): Ecosystem, economy and governance

**Status:** Built only in safe local form (simulate, draft, propose or refuse); every value-moving, publishing or governance-executing action disabled. Each role still needs its own threat model and review before it is enabled for anything live. Every role below also exists as a local sandbox unit (`src/os/roles/`, see `docs/ROLE_MATRIX.md`) with every live action disabled; the status column keeps the source catalog status as history.

| # | Role | Status | Mode | Depends on | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|
| 19 | Infinity | CONCEPT | Deterministic | 71, 58, 8 | — | disabled until condition |
| 28 | Spy | CONCEPT | LLM-assisted | 23 | — | disabled until condition |
| 29 | Spy Satellite | CONCEPT | Deterministic | 28, 22 | — | disabled until condition |
| 31 | News | CONCEPT | LLM-assisted | 22 | — | human control |
| 32 | Weather | CONCEPT | Deterministic | 24 | — | disabled until condition |
| 40 | Prophet | CONCEPT | LLM-assisted | 22 | — | human control |
| 41 | Clone | CONCEPT | Deterministic | 3, 8 | — | human control, disabled until condition |
| 42 | Fusion | CONCEPT | Deterministic | 16, 3 | — | disabled until condition |
| 43 | Child Factory | CONCEPT | Deterministic | 3, 8, 41 | — | human control, disabled until condition |
| 47 | Bridge | CONCEPT | Deterministic | 45, 3, 8 | — | human control, disabled until condition |
| 48 | NFT | CONCEPT | Deterministic | 44, 45, 1 | — | human control, disabled until condition |
| 52 | Judge | CONCEPT | LLM-assisted | 23, 16 | — | human control, disabled until condition |
| 54 | Peace | CONCEPT | LLM-assisted | 52 | — | human control |
| 59 | BEM Treasury | CONCEPT | Human-controlled | 3, 8, 51 | — | human control, disabled until condition |
| 60 | Banker | CONCEPT | Human-controlled | 3, 8, 51 | — | human control, disabled until condition |
| 61 | Farmer | CONCEPT | LLM-assisted | 51, 24 | — | human control, disabled until condition |
| 62 | Hunter | CONCEPT | LLM-assisted | 26 | — | human control |
| 63 | Sniper | CONCEPT | Deterministic | 45, 3, 8, 51 | — | human control, disabled until condition |
| 64 | Tank | CONCEPT | Human-controlled | 3, 8 | — | human control, disabled until condition |
| 65 | Game | CONCEPT | LLM-assisted | — | — | sandbox-only, disabled until condition |
| 66 | Social | CONCEPT | LLM-assisted | 69 | — | human control |
| 68 | Artist | CONCEPT | LLM-assisted | — | — | human control |
| 70 | Emotion | CONCEPT | LLM-assisted | 22 | — | human control, disabled until condition |

**Sequencing inside the Later phase:** each role needs its own threat model, legal and security review, and human approval. Roles that could move value stay disabled until then; Sniper (63) autonomous trading stays off unless a separate governance and security case is approved; Tank (64) stays disabled until it is defined.

## Cross-gate roles

These roles have a home gate and duties at later gates.

| # | Role | Home | Also at | Later duty |
|---|---|---|---|---|
| 1 | Circuit Verifier | 1 | 2, 3, 5 | Re-checks Arena candidates; its report is a Guardian input; re-verifies every learning proposal. |
| 2 | Watcher | 1 | 3, 4 | Drift input to the Guardian; runtime monitoring for the Executor. |
| 3 | Guardian / Release Gate | 3 | 4, 5 | Gates every executor action and every learning proposal. |
| 4 | NAND Agent | 1 | 2, 5 | Compiles Arena candidates and learning proposals. |
| 5 | Architect | 1 | 2, 5 | Drafts candidates for the Arena and from learning proposals. |
| 6 | Arena | 2 | 5 | Tests learning proposals before the Verifier and Guardian. |
| 7 | Audit Trail | 1 | 3, 4, 5 | Records approvals (Gate 3), execution outcomes (Gate 4) and proposals (Gate 5). |
| 8 | God Mode / Emergency Stop | 3 | 4, 5, Later | Must work at Gates 4, 5 and 6 independently of every role. |
| 9 | Circuit Doctor | 2 | 5 | Diagnoses failed learning proposals. |
| 10 | Mutation Lab | 2 | 5 | Supplies controlled variants for learning experiments. |
| 11 | DNA Bank | 2 | 5 | Supplies verified patterns to learning proposals. |
| 12 | Translator | 1 | 2 | Drafts specs for Arena experiments. |
| 13 | Language | 1 | 2 | Localizes reports used at Gate 2. |
| 14 | Brain | 2 | 3, 4, 5 | Plans release, execution and learning workflows. |
| 15 | Main | 2 | 3, 4, 5 | Runs release, execution and learning workflows. |
| 16 | Super | 3 | 4, 5 | Detects conflicts at Gates 4 and 5. |
| 17 | King | 3 | 4, 5 | States the authority model at Gates 4 and 5. |
| 18 | Queen | 5 | Later | Strategy proposals for Later-phase roles. |
| 20 | Soldier | 2 | 4 | Bounded tasks in the test environment at Gate 4. |
| 21 | Wizard | 2 | 5 | Proposals that feed learning experiments. |
| 22 | Collection Data | 3 | 4, 5 | Collects execution outcomes and learning data. |
| 23 | Memory | 3 | 5 | Serves past decisions to learning proposals. |
| 24 | Oracle | 4 | 5 | Historical data for learning evaluation. |
| 26 | Scout | 3 | 4 | Context reports before an executor canary. |
| 27 | Shadow | 4 | 5 | Shadow evaluation of learning proposals. |
| 44 | Chain Agent | 1 | 4 | Write/tape-out path at Gate 4, human-authorized only. |
| 45 | Executor | 4 | 5 | Executes nothing proposed at Gate 5 unless it passed every gate. |
| 49 | Red Team | 2 | 3, 4, 5 | Attacks the Guardian, Executor and learning loop in test environments. |
| 50 | Police | 4 | 5 | Monitors learning proposals for policy violations. |
| 53 | Chaos | 2 | 4 | Fault exercises in the Gate 4 test environment. |
| 55 | Backup | 3 | 4 | Backs up execution records. |
| 58 | Doctor | 3 | 4 | Health of executor-stage services. |
| 67 | Support | 1 | 2, 3, 4 | Guides users at Gates 2–4, read-only. |
| 69 | Writer | 1 | 2, 3, 4, 5 | Documents Gates 2–5. |
| 71 | Time | 3 | 4, 5 | Expiry and freshness windows for execution and learning. |
| 72 | Builder | 2 | 3, 4, 5 | Drafts tools for Gates 3–5, reviewed before use. |
| 73 | Energy | 2 | 4 | Measures resource use at Gate 4. |

## Dependencies

"Depends on" must exist, at least in its restricted form, before the role is enabled. Every dependency has a home gate at or before the dependent role's home gate (checked when this file was written).

| # | Role | Home gate | Depends on | Needed by |
|---|---|---|---|---|
| 1 | Circuit Verifier | 1 | — | Watcher (2), Guardian / Release Gate (3), NAND Agent (4), Arena (6), Audit Trail (7), Circuit Doctor (9), Mutation Lab (10), DNA Bank (11), Main (15), Wizard (21), Evolver (34), RSI (35), Chain Agent (44), NFT (48), Red Team (49) |
| 2 | Watcher | 1 | Circuit Verifier (1) | Guardian / Release Gate (3), Collection Data (22), Whale Watcher (25), Shadow (27), Executor (45), Police (50), Chaos (53), Doctor (58) |
| 3 | Guardian / Release Gate | 3 | Circuit Verifier (1), Watcher (2), Audit Trail (7), God Mode / Emergency Stop (8) | King (17), Shadow (27), Evolver (34), RSI (35), Clone (41), Fusion (42), Child Factory (43), Executor (45), Bridge (47), Police (50), BEM Treasury (59), Banker (60), Sniper (63), Tank (64) |
| 4 | NAND Agent | 1 | Circuit Verifier (1) | Architect (5), Arena (6), Main (15) |
| 5 | Architect | 1 | NAND Agent (4), Translator (12) | Arena (6) |
| 6 | Arena | 2 | Circuit Verifier (1), NAND Agent (4), Architect (5) | Circuit Doctor (9), Mutation Lab (10), Main (15), Wizard (21), Dream (33), Evolver (34), RSI (35), Agent School (37), Time Travel (39), Red Team (49), Energy (73) |
| 7 | Audit Trail | 1 | Circuit Verifier (1) | Guardian / Release Gate (3), DNA Bank (11), Collection Data (22), Ghost (30), Executor (45), Backup (55), Writer (69) |
| 8 | God Mode / Emergency Stop | 3 | — | Guardian / Release Gate (3), King (17), Infinity (19), Oracle (24), Clone (41), Child Factory (43), Executor (45), Bridge (47), Police (50), BEM Treasury (59), Banker (60), Sniper (63), Tank (64) |
| 9 | Circuit Doctor | 2 | Circuit Verifier (1), Arena (6) | — |
| 10 | Mutation Lab | 2 | Circuit Verifier (1), Arena (6) | — |
| 11 | DNA Bank | 2 | Audit Trail (7), Circuit Verifier (1) | — |
| 12 | Translator | 1 | — | Architect (5), Language (13) |
| 13 | Language | 1 | Translator (12) | — |
| 14 | Brain | 2 | Main (15) | Super (16), Queen (18) |
| 15 | Main | 2 | Circuit Verifier (1), NAND Agent (4), Arena (6) | Brain (14), Super (16), Soldier (20) |
| 16 | Super | 3 | Main (15), Brain (14) | King (17), Fusion (42), Judge (52) |
| 17 | King | 3 | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Super (16) | — |
| 18 | Queen | 5 | Brain (14) | — |
| 19 | Infinity | Later | Time (71), Doctor (58), God Mode / Emergency Stop (8) | — |
| 20 | Soldier | 2 | Main (15) | — |
| 21 | Wizard | 2 | Arena (6), Circuit Verifier (1) | — |
| 22 | Collection Data | 3 | Audit Trail (7), Watcher (2) | Memory (23), Oracle (24), Shadow (27), Spy Satellite (29), News (31), Evolver (34), Time Travel (39), Prophet (40), Backup (55), Doctor (58), Emotion (70) |
| 23 | Memory | 3 | Collection Data (22) | Scout (26), Spy (28), Teacher (36), Mirror (38), Judge (52) |
| 24 | Oracle | 4 | Collection Data (22), God Mode / Emergency Stop (8) | Weather (32), Farmer (61) |
| 25 | Whale Watcher | 4 | Chain Agent (44), Watcher (2) | — |
| 26 | Scout | 3 | Memory (23) | Lawyer (51), Hunter (62) |
| 27 | Shadow | 4 | Guardian / Release Gate (3), Watcher (2), Collection Data (22) | Executor (45) |
| 28 | Spy | Later | Memory (23) | Spy Satellite (29) |
| 29 | Spy Satellite | Later | Spy (28), Collection Data (22) | — |
| 30 | Ghost | 4 | Time (71), Audit Trail (7) | — |
| 31 | News | Later | Collection Data (22) | — |
| 32 | Weather | Later | Oracle (24) | — |
| 33 | Dream | 5 | Arena (6), Time Travel (39) | Agent School (37) |
| 34 | Evolver | 5 | Arena (6), Circuit Verifier (1), Guardian / Release Gate (3), Collection Data (22) | RSI (35) |
| 35 | RSI | 5 | Evolver (34), Arena (6), Circuit Verifier (1), Guardian / Release Gate (3) | — |
| 36 | Teacher | 5 | Memory (23), Writer (69) | — |
| 37 | Agent School | 5 | Arena (6), Dream (33) | — |
| 38 | Mirror | 5 | Memory (23) | — |
| 39 | Time Travel | 5 | Collection Data (22), Arena (6) | Dream (33) |
| 40 | Prophet | Later | Collection Data (22) | — |
| 41 | Clone | Later | Guardian / Release Gate (3), God Mode / Emergency Stop (8) | Child Factory (43) |
| 42 | Fusion | Later | Super (16), Guardian / Release Gate (3) | — |
| 43 | Child Factory | Later | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Clone (41) | — |
| 44 | Chain Agent | 1 | Circuit Verifier (1) | Whale Watcher (25), Executor (45), Gas Fee (46), NFT (48) |
| 45 | Executor | 4 | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Shadow (27), Chain Agent (44), Watcher (2), Audit Trail (7) | Bridge (47), NFT (48), Sniper (63) |
| 46 | Gas Fee | 4 | Chain Agent (44) | — |
| 47 | Bridge | Later | Executor (45), Guardian / Release Gate (3), God Mode / Emergency Stop (8) | — |
| 48 | NFT | Later | Chain Agent (44), Executor (45), Circuit Verifier (1) | — |
| 49 | Red Team | 2 | Arena (6), Circuit Verifier (1) | Healer (57), Builder (72) |
| 50 | Police | 4 | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Watcher (2) | — |
| 51 | Lawyer | 4 | Scout (26) | BEM Treasury (59), Banker (60), Farmer (61), Sniper (63) |
| 52 | Judge | Later | Memory (23), Super (16) | Peace (54) |
| 53 | Chaos | 2 | Watcher (2) | — |
| 54 | Peace | Later | Judge (52) | — |
| 55 | Backup | 3 | Audit Trail (7), Collection Data (22) | Phoenix (56) |
| 56 | Phoenix | 4 | Doctor (58), Backup (55) | — |
| 57 | Healer | 4 | Doctor (58), Red Team (49) | — |
| 58 | Doctor | 3 | Watcher (2), Collection Data (22) | Infinity (19), Phoenix (56), Healer (57) |
| 59 | BEM Treasury | Later | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51) | — |
| 60 | Banker | Later | Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51) | — |
| 61 | Farmer | Later | Lawyer (51), Oracle (24) | — |
| 62 | Hunter | Later | Scout (26) | — |
| 63 | Sniper | Later | Executor (45), Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51) | — |
| 64 | Tank | Later | Guardian / Release Gate (3), God Mode / Emergency Stop (8) | — |
| 65 | Game | Later | — | — |
| 66 | Social | Later | Writer (69) | — |
| 67 | Support | 1 | Writer (69) | — |
| 68 | Artist | Later | — | — |
| 69 | Writer | 1 | Audit Trail (7) | Teacher (36), Social (66), Support (67) |
| 70 | Emotion | Later | Collection Data (22) | — |
| 71 | Time | 3 | — | Infinity (19), Ghost (30) |
| 72 | Builder | 2 | Red Team (49) | — |
| 73 | Energy | 2 | Arena (6) | — |

## Critical path to any live value

No role that can move value (Executor 45, Bridge 47, NFT 48, Treasury 59, Banker 60, Farmer 61, Sniper 63, Tank 64) can be enabled before all of these hold:

1. Verifier (1) and Watcher (2) running, with the factory implementation mismatch on BNB Smart Chain investigated (still UNRESOLVED today).
2. Guardian (3) built and enforcing, with Audit Trail (7), Collection Data (22) and Backup (55) in place.
3. Emergency Stop (8) designed and tested end to end.
4. An independent security review, then Shadow (27) and a human-approved canary for the Executor (45).
5. For Later-phase roles: their own threat model, legal and security review, and human approval.

## Shared infrastructure (allowed, not a merger)

| Shared library or service | Used by | Note |
|---|---|---|
| TAP-02 and spec core library (`src/core/`) | 1, 2, 4, 5, 6, 9, 10, 11 | Exists. Each role keeps its own command and boundary. |
| Read-only RPC client and TapeOut adapter | 1, 2, 25, 27, 44 | Exists, read-only. Any write path belongs to Chain Agent (44) alone, behind human authorization. |
| Candidate check (`src/candidate/check.js`) | 4, 5, 6 | Exists. |
| Evidence store (append-only) | 7, 11, 22, 23, 55 | Planned. Each role has its own schema and access rules. |
| Scheduler | 2, 19, 30, 71 | Planned under Time (71); the Watcher has its own interval logic today. |

## Wallet feature (BSC Testnet only; merged 2026-12-20)

See [`WALLET.md`](WALLET.md) and [`WALLET_TESTNET.md`](WALLET_TESTNET.md). Status on 2026-12-20: TMTEST (test token, NOT BEM) deployed and verified on BSC Testnet; owner-signed allowlist hosted and VALID; QA Phase 1 and Phase 2 passed in MetaMask (one 1-base-unit transfer, tx `0x0beca881…cdf3f`); testnet transfers enabled and owner-reviewed; mainnet transfers disabled in code.

**Separate human path at Gate 4 (a feature, not a role):** existing-wallet connection and BEM recipient preflight (`src/wallet/`, `docs/WALLET.md`). A person connects their own wallet and signs one confirmed transfer in it. It is not the Executor (45) and is not reachable by any role; Chain Agent (44), Executor (45), Gas Fee (46), BEM Treasury (59), Guardian (3) and Emergency Stop (8) are unchanged and not wired to it. No role status or gate status changes. In this package it is MOCK-TESTED ONLY with transfers DISABLED (no canonical BEM values supplied); mainnet transfers are disabled in code and only a separate testnet-only configuration exists for validation (`docs/WALLET_TESTNET.md`).
