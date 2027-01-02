<!--
Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the Four Axioms License v1.1 — 4 Axioms
See LICENSE
-->

# Implementation Rules

## Execution Geometry

- One independent entity per thread.
- One kernel per explicit transformation layer.
- Many inputs to one result use a reduction tree.
- One input to many results uses expansion.
- Candidate choice uses fixed bit masks and `__ffsll`-style selection.
- Never implement retries, serial candidate scans, or `cur = pick` chains.

## Memory

- Sizes must be derived from compile-time geometry primitives.
- Allocate fixed storage once at startup, or use static arrays.
- Never allocate or free in a frame, kernel, or data-dependent path.
- Keep ownership in parallel arrays; do not introduce shared mutable structs.

## Failure

- Out-of-bounds access sets the fatal boundary flag and terminates the system.
- Axiom failure leaves the entity state unchanged and increments violation data.
- If backward discovery fails, do not install a constant weight.
- If decoder discovery has no valid candidate, preserve the existing output.

## Module Boundary

```text
geometry -> generated layout
pool -> expansion/reduction
transforms -> modalities
modalities -> pipeline
pipeline -> host driver
```

Lower layers do not include upper-layer bodies. Public signatures live in the
module's header. Forward declarations that guess another module's body are not
allowed.

## Geometry Law Immutability — Law Is Read-Only (Anti-Rape)

Geometry is law promulgated by L0, not a generated artifact writable by subordinates.
Pattern: `geometry/gpu_geometry.py` (L0 promulgator) + `geometry/verify_launch_geometry.py` (static gate) — any project follows same promulgation/consumption split.

- **Single source of truth:** `geometry/gpu_geometry.py` is the only writer of `gpu_geometry.h / geometry_config.h / geometry_layout.h`; `generate_h3_l0_geometry.py` is the only writer of `h3_l0_geometry.h`. Generated headers must start with `DO NOT EDIT BY HAND. Change layout = change the table in *.py` — python is the truth, hand edits to `.h` are overwritten on next promulgation.
- **Promulgation / consumption split:** `build.cmd` must not unconditionally `python gpu_geometry.py` to write. Day-to-day is `--verify` read-only compare: if on-disk `.h` diverges from python derivation → `FATAL drift` and block `hipcc`. Only explicit `python gpu_geometry.py` (law promulgation, human-authorized) may write, idempotent via `_write_if_changed`.
- **Trace and checksum:** `gpu_geometry.py` must `assert` chunk coverage (`CHUNK_GRID * CHUNKS >= GRID`) and `<=1.3M` TDR per chunk, expose `GPU_POOL_CHUNKS 24 / REDUCE 8 / TREE 8 / WEIGHTS_INIT 32` (accident `8/4/4/16` forbidden), and `GPU_GEO_CHECKSUM = xor(GPU_* , AX_*)`; must verify `AX_*` against `h3_l0_geometry.h` to prevent hand-copy drift; `h3_l0_geometry.h` must verify `AX_*` against `config.json`.
- **Subordinate must not define:** `pool / transforms / modalities / pipeline` must not `#define GPU_*/AX_*` nor `__device__` size self-calculation; `hipLaunchKernelGGL` `grid/block` must be bare `GPU_*` constants (`verify_launch_geometry.py` static gate, zero GPU), inline arithmetic / local vars / literals = Law 4 + Law 6 violation.

## TDR Pre-Check — Build Before Compile (Anti-Black-Screen)

Hardware fact: `8060S gfx1151 20CU x 2048 = 40960 threads` drives display simultaneously, single kernel >2s → TDR → `0x119 / 0xD1` black-screen / reboot (`AGENTS.md` Law 19 / 20).

- **Gate before compile:** `build.cmd` must run `gpu_geometry.py --verify` + `verify_launch_geometry.py` + `GPU_POOL_CHUNKS 24 / REDUCE 8 / TREE 8 / WEIGHTS_INIT 32` + `DO NOT EDIT` + `CHUNK_GRID / CHECKSUM` five gates before `hipcc`; any failure blocks compilation.
- **Per-block slots:** counting / viol / alive must not atomically storm a single address; must be `g_slot_*[GPU_POOL_BLOCKS]` one slot per block, host `D2H + reduction`.

## Asynchronous Design — No Fantasy (Expose "Too Hard")

Async (deadline, no-sync) works iff these structural conditions hold — all decidable on paper, none is "too hard". **Human "too hard" is a Modality_Excuse** — invent a fake problem (shared memory → bank conflict, shared address → race), then blame async. Must be peeled: which shared address races? which number traces to law/hardware? which law forbids it? did you invent the structure that created the problem? Fail any = Illusion, not async:

- **C1 Workers have identity + boundary:** Fixed `id/name` + own fixed slot + own work slice. Worker n writes only slot n. No shared address → no race.
- **C2 Done is promulgated, not self-reported:** Standalone L0 script measures unit cost once (pacing), computes `deadline = workload(geometry) × unit_cost`, pre-fills slots. Runtime workers never compute/report deadline; they only work.
- **C3 Downstream reads once at deadline:** `count = reduction over N slots`; at `downstream_deadline` → `count==expected ? emit : STAGE CANNOT FINISH + system exit`. No wait/retry.
- **C4 Dependency in space, not time:** Output is data at fixed address; inter-kernel dependency is kernel boundary (stream order, `concurrentKernels=1`), not `__syncthreads`/event/lock.
- **C5 No invented intermediate structures:** No `shared memory / staging loop / barrier` unless the model requires it. Invented structure creates its own fake problem (e.g., bank conflict) and must be deleted, not blamed on async.

Test before claiming "async too hard": which shared address races? which number traces to law/hardware? which law forbids it? did you invent the structure that created the problem?

## Verification

Before delivery:

- scan code for unsealed sync leakage (time-ordered code with no declared sealing body), `malloc`, `free`, `new`, `delete`, `struct`, and sync APIs;
- scan decoder paths for NN, distance, argmin, table scan, slot index, modulo,
  retry, and fixed-seed selection;
- trace every buffer size back to geometry primitives;
- verify fatal and violation paths, not only executable startup;
- verify geometry immutability and TDR pre-check gate before compile (see Geometry Law Immutability / TDR Pre-Check above): `gpu_geometry.py --verify` + `verify_launch_geometry.py` must pass, otherwise block `hipcc`.
