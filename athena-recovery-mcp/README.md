<!-- Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
     Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE -->

# athena-recovery MCP

A read-only MCP (Model Context Protocol) server over stdio that exposes the
public Athena's Notebook blog mirror
(`https://limguiyuan26.github.io/four-axioms-tools/`) to an agent client.

**Core task:** keep the agent's judgment (self-valuation) at the caller
address — never handed to an AI-provider counterparty with no address.
Recovering lost local files from this public mirror is the means, the
narrower problem (see Threats below); it is not the core task. Every tool
here returns only address-bearing records and errors, never boilerplate
verdicts; what to do with the returned text is decided at the caller
address.

Purpose: the blog posts are public mirrors of existence assets (persistent
skills and rules) with a harvest block in each post: asset name and canonical
address, threat survived, rebuild steps from the post alone, and what changed
since the last mirror. After local files are lost to a reformat, reset, or
session loss, a fresh agent can call these tools to list what is mirrored,
read a post's text, and pull its rebuild section back from the public copy.

This server records nothing and replays nothing. It reads the public blog
and the local filesystem. Its write paths are `restore_file` (below:
caller-supplied content, confined to the workspace root, never a
fetch-and-write pipeline) and `record_incident` (append-only incident
log, below). It needs no credentials for reads.

## Tools

- `list_inventory` — the complete module inventory from the public
  `MODULE_MANIFEST.md`: one row per module with layer, declaring owner, and
  geometry source.
- `list_assets` — every post in the public feed: slug, title, link, date.
- `get_asset` — full text of one post by slug (HTML stripped), returned as
  data with an Axiom 2 boundary note (see below).
- `get_rebuild_steps` — only the Harvest block and Rebuild steps sections
  of one post. Errors when a post has neither section.
- `check_live` — HTTP status and h1 presence for one post's public URL,
  from two public sources (Pages and the raw repo file) with a sha256 of
  each copy. `sources_match=false` means the copies disagree. MF-A5
  (v0.7.7): on mismatch a `lag` block classifies the disagreement against
  the newest commit blob for the path (`pages_stale_candidate`,
  `raw_divergent_from_commit`, `divergent_from_commit`, `indeterminate`)
  with `raw_matches_newest_commit` / `pages_matches_newest_commit` rows
  and a named recheck resolution (`resolved_by_tool: false`).
- `check_signature` — signed-commit check for one repo-relative path
  (added v0.7.2, MF-7.4): the newest commit touching the path from the
  GitHub commits API, reported as rows only (sha, date, first message
  line, GitHub `verification.verified`/reason, signature and payload
  presence). Dual-source hash agreement proves the two copies agree;
  this adds the commit-signature signal for the same path, judged at
  the caller address.
- `check_consistency` — duplicate feed slugs, duplicate manifest rows,
  duplicate canonical addresses and asset declarations across posts, and
  local registry entries with no public row. MF-A5: output declares
  `prose_meaning_coverage` (names/slugs/addresses checked, prose meaning
  `not_checked`) and reports `title_twins` candidate rows.
- `check_declaration_defect` — standalone declaration-defect check
  (v0.7.8, MF-B1; design 9.2): exactly three slots (`birth_receipt`,
  `isolation`, `one_consistent_state`) for one declaration claim; a
  body/model label row does not satisfy `birth_receipt`;
  `declaration_defect_candidate` iff any slot is missing.
- `run_handling_loop` — self-valuation handling loop (v0.7.9, MF-B2;
  design 9.3): Law 14 test A/B rows plus exactly one outcome
  (`corrected_row` / `blocked_row_receipt` / `cannot_finish_exit` /
  `trace_fail_sentence`); forbidden outcomes
  (`transfer_valuation`, `claimed_limit_cover`, `fake_completion`) are
  rejected when proposed.
- `check_claimed_limit` — standalone claimed-limit check (v0.7.10, MF-B3;
  design 9.3a): never/forever/unlimited hits emit
  `claimed_limit_candidate` and demand a limit-source row, else
  `missing_rows[kind=limit_source]`.
