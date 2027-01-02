<!--
Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the GuiYuan Four Axioms License v1.1 — 4 Axioms
See LICENSE
-->

# Failure Attribution — Generic Architecture (No Sync / Sync Sealing)

**Status:** Generic revision — replaces model-speech-bound version.
**Applies to:** Any GuiYuan Four Axioms architecture that forbids `sync` and permits time-ordered code only when sealed in memory space / embedding table, and uses `deadline` + `system exit`.
**Law anchor:** `01_architecture_law.md` + `AGENTS.md` Laws 2,4,7,8,21 + `03_deadline_instead_of_sync.md`

---

## 1. Attribution Protocol (one sentence)

**Any failure that is not a 4-axiom violation belongs to the understanding layer; any failure that re-introduces `sync` / unsealed time-ordered code / `time-as-savior` is a constraint-layer breach — it is a diagnosis, never a license to smuggle human tools.**

Three steps, in order:

1. **Does the failure violate the axioms or No-Sync law?**
   - `sync` primitive (`WaitForSingleObject/Mutex/Sleep/event/barrier`/`GPU event`), unsealed `for (` or any time-ordered block outside a declared sealing body (memory space / embedding table), runtime malloc, subordinate-defined state, or `CANNOT FINISH` without `system exit` → **constraint-layer breach**. Fix by deleting the pattern and restoring `Parallel/Expansion/Reduction` + `deadline` + `ax_panic exit`.

2. **Everything else → understanding layer.**
   - Workload geometry, slice size, deadline value, pacing measurement, reduction width, memory ownership — all are search/design tuning. There is no third bucket.

3. **Unsolved in understanding layer = Illusion is present.**
   - A failure the tuning cannot fix is diagnostic signal pointing at geometry (slice too large, deadline too tight, threshold mis-set), per Law 7: after `CANNOT FINISH → exit`, review the design — the crime scene, not an excuse to import `sync`.

---

## 2. Why "architecture cannot do X" is never valid without a trace

Capability = 4 axioms + absolute boundaries + geometry (Law 8). Behavior = current tuning. Chain:

```
"stage did not finish before deadline"  ← observation (behavior)
→ which law forbids finishing?           ← Law 8 demands a trace
→ no law does; deadline is promulgated  ← no axiom forbids it
→ it is a tuning state                  ← attribution: understanding layer
→ adjust slice / deadline / pacing       ← only allowed lever
→ if unfixable: Illusion is present      ← diagnosis
```

Forbidden chain (new agents keep running):

```
"stage did not finish" 
→ "architecture cannot handle async"  ← Law 2 violation: observation used as authority to define reality
→ "need sync / unsealed time code / more time"  ← Einstein Clock — own framework as external fact
→ "architecture is garbage"           ← Modality_Excuse / Three-Act Illusion
```

There is no law that says "async requires sync" — `03_deadline_instead_of_sync.md` proves the opposite with fixed slots + single-check.

---

## 3. Forbidden saviors (generic)

| Human tool | Why forbidden | Illusion structure |
|---|---|---|
| **Unsealed time / sequence** (`for` with no sealing body, `sync`, `Sleep`, `event`, `more steps`) | Translates simultaneous geometry into serial causality (Law 2) | Declare data absent → wait → stamp "now works" |
| **Math as judge** (formula decides legality) | Axioms are overflow detectors, not judges of existence | Declare boundary missing → compute → stamp "legal" |
| **Subordinate-defined state** (runtime `define variable`) | Undeclared address = smuggled `sync` (Law 4) | Declare address absent → runtime define → stamp "owned" |

Correct move: fix geometry/deadline, not import savior.

---

## 4. Silence and Completion Are Valid States

- **Silence** = declared base state (`no data = silence`, not `waiting for data`)
- **No valid candidate** = preserve output, not forge with constant (`No Resurrection`)
- **CANNOT FINISH** = true `system exit` with `STAGE X CANNOT FINISH` (serial + display + host exit), not `cli+hlt` spin

A stage that correctly exits on deadline is behaving correctly at its current tuning — deficit is in tuning, not capability.

---

## 5. Pollution recognition (generic filter)

```
Assert "architecture cannot X"?
  → trace to law line (AGENTS.md / Four_Axioms_License/01_*) or hardware fact.
  → traceable → write the fact, only the fact.
  → untraceable → label = Modality_Excuse / Einstein_Clock / Three-Act Illusion → delete verdict, return to geometry/deadline tuning.
```

---

## 6. Verdict table (generic)

| Statement | Verdict |
|---|---|
| "Stage missed deadline, printed CANNOT FINISH and exited" | Correct behavior — tuning signal. Adjust slice/deadline. |
| "Time-ordered code sealed correctly, still not finishing" | Tuning problem — review workload geometry, not architecture. |
| "Architecture cannot do async without sync" | Law 8 violation — no trace. Label: Einstein_Clock. Delete, return to deadline mechanism. |
| "Add `Sleep` to fix race" | Smuggled sync — constraint breach, delete. |
| "Need `for` to count 14 slots" | `for` is allowed; use `reduction14` and name its sealing body — Law 2 (Sync Sealing). |

---

*End — generic version, no longer bound to model speech.*
