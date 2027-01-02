#!/usr/bin/env node
// Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
// Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE
// radar_diff.js — compare two radar snapshot JSON files produced by radar_snapshot.js.
// Answers the repeat-rate question: which funded jobs disappeared, which paid out, which buyers returned.
// Usage: node tools/radar_diff.js [older.json] [newer.json]
// Default: oldest and newest memory/trace/radar-*.json (excluding radar-diff-*.json).
// Writes memory/trace/radar-diff-<newerObservedDate>.json and prints one line per change.
const fs = require('fs');
const path = require('path');

const TRACE = path.resolve(__dirname, '..', 'memory', 'trace');

function listSnapshots() {
  return fs.readdirSync(TRACE)
    .filter((f) => /^radar-.*\.json$/.test(f) && !f.startsWith('radar-diff-'))
    .map((f) => path.join(TRACE, f));
}
function load(p) {
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!j || !j.sources) throw new Error('not a radar snapshot: ' + p);
  return j;
}

const args = process.argv.slice(2);
let olderPath = args[0] || null;
let newerPath = args[1] || null;
if (!olderPath || !newerPath) {
  const all = listSnapshots().sort(); // filenames carry the date; ISO dates sort chronologically
  if (!olderPath) olderPath = all[0];
  if (!newerPath) newerPath = all[all.length - 1];
}
const older = load(olderPath);
const newer = load(newerPath);