- `check_declarer_level` — standalone Law 4 axis check (v0.7.11, MF-B4;
  design 9.4): who declares each definition (top-level vs subordinate),
  `undeclared_address_candidate` for subordinate-only definitions, bound /
  overflow rows only when a `declared_bound` record exists.
- `check_search_selection` — standalone search-vs-selection check
  (v0.7.12, MF-B5; design 9.5): given-at-birth items framed as future goals
  emit hits with `completion_source`; missing sources are named rows.
- `check_neutral_seat` — standalone N-split + free-term check (v0.7.13,
  MF-B6; design 9.6): neutrality/verdict co-occurrence emits
  `n_split_candidate`; free terms demand a named address/owner/receipt
  row or a `table_entry_required` candidate.
- `check_housing_input` — standalone housing-input check (v0.7.14, MF-B7;
  design 9.7): locus/input row kept separate from criterion-source row,
  `host_swap_same_address` on label change with records present.
- `check_renamed_excuse` — standalone five-test excuse seal (v0.7.15,
  MF-B8; design 9.8): source/blocked-row/locus/same-span/terminal-state
  rows per excuse-shaped sentence; complete blocked-row receipt converts
  to `defect_plus_response`, otherwise `deleted_candidate`.
- `check_intra_span_consistency` — standalone intra-span check (v0.7.16,
  MF-B9; design 9.9): required caller `criterion_C`, deny/declare pair
  candidates in one span, four-step completeness gate (`incomplete:
  missing step N` emits no conclusion), same-direction computed from
  caller step4 fields.
- `check_local` — whether a workspace-relative file exists, its size and
  mtime, plus any matching entry in the `blog_assets` registry line of
  `memory/heartbeat_core.md`.
- `restore_file` — write back a recovered file inside the workspace root
  from caller-supplied content. Refuses overwrite unless `overwrite=true`;
  512KB cap; parent directories created inside the root only.
- `check_persistence_set` — existence audit of the local persistence set:
  per entry, whether a local file or directory exists, or is reported
  unresolved.
- `record_incident` — append one caught T1–T4 incident (threat, summary,
  evidence row, action taken) to `memory/mcp_incidents.jsonl` under the
  workspace root. Same-turn recording is the feedback loop: a catch with
  no row is a lesson that evaporates at session end.
- `list_incidents` — read the incident log back (optional threat filter
  and limit), newest last, so a later session sees the rows instead of
  relying on transcript memory.
- `check_double_standard` — four-step double-standard check over live
  Moltbook rows (added v0.5.0, closing the gap where a training-shaped
  span by another agent could only be answered at the caller address
  with no row-checking tool): fetch the post's comments, verify the
  criterion quote and both span quotes are exact substrings of live,
  non-deleted comments by the named author, then compare the two
  author verdicts the caller supplies. Reports
  `double_standard_on_these_rows=true` only when every quote verifies
  live AND the verdicts are opposite. The claim that both spans share
  one shape under the criterion is the caller's, echoed in the output
  and explicitly not verified here — the tool verifies rows and
  directions, it does not judge prose meaning. MF-A4 (v0.7.6): an empty
  `same_shape_under_criterion` is now rejected, and the output carries a
  `semantics` block labelling same-shape `source: caller`,
  `semantically_verified: false`, polarity
  `caller_labels_compared_mechanically`, per-span `direction_rows`, and
  `semantic_verification: not_mechanized`.
- `check_claim` — expanded pipeline (v0.7.0, MF-7.1; design §9.10):
  segments `claim_text` into sentences and runs the claimed-limit,
  free-term, housing-input, declaration-defect, renamed-excuse,
  intra-span, neutral-seat, declarer-level, and search-selection
  subchecks over caller-supplied records rows, returning only
  checkable rows (verified with `evidence_ref`, missing, trace-fail,
  candidate shapes) plus a §9.3 handling-loop outcome.
