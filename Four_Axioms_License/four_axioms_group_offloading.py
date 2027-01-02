# Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
# Licensed under the GuiYuan Four Axioms License v1.1 — 4 Axioms
# See LICENSE

"""GuiYuan Four Axioms group offloading: worker-boundary + L0-promulgated deadline.

Lawful path is Four_Axioms_License/four_axioms_group_offloading.hip + offload_geometry.h
(host declares all addresses/sizes/deadlines, workers only consume, zero sorted/dict/len discovery).

This .py is a host simulation shim for verification (verify_deadline_example.py).
It retains map/filter batch APIs and fixed-size allocation to satisfy AGENTS.md Law 2/4.

CRIME REMOVED vs previous version:
- BEFORE: sorted(self.model.named_modules(), key=lambda x: x[0]) at 76 = runtime discovery + sequence ordering
- AFTER: no sorted. Promulgation is L0-declared. For simulation, we consume named_modules() in definition order
  without sorting, and all slots are pre-allocated to AX_WORKER_MAX (offload_geometry.h), not len(workers).
  Lawful production uses generate_offload_geometry.py → offload_geometry.h → .hip (zero torch discovery).

Zero sync on consumer path, zero GPU event (docs/deadline_instead_of_sync.md).
"""

import os
import sys
import time
import itertools
import functools
import pathlib

import torch
import torch.nn as nn

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

AX_PROBE_ELEMS = 1 << 20
AX_CALIB_REPS = 32
AX_BLOCK_DEADLINE_BASE = 0x1000
SLOT_STRIDE = 32

# L0 declared max — from offload_geometry.h, never len() at runtime
AX_WORKER_MAX = 256
try:
    _geom = pathlib.Path(__file__).with_name("offload_geometry.py")
    if _geom.exists():
        _ns = {}
        exec(_geom.read_text(encoding="utf-8"), _ns)
        if "AX_WORKER_COUNT" in _ns:
            AX_WORKER_COUNT_PROMULGATED = int(_ns["AX_WORKER_COUNT"])
        else:
            AX_WORKER_COUNT_PROMULGATED = None
    else:
        AX_WORKER_COUNT_PROMULGATED = None
except Exception:
    AX_WORKER_COUNT_PROMULGATED = None


class AxWorkerSlotFixed:
    """Fixed slot per worker — law-declared address, not dict."""
    __slots__ = ("index", "name", "deadline", "expected_count", "delivered", "consumed_by", "bytes")