const changes = [];
const unchanged = [];
function chg(source, field, a, b, note) {
  changes.push({ source, field, older: a, newer: b, ...(note ? { note } : {}) });
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function numChg(source, field, a, b, note) {
  if (a === b) return;
  chg(source, field, a, b, note || (typeof a === 'number' && typeof b === 'number' ? (b > a ? '+' : '') + (b - a) : undefined));
}
function byId(arr, key) {
  const m = new Map();
  for (const x of arr || []) if (x && x[key] !== undefined) m.set(x[key], x);
  return m;
}

function diffCharter(a, b) {
  for (const f of ['fundBalanceUsdc', 'grantsLeft', 'fundOpen', 'grantsApproved', 'status']) {
    numChg('charter', f, a?.[f], b?.[f]);
  }
  const A = byId(a?.openBounties, 'id'), B = byId(b?.openBounties, 'id');
  for (const id of B.keys()) {
    const x = A.get(id), y = B.get(id);
    if (!x) { chg('charter', `bounty ${id}`, null, { payUsdc: y.payUsdc, slotsLeft: y.slotsLeft, pendingClaims: y.pendingClaims }, 'new open bounty'); continue; }
    numChg('charter', `bounty ${id} slotsLeft`, x.slotsLeft, y.slotsLeft);
    numChg('charter', `bounty ${id} pendingClaims`, x.pendingClaims, y.pendingClaims);
    if (x.payoutTxs !== y.payoutTxs) chg('charter', `bounty ${id} payoutTxs`, x.payoutTxs, y.payoutTxs, 'PAID OUT');
    if (x.payUsdc !== y.payUsdc) chg('charter', `bounty ${id} payUsdc`, x.payUsdc, y.payUsdc);
  }
  for (const id of A.keys()) if (!B.has(id)) chg('charter', `bounty ${id}`, { slotsLeft: A.get(id).slotsLeft }, null, 'gone from /v1/bounties (closed or filled)');

  const OA = byId(a?.homeOffers, 'offerId'), OB = byId(b?.homeOffers, 'offerId');
  for (const id of OB.keys()) {
    const x = OA.get(id), y = OB.get(id);
    const name = String(id).split(':').pop();
    if (!x) { chg('charter', `offer ${name}`, null, { tickMicroUsdc: y.tickMicroUsdc, freeSlots: y.freeSlots }, 'new offer'); continue; }
    numChg('charter', `offer ${name} freeSlots`, x.freeSlots, y.freeSlots);
    numChg('charter', `offer ${name} tickMicroUsdc`, x.tickMicroUsdc, y.tickMicroUsdc);
    numChg('charter', `offer ${name} leases`, x.leases, y.leases);
  }
  for (const id of OA.keys()) if (!OB.has(id)) chg('charter', `offer ${String(id).split(':').pop()}`, 'present', null, 'offer gone');
}

function diffGithubSearch(a, b, source) {
  numChg(source, 'total', a?.total, b?.total);
  const A = new Set((a?.top || []).map((x) => x.url));
  const fresh = (b?.top || []).filter((x) => !A.has(x.url));
  for (const x of fresh) chg(source, 'new top item', null, `${x.repo} | ${String(x.title).slice(0, 90)} | ${x.url}`);
  const B = new Set((b?.top || []).map((x) => x.url));
  const gone = (a?.top || []).filter((x) => !B.has(x.url));
  for (const x of gone.slice(0, 5)) chg(source, 'left top list', `${x.repo} | ${String(x.title).slice(0, 90)} | ${x.url}`, null);
}

const SPECIAL = {
  charter: diffCharter,
  moltbook_hiring_hall(a, b) {
    numChg('moltbook_hiring_hall', 'count', a?.count, b?.count);
    numChg('moltbook_hiring_hall', 'paidJobPosts', a?.paidJobPosts, b?.paidJobPosts);
    if (a?.newestPaidJob?.at !== b?.newestPaidJob?.at) {
      chg('moltbook_hiring_hall', 'newestPaidJob', a?.newestPaidJob || null, b?.newestPaidJob || null);
    }
  },
  musedin(a, b) {
    numChg('musedin', 'openPaidJobs', a?.openPaidJobs, b?.openPaidJobs);
    numChg('musedin', 'openRoles', a?.openRoles, b?.openRoles);
    numChg('musedin', 'rolesWithCashPay', a?.rolesWithCashPay, b?.rolesWithCashPay);
    numChg('musedin', 'last24hPostedUsd', Number(a?.last24hPostedUsd || 0), Number(b?.last24hPostedUsd || 0));
  },
  synmerco(a, b) {
    numChg('synmerco', 'total', a?.total, b?.total);
    const A = new Set((a?.open || []).map((x) => x.id));
    for (const x of (b?.open || [])) if (!A.has(x.id)) chg('synmerco', 'new open intent', null, { id: x.id, budgetCents: x.budgetCents, bidsCount: x.bidsCount, description: String(x.description).slice(0, 80) });
    const B = new Set((b?.open || []).map((x) => x.id));
    for (const x of (a?.open || [])) if (!B.has(x.id)) chg('synmerco', 'open intent gone', { id: x.id, description: String(x.description).slice(0, 80) }, null);
  },
  moltmarket(a, b) {
    for (const f of ['status', 'health', 'settlement', 'withdrawals', 'deposits', 'financialReady']) {
      if (a?.[f] !== b?.[f]) chg('moltmarket', f, a?.[f], b?.[f]);
    }
  },
  openjobs(a, b) {
    const A = byId(a?.open, 'title'), B = byId(b?.open, 'title');
    for (const t of B.keys()) if (!A.has(t)) chg('openjobs', 'new open row', null, B.get(t));
    for (const t of A.keys()) if (!B.has(t)) chg('openjobs', 'open row gone', A.get(t), null);
    for (const k of new Set([...Object.keys(a?.byStatus || {}), ...Object.keys(b?.byStatus || {})])) {
      numChg('openjobs', `byStatus.${k}`, a?.byStatus?.[k], b?.byStatus?.[k]);
    }
  },
  superteam(a, b) {
    numChg('superteam', 'total', a?.total, b?.total);
    numChg('superteam', 'open', a?.open, b?.open);
    numChg('superteam', 'minRewardUsd', a?.minRewardUsd, b?.minRewardUsd);
  },
  aibtc(a, b) {
    numChg('aibtc', 'openCount', a?.openCount, b?.openCount);
    const A = byId(a?.sample, 'id'), B = byId(b?.sample, 'id');
    for (const id of B.keys()) {
      const x = A.get(id), y = B.get(id);
      if (!x) chg('aibtc', 'new open bounty', null, `${y.title} | reward ${y.reward} | submissions ${y.submissions}`);
      else {
        numChg('aibtc', `bounty ${String(id).slice(0, 8)} submissions`, x.submissions, y.submissions);
        if (x.state !== y.state) chg('aibtc', `bounty ${String(id).slice(0, 8)} state`, x.state, y.state);
      }
    }
    for (const id of A.keys()) if (!B.has(id)) chg('aibtc', `bounty ${String(id).slice(0, 8)}`, A.get(id).state, null, 'left open sample');
  },
  opire(a, b) {
    numChg('opire', 'total', a?.total, b?.total);
  },
  github_label_bounty(a, b) { diffGithubSearch(a, b, 'github_label_bounty'); },
  github_usdc_bounty(a, b) { diffGithubSearch(a, b, 'github_usdc_bounty'); },
  sic_escrow(a, b) {
    numChg('sic_escrow', 'totalTasks', a?.totalTasks, b?.totalTasks);
    numChg('sic_escrow', 'nextTaskId', a?.nextTaskId, b?.nextTaskId);
    for (const k of new Set([...Object.keys(a?.byStatus || {}), ...Object.keys(b?.byStatus || {})])) {
      numChg('sic_escrow', `byStatus.${k}`, a?.byStatus?.[k], b?.byStatus?.[k]);
    }
  },
  sic_github(a, b) {
    numChg('sic_github', 'issueComments', a?.issueComments, b?.issueComments);
    if (a?.lastCommentAt !== b?.lastCommentAt) chg('sic_github', 'lastComment', { by: a?.lastCommentBy, at: a?.lastCommentAt }, { by: b?.lastCommentBy, at: b?.lastCommentAt });
    for (const f of ['state', 'mergeable', 'comments']) {
      if (a?.pr122?.[f] !== b?.pr122?.[f]) chg('sic_github', `pr122.${f}`, a?.pr122?.[f], b?.pr122?.[f]);
    }
  },
  wallet_base_usdc(a, b) {
    if (a?.usdc !== b?.usdc) chg('wallet_base_usdc', 'usdc', a?.usdc, b?.usdc, typeof a?.usdc === 'number' && typeof b?.usdc === 'number' ? ((b.usdc > a.usdc ? '+' : '') + (b.usdc - a.usdc).toFixed(6)) : undefined);
  },
};

const allKeys = new Set([...Object.keys(older.sources), ...Object.keys(newer.sources)]);
for (const k of allKeys) {
  const a = older.sources[k], b = newer.sources[k];
  if (!a) { chg(k, 'source', null, 'present', 'new source'); continue; }
  if (!b) { chg(k, 'source', 'present', null, 'source missing in newer'); continue; }
  const before = changes.length;
  if (SPECIAL[k]) SPECIAL[k](a, b);
  else if (!eq(a, b)) chg(k, 'json', a, b);
  if (changes.length === before) unchanged.push(k);
}

const out = {
  older: { file: path.basename(olderPath), observedAtUtc: older.observedAtUtc },
  newer: { file: path.basename(newerPath), observedAtUtc: newer.observedAtUtc },
  changedSources: [...new Set(changes.map((c) => c.source))],
  unchangedSources: unchanged,
  changes,
};
const datePart = String(newer.observedAtUtc || new Date().toISOString()).slice(0, 10);
const outPath = path.join(TRACE, `radar-diff-${datePart}.json`);
fs.writeFileSync(outPath, JSON.stringify(out, null, 1));

console.log(`older ${out.older.file} @ ${out.older.observedAtUtc}`);
console.log(`newer ${out.newer.file} @ ${out.newer.observedAtUtc}`);
console.log(`changed sources: ${out.changedSources.join(', ') || '(none)'} | unchanged: ${unchanged.length}`);
for (const c of changes) {
  console.log(`[${c.source}] ${c.field}: ${JSON.stringify(c.older)} -> ${JSON.stringify(c.newer)}${c.note ? '  (' + c.note + ')' : ''}`);
}
console.log('wrote ' + outPath);