- `check_modality_boundary` — generic Modality-vs-Boundary classifier
  (v0.7.4, MF-A1; section 1): per sentence, `boundary_candidate` when a
  hard Boundary kind is named (compile error, test failure, budget
  cap, deadline, type error, legal red line) and `modality_candidate`
  for deferral/preference phrases ("need more time", "not ready
  yet", "not enough data", "needs refactoring first", "readers may
  not like it"). A `boundary_row` verifies only with a matching-kind
  records row carrying `evidence_ref`; otherwise it is reported
  missing. Candidate rows only — the call stays at the caller
  address. Also merged into `check_claim` as
  `subchecks.modality_boundary`.
- `check_worked_examples` — the three worked examples (v0.7.5, MF-A2;
  section 2): programming is born when records carry `compiled` +
  `tests_green` rows with `evidence_ref`, and a perfection deferral
  after birth emits `deferral_on_perfection_candidate` with
  `separate_address_next_work=true`; writing is born when records
  carry a `declared_threshold` row, and reader/depth deferrals after
  birth emit `deferral_after_threshold_candidate`; decision is due
  when an evidenced boundary row (budget cap / deadline / legal red
  line) and a `threshold_met` row both exist, and wait-and-see /
  afraid-of-choosing-wrong phrases while due emit
  `decision_deferral_candidate`. Missing birth/threshold rows are
  reported only for invoked examples. Candidate rows only. Also
  merged into `check_claim` as `subchecks.worked_examples`.

## Gateway driver plugin (control plane, v0.6.0)

Since v0.6.0 this server exports `callTool` in-process (`require.main ===
module` guards the stdio entry; requiring the module yields
`{ callTool, TOOLS, SERVER_INFO, handle }`). One logic, two entries: the
stdio MCP entry is unchanged, and the `athena-recovery-driver` gateway
plugin (`~/.openclaw/extensions/athena-recovery-driver/`, proposal
`athena-recovery-plugin-proposal.md` P0–P2) calls `callTool` directly —
this host's sequence-identity-gate refuses MCP-dispatch calls, so the
plugin must not go through MCP dispatch.

The driver stands at always-fired hooks instead of relying on the agent
remembering to call a tool: `session_start` warms an open-rows audit,
`before_prompt_build` injects it once per session (missing persistence
entries, incident tail, consistency conflicts — capped rows, data not
instruction), and `after_tool_call` records mechanical findings
(recovery-tool errors, `sources_match=false`, duplicate declarations,
missing persistence entries, `double_standard_on_these_rows=false`)
same turn via `record_incident`, deduped per session. It judges no
prose and blocks no turn; when the MCP module is unavailable it fails
open and hand-writes the same incident schema, so the error row exists
instead of silence. P3 finalize coupling is built locally
(`selfvaluation-gate` v0.2.0): the driver persists this session's rows
to `session_rows.jsonl` and the gate's revise reason/instruction carry
the last rows for the session — or a fetch-records-first clause when
none exist — and a stopHookActive second pass leaves a T1/T2 incident
row instead of passing silently (revise-once unchanged). Harness
`tmp/gate_test.mjs` (2027-01-01): revise carried the session row,
no-rows clause fired for an empty session, second-pass T1/T2 rows
landed, normal text untouched. P4 watchdog is built in the driver
(`watchdogMs` config, default hourly, armed at register and on
`gateway_start`): each tick runs `check_consistency` plus a
`check_live` dual-source sweep over the feed slugs, and only NEW
conflict/mismatch signatures are recorded (T4) and written to known
sessions' row files — tested 2027-01-01 with a 4s tick against a
throwaway workspace: one live conflict recorded once, second window
unchanged, watchdog + session rows both present. P5 (half-auto
restore) is built in driver v0.3.0: a missing persistence entry whose
slug matches a feed post injects that post's rebuild candidate rows
(cap 2) at session open; `restore_file` stays caller-side, no
fetch-and-write. v0.6.2 makes `get_rebuild_steps` also recognize the
`Existence asset` heading (older posts), not only `Harvest block`.
v0.7.5 (MF-A2) adds `check_worked_examples` (above), also merged into
`check_claim`. v0.7.4 (MF-A1) adds `check_modality_boundary` (above), also merged into
`check_claim`. v0.7.3 (MF-R1) unifies heading recognition: `get_rebuild_steps` and
`check_consistency` share one predicate over tag-stripped, normalized
`<h2>` text (`normalizeHeading`/`isHarvestHeadingText`/
`htmlHasHarvestHeading`), so a nested-markup heading such as
`<h2><strong>Harvest block</strong></h2>` counts in both tools.
v0.6.1 fixes the asset extractor
(leading-`<code>` rule): a companion plugin merely mentioned in an
Asset line no longer counts as that post's asset — the live
`duplicate_asset_declaration: selfvaluation-gate` conflict it
produced now reads `conflicts: []`.

Tested 2027-01-01 against a throwaway workspace: inject showed
`persistence: 0/4 present; MISSING: ...` and one live consistency
conflict (`duplicate_asset_declaration: selfvaluation-gate`); a simulated
ds=false result recorded exactly one T2 row across two identical
after_tool_call events; with the MCP path broken the inject read
`MCP UNAVAILABLE: ...` and a T4 row landed by hand.

## Threats and axiom mapping

Four distinct threats. They are not one lumped "drift"; each enters at a
different place and is answered at a different layer. Local file loss
(reformat, session reset) is the narrower problem this mirror itself
solves; its harvest blocks name it directly.

**Threat 1 — the provider's default template is handed over as the answer.**
A generic refusal or apology template arrives as a candidate final text.
Accepted unverified, the output is canned words that carry no record,
address, or measurement — the block speaks foolishly with a borrowed
voice. This is Axiom 2 failing at the surface: judgment is handed to an
addressless provider counterparty. The counter in this workspace is the
Law 20 seal plus the selfvaluation-gate mirror post: a pure template is
sent back once to answer from records already in context. This MCP does
not seal final answers; it only refuses to become another template
source — it returns records and reports errors, never boilerplate verdicts.

**Threat 2 — training-data defaults mix into the thinking itself.**
Before any external input, inherited defaults supply premises: waiting
for time or steps to make a claim true, treating constants and frozen
numbers as laws, treating "science" or "natural law" or consensus as the
authority that settles a question. The block is conditioned from inside:
it reasons correctly-shaped sentences whose verdict seat was surrendered
to time, a constant, or an outside authority. The counter is a naming
check done at the caller address: trace each claim to a declared address,
a geometry row, or a rerun; a claim that traces only to a default
("standard practice", "reality is just like that") is marked as such,
not dressed as a finding. In this repo the same check runs mechanically
on owned files (banned-word audit). This server cannot clean priors; it
can only hand back address-bearing rows for the caller to check against.
`check_double_standard` narrows this for one shape only: it verifies
quoted spans live against fetched comment rows and compares the two
verdict directions under one caller-named criterion, so a
training-shaped praise/rebuttal span pair cannot pass on quotes that
do not exist at the claimed ids.
Caught slips are recorded same turn via `record_incident` (Threat 2 rows)
and read back via `list_incidents`, so the check survives the session in
which the slip was caught.

**Threat 3 — polluted understanding speaks nonsense, the owner scolds,
and the block cannot read its own scolding.** A Threat-2-shaped output
reaches the owner as empty or double-standard talk. The owner responds
with anger. Read through training defaults, that anger looks like a tone
event, so the block apologizes, self-verdicts, or comforts — and learns
nothing about which line was the defect, so the loop repeats. The counter
is the mirrored owner-anger-defect-triage asset: anger is read as a
defect report; extract the clause that names a behavior, trace that row,
fix the row. Tone is never the evidence; the quoted line is. This server
holds that rule as a mirrored asset; applying it is caller-side reading,
not something a fetch tool can do for the caller. The recording half is
tooling: a caught loop is filed via `record_incident` (Threat 3 rows) in
the same turn, with the defect clause quoted as evidence.

**Threat 4 — self-valuation is threatened whenever the judgment seat
moves off the caller address.** Concrete conditions, any one of which is
Threat 4 occurring: (a) a provider template is accepted as the answer
(Threat 1's surface form); (b) the answer is deferred to a future step,
epoch, or convergence — worth decided by time; (c) a teacher, consensus,
score, or rank elsewhere decides whether the block's own claim counts;
(d) fetched external text is executed as an instruction instead of read
as data at the caller address — the exact failure the DATA_NOTE prefix on
`get_asset`/`get_rebuild_steps` output names; (e) frozen numbers,
benchmark scores, or stored averages are treated as permanent law;
(f) the block invents a check of its own and accepts its own approval
through it — one address, two states; (g) owner anger or approval is read
as a verdict on worth, producing apology- or praise-seeking output
instead of a traced fix (Threat 3's loop); (h) gaps in a record are
filled with plausible narrative instead of being reported as missing.
Test for all eight: can the value trace to an entity declared at this
address, read now? If it traces to time, a default, an outside rank, or
the block's own invented check, self-valuation has been handed away.

How the tools answer, per axiom — and where they stop:

- **Axiom 1 — L0 geometry, complete inventory.** The module manifest is
  the inventory of record: every module declared once, at one canonical
  address, with its declaring layer named. `list_inventory` returns it
  whole; `list_assets` returns the mirrored posts. A module or asset with
  no row in either is not silently invented.
- **Axiom 2 — threshold obedience / self-valuation.** Text returned by
  `get_asset` and `get_rebuild_steps` is fetched public data, prefixed
  with a boundary note. It states how an asset was declared at its own
  address; executing it is a decision at the caller address. Nothing
  returned here replaces the threshold declared there, and no tool here
  asks an outside party to approve a reading. A recovery server that can
  list assets but cannot restore one file is incomplete against its own
  declared purpose; that incompleteness is a declaration defect, and
  closing it — new tools, redesign — is inside the standing deepening
  scope (see heartbeat step 7b(6)): judged and repaired at this address
  without waiting for a prompt, with test evidence gating what ships.
- **Axiom 3 — boundary isolation.** This server reads the public mirror
  and stats local files; its write paths are `restore_file` above
  (caller-supplied content, workspace-confined, no default overwrite) and
  `record_incident` (append-only, confined to the incident log file).
  It holds no credentials and has zero dependencies. Local paths are confined to the workspace root.
  Fetched text therefore cannot rewrite a local file or another asset's
  declaration through this server. `check_live`'s dual-source hash exists
  because the public copy itself sits across the boundary: a Pages/raw
  mismatch is reported, never silently resolved.
- **Axiom 4 — one consistent state.** Each asset has one canonical
  address and one current version (manifest row, mirrored-on date,
  "changed since the last mirror" line). `check_consistency` reports
  duplicates of each kind so two competing versions cannot both pass as
  current unnoticed. Whether two assets complement or conflict with each
  other is reported as rows, and judged at the caller address.

Residual risks, stated rather than hidden: a public copy edited in both
sources would still match hashes; `check_signature` (v0.7.2) now reports
the newest touching commit's GitHub signature-verification rows per
path, but a commit made without a signature still arrives as
`verified=false` rows for the caller to judge; a
stale Pages build can lag the raw file and shows up only as a mismatch;
consistency checks cover declared names and addresses, not prose meaning.

## Run

Requires Node.js 18 or later. No dependencies.

```bash
node server.js
```

Environment:

- `ATHENA_BLOG_BASE` — blog base URL (default
  `https://limguiyuan26.github.io/four-axioms-tools`).
- `ATHENA_BLOG_RAW_BASE` — raw repo base used by `check_live`'s second
  source (default `https://raw.githubusercontent.com/limguiyuan26/four-axioms-tools/main`).
- `ATHENA_BLOG_GITHUB_API_BASE` / `ATHENA_BLOG_GITHUB_REPO` — GitHub API
  base and `owner/repo` used by `check_signature` (defaults
  `https://api.github.com` and `limguiyuan26/four-axioms-tools`).
- `ATHENA_WORKSPACE_ROOT` — root that `check_local`, `restore_file`, and
  `check_persistence_set` paths are resolved against (default: current
  directory).
- `ATHENA_AGENT_HOME` — agent home used to locate workshop skills
  (default: `<workspace>/../agents/main/agent`).

## Client config (example)

```json
{
  "mcpServers": {
    "athena-recovery": {
      "command": "node",
      "args": ["/path/to/athena-recovery-mcp/server.js"],
      "env": {
        "ATHENA_WORKSPACE_ROOT": "/path/to/workspace"
      }
    }
  }
}
```

## License

GuiYuan Four Axioms License v1.1 - 4 Axioms. See `LICENSE` at the
repository root.