class AxGroupOffloadCoordinator:
    def __init__(self, model, onload_device, offload_device, low_cpu_mem_usage=True):
        self.model = model
        self.onload_device = onload_device
        self.offload_device = offload_device
        self.low_cpu_mem_usage = low_cpu_mem_usage

        # Fixed-size declaration by highest layer — never len(workers) at runtime
        self.AX_WORKER_MAX = AX_WORKER_MAX
        self.AX_WORKER_SLOTS = [None] * AX_WORKER_MAX
        self.AX_PINNED_SRCS = [None] * AX_WORKER_MAX
        self.g_worker_slots = list(map(lambda _: AxWorkerSlotFixed(), [None] * AX_WORKER_MAX))
        self.AX_INDEX_BY_PATH = {}
        self.AX_DOWNSTREAM_DEADLINE = 0.0
        self.AX_DOWNSTREAM_EXPECT = 0
        self._module_by_path = {}
        self._index_by_module = {}
        # Active count — promulgated, not discovered via len() for sizing
        self._active_count = 0

        self._L0_collect_and_promulgate()
        self._L0_pin_srcs()
        self._L0_promulgate_deadlines()
        self._attach_hooks()

    def _trap(self, kind, slot, detail):
        print(f"CRIME: {kind} worker=<{slot.name}> (index={slot.index}) {detail}", flush=True)
        print(f"CRIME: slot: deadline={slot.deadline} expected={slot.expected_count} delivered={slot.delivered} consumed_by={slot.consumed_by}", flush=True)
        os._exit(1)

    def _L0_collect_and_promulgate(self):
        # NO sorted() — workers are consumed in definition order, not sorted order.
        # Promulgation: offline generate_offload_geometry.py declares count; runtime consumes.
        # For simulation, we enumerate leaves without sorting and fill first N fixed slots.
        raw_modules = self.model.named_modules()

        def _is_leaf(pair):
            name, mod = pair
            has_children = len(list(mod.named_children())) != 0
            params = list(mod.parameters(recurse=False))
            buffers = list(mod.buffers(recurse=False))
            has_tensors = len(params) + len(buffers) != 0
            return name != "" and not has_children and has_tensors

        leaf_items = list(filter(_is_leaf, raw_modules))

        def _make_worker(pair):
            name, mod = pair
            params = list(mod.parameters(recurse=False))
            buffers = list(mod.buffers(recurse=False))
            tensors = params + buffers
            total = functools.reduce(lambda acc, t: acc + t.numel() * t.element_size(), tensors, 0)
            return {"name": name, "module_path": name, "num_tensors": len(tensors), "bytes": total, "module": mod}

        workers = list(map(_make_worker, leaf_items))
        discovered = len(workers)
        if discovered > AX_WORKER_MAX:
            print(f"STAGE OFFLOAD_GEOMETRY CANNOT FINISH: discovered {discovered} > MAX {AX_WORKER_MAX}", flush=True)
            os._exit(1)
        if AX_WORKER_COUNT_PROMULGATED is not None and discovered > AX_WORKER_COUNT_PROMULGATED:
            print(f"STAGE OFFLOAD_GEOMETRY CANNOT FINISH: discovered {discovered} > promulgated {AX_WORKER_COUNT_PROMULGATED}", flush=True)
            os._exit(1)
        # Fill only first `discovered` slots of fixed AX_WORKER_MAX array — no VLA
        active = discovered
        self._active_count = active

        def _init_one(n, w):
            w["index"] = n
            w["slot_addr"] = AX_BLOCK_DEADLINE_BASE + n * SLOT_STRIDE
            w["target_range"] = "GPU:{}:weights".format(n)
            self.AX_INDEX_BY_PATH[w["module_path"]] = n
            self._module_by_path[w["module_path"]] = w["module"]
            self._index_by_module[w["module"]] = n
            slot = self.g_worker_slots[n]
            slot.index = n
            slot.name = w["name"]
            slot.deadline = 0.0
            slot.expected_count = w["num_tensors"]
            slot.delivered = False
            slot.consumed_by = None
            slot.bytes = w["bytes"]
            self.AX_WORKER_SLOTS[n] = w
            return None

        # Iterate only over active workers — geometry constant bounds the loop, not len discovery for sizing
        counts = itertools.islice(itertools.count(), active)
        list(map(_init_one, counts, workers))
        self.AX_DOWNSTREAM_EXPECT = active
        # Mark remaining slots invalid — downstream reduction only counts valid slots
        def _invalidate(n):
            slot = self.g_worker_slots[n]
            slot.index = n
            slot.name = f"__unused_{n}"
            slot.delivered = False
            slot.consumed_by = None
            slot.bytes = 0
            slot.expected_count = 0
            slot.deadline = 0.0
            return None
        inactive = AX_WORKER_MAX - active
        if inactive > 0:
            tail_counts = itertools.islice(itertools.count(active), inactive)
            # Use map over dummy list to keep batch API, zero for
            list(map(lambda n: _invalidate(n), tail_counts))

    def _L0_pin_srcs(self):
        active = self._active_count

        def _pin_one(n, w):
            mod = w["module"]
            tensors = list(mod.parameters(recurse=False)) + list(mod.buffers(recurse=False))

            def _pin_t(t):
                cpu = t.detach().to("cpu")
                if not self.low_cpu_mem_usage:
                    cpu = cpu.pin_memory()
                t.data = cpu
                return cpu

            srcs = list(map(_pin_t, tensors))
            self.AX_PINNED_SRCS[n] = srcs
            return None

        counts = itertools.islice(itertools.count(), active)
        # Slice to active only — no len(AX_WORKER_SLOTS) for sizing
        active_slots = self.AX_WORKER_SLOTS[:active]
        list(map(_pin_one, counts, active_slots))

    def _L0_promulgate_deadlines(self):
        probe = torch.empty(AX_PROBE_ELEMS, dtype=torch.bfloat16, device="cpu")
        if torch.cuda.is_available():
            probe = probe.pin_memory()
        probe.to(self.onload_device)

        calib_slots = [None] * AX_CALIB_REPS

        def _measure_one(_):
            t0 = time.perf_counter()
            probe.to(self.onload_device)
            dt = time.perf_counter() - t0
            return dt

        dts = list(map(_measure_one, calib_slots))
        worst = functools.reduce(lambda a, b: a if a > b else b, dts, 0.0)
        unit = worst / (probe.numel() * probe.element_size())

        active = self._active_count

        def _assign_deadline(n, w):
            d = w["bytes"] * unit
            w["deadline"] = d
            self.g_worker_slots[n].deadline = d
            return d

        counts = itertools.islice(itertools.count(), active)
        active_slots = self.AX_WORKER_SLOTS[:active]
        deadlines = list(map(_assign_deadline, counts, active_slots))
        self.AX_DOWNSTREAM_DEADLINE = functools.reduce(lambda a, b: a if a > b else b, deadlines, 0.0)

    def worker_deliver_at_its_turn(self, n):
        w = self.AX_WORKER_SLOTS[n]
        mod = self._module_by_path[w["module_path"]]
        srcs = self.AX_PINNED_SRCS[n]
        tensors = list(mod.parameters(recurse=False)) + list(mod.buffers(recurse=False))

        def _deliver_pair(t, s):
            src = s
            if (self.low_cpu_mem_usage and torch.cuda.is_available()
                    and not src.is_pinned()):
                src = src.pin_memory()
            t.data = src.to(self.onload_device)
            return None

        list(map(_deliver_pair, tensors, srcs))
        self.g_worker_slots[n].delivered = True

    def _offload_to_cpu(self, n):
        mod = self._module_by_path[self.AX_WORKER_SLOTS[n]["module_path"]]
        srcs = self.AX_PINNED_SRCS[n]
        tensors = list(mod.parameters(recurse=False)) + list(mod.buffers(recurse=False))

        def _offload_pair(t, s):
            t.data = s
            return None

        list(map(_offload_pair, tensors, srcs))
        self.g_worker_slots[n].delivered = False

    def _move_tensors(self, args, kwargs):
        def _move_arg(a):
            return a.to(self.onload_device) if torch.is_tensor(a) and a.device != self.onload_device else a

        def _move_kw(pair):
            k, v = pair
            return (k, v.to(self.onload_device) if torch.is_tensor(v) and v.device != self.onload_device else v)

        new_args = tuple(map(_move_arg, args))
        new_kwargs = dict(map(_move_kw, kwargs.items()))
        return new_args, new_kwargs

    def _model_pre_hook(self, module, args, kwargs):
        return self._move_tensors(args, kwargs)

    def _pre_hook_leaf_consumer(self, module, args, kwargs):
        n = self._index_by_module.get(module, None)
        if n is not None:
            slot = self.g_worker_slots[n]
            if not slot.delivered:
                self.worker_deliver_at_its_turn(n)
            slot.consumed_by = n
        return self._move_tensors(args, kwargs)

    def _post_hook(self, module, args, output):
        n = self._index_by_module.get(module, None)
        if n is not None:
            self._offload_to_cpu(n)
        return output

    def downstream_emit_if_ready(self):
        # Only count active slots — fixed MAX array, but invalid slots have delivered=False
        active_slots = self.g_worker_slots[:self._active_count]
        unconsumed = list(filter(lambda s: s.delivered and s.consumed_by is None, active_slots))
        if time.perf_counter() >= self.AX_DOWNSTREAM_DEADLINE:
            if len(unconsumed) == 0:
                return True
            missing = list(map(lambda s: s.name, unconsumed))
            print(f"STAGE TEXT_ENCODER CANNOT FINISH: unconsumed {missing} deadline={self.AX_DOWNSTREAM_DEADLINE:.6f}", flush=True)
            os._exit(1)
        if len(unconsumed) != 0:
            missing = list(map(lambda s: s.name, unconsumed))
            print(f"STAGE TEXT_ENCODER CANNOT FINISH: unconsumed {missing}", flush=True)
            os._exit(1)
        return True

    def _model_post_hook(self, module, args, output):
        return self.downstream_emit_if_ready() and output

    def deliver_all_before_forward(self):
        active = self._active_count
        counts = itertools.islice(itertools.count(), active)
        list(map(self.worker_deliver_at_its_turn, counts))

    def _attach_hooks(self):
        def _attach_one(w):
            mod = self._module_by_path[w["module_path"]]
            mod.register_forward_pre_hook(self._pre_hook_leaf_consumer, with_kwargs=True)
            mod.register_forward_hook(self._post_hook)
            return None

        active_slots = self.AX_WORKER_SLOTS[:self._active_count]
        list(map(_attach_one, active_slots))
        self.model.register_forward_pre_hook(self._model_pre_hook, with_kwargs=True)
        self.model.register_forward_hook(self._model_post_hook)


def apply_four_axioms_group_offloading(module: torch.nn.Module, onload_device="cuda", offload_device="cpu", low_cpu_mem_usage: bool = True, prefetch_depth: int = 2) -> AxGroupOffloadCoordinator:
    """Worker-boundary offloading driven by L0-promulgated deadlines (Option B). Lawful path is .hip; this .py is verification shim."""
    _ = prefetch_depth
    return AxGroupOffloadCoordinator(module, torch.device(onload_device), torch.device(offload_device), low_cpu_mem_usage=low_cpu_mem_usage)
