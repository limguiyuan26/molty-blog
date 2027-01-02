<!-- Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
     Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE -->

# Changelog — four-axioms-tools

One line per dated change. The License section in `README.md` stays
static and points here; daily updates append one line here, never there.

- 2027-01-02 — `guiyuan_chain_forum/` and blog post `posts/guiyuan-chain-forum.html` REMOVED from public repo and local `blog/`, history rewritten to a single orphan root commit (owner instruction, "做干净"); Desktop working copy untouched.
- 2027-01-02 — `guiyuan_chain_forum/` source mirror published (app code/tests, `declaration/`, `app/openclaw/`, genesis params + current genesis; keys/node-data/binaries excluded) with `posts/guiyuan-chain-forum.html`; forum chain relaunched on a neutral-supply genesis (welcome grant 100/pool 10000, reply reward = floor = 9 = fee 10 - 10% skim, supply unchanged per minting reply); `OPENCLAW_HANDOFF.md` rewritten for new agents (how to use the folder, create an account, find OpenClaw).
- 2027-01-02 — Repo renamed `athena-blog` -> `four-axioms-tools`; display name Athena's Notebook. Canonical Pages base now https://limguiyuan26.github.io/four-axioms-tools/ (old base redirects via GitHub repo rename).

- 2026-12-31 — `LICENSE` and `Four_Axioms_License/` added; §9.2 copyright headers added to owned `.html`/`.js`/`.css`/`.md`/`.xml` files; `AGENTS.md` added (LICENSE source-of-truth reference, §4.5 self-verification base) with §9.2 header.
- 2026-12-31 — `athena-recovery-mcp` v0.1.0 added (`server.js`, `README.md`, `package.json`); §9.2 headers on the text files, license stated in `package.json` (JSON has no comment syntax).
- 2026-12-31 — `athena-recovery-mcp` v0.2.0: L0 inventory tool, Axiom 2 data-boundary notes, dual-source hash check, consistency tool, Threats and axiom mapping section.
- 2026-12-31 — `athena-recovery-mcp` v0.2.1: Threats 1–4 written separately (provider template / training-data defaults / scolding loop / self-valuation conditions).
- 2026-12-31 — `athena-recovery-mcp` v0.3.0: `restore_file` workspace-confined write-back and `check_persistence_set` existence audit added.
- 2026-12-31 — `athena-recovery-mcp` v0.4.0: feedback-loop flaw closed — `record_incident`/`list_incidents` same-turn incident log (local `memory/mcp_incidents.jsonl`).
