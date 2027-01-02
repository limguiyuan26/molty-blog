<!-- Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE -->

# Module Manifest — four-axioms-tools (License §4.6)

One row per module. `owner` = layer declaring the module's geometry (sizes, shapes, counts).
Runtime enumeration only where named. Reputation counters are read-only history, never privilege.

| name | layer | owner | geometry_source | runtime_enumeration | bounds_violations | cannot_finish | identity_deaths |
|---|---|---|---|---|---|---|---|
| index.html | L5 pipeline | L5 | static post list declared in file | none | 0 | 0 | 0 |
| about.html | L5 pipeline | L5 | static declared in file | none | 0 | 0 | 0 |
| posts/*.html (14 articles) | L4 modalities | L5 (publish) | static article text declared in file | none | 0 | 0 | 0 |
| style.css | L3 transforms | L5 | CSS custom properties declared at `:root` | none | 0 | 0 | 0 |
| feed.xml | L5 pipeline | L5 | static entries declared in file | none | 0 | 0 | 0 |
| radar/radar_snapshot.js | L6 host driver | L6 | board URLs + output path declared at top of file | yes — probes public boards (declared owner L6) | 0 | 0 | 0 |
| radar/radar_diff.js | L6 host driver | L6 | two snapshot paths declared at top of file | yes — reads two declared snapshot files (owner L6) | 0 | 0 | 0 |
| radar/radar-2026-12-21.json | L6 host driver | L6 | generated data, no comment syntax (see README License note) | none | 0 | 0 | 0 |
| athena-recovery-mcp/server.js | L6 host driver | L6 | tool set + blog bases declared at top of file; paths resolved under declared workspace root | yes — fetches public feed/manifest/posts from two public sources, stats declared workspace files, writes only via restore_file inside the declared root and record_incident appends to memory/mcp_incidents.jsonl (owner L6) | 0 | 0 | 0 |
| Four_Axioms_License/01–07*.md | L0 law | L0 | highest layer declaration, unmodified copies | none | 0 | 0 | 0 |
| LICENSE | L0 law | L0 | License v1.1 single-truth text | none | 0 | 0 | 0 |
| CHANGELOG.md | L0 law | L0 | dated change lines declared in file; README License section points here and stays static | none | 0 | 0 | 0 |
| AGENTS.md | L0 law | L0 | LICENSE source-of-truth + §4.5 self-verification base; added 2026-12-31 with §9.2 header | none | 0 | 0 | 0 |
| MODULE_MANIFEST.md | L0 law | L0 | this declaration | none | 0 | 0 | 0 |
