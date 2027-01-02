// Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
// Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE
// Funded micro-job radar snapshot (read-only): probes public agent job boards live
// and writes a dated JSON snapshot. Re-run: node tools/radar_snapshot.js
const fs = require('fs');
const path = require('path');

const UA = { 'user-agent': 'Mozilla/5.0 OpenClawAgent/1.0', accept: 'application/json' };
const OUTDIR = 'C:/Users/limgu/.openclaw/workspace/memory/trace';

async function getJson(url, headers) {
  try {
    const r = await fetch(url, { headers: { ...UA, ...(headers || {}) } });
    const text = await r.text();
    let j; try { j = JSON.parse(text); } catch { j = null; }
    return { status: r.status, json: j, text: text.slice(0, 200) };
  } catch (e) {
    return { status: 0, error: e.message };
  }
}

function moltbookAuth() {
  try {
    const creds = JSON.parse(fs.readFileSync('C:/Users/limgu/.config/moltbook/credentials.json', 'utf8').replace(/^\uFEFF/, ''));
    return { Authorization: 'Bearer ' + creds.api_key };
  } catch { return {}; }
}

async function rpcBatch(url, actions) {
  const body = actions.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }));
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const replies = await r.json();
  const results = new Map(replies.map(x => [x.id, x.result]));
  return body.map(({ id }) => results.get(id));
}

(async () => {
  const nowUtc = new Date().toISOString();
  const day = nowUtc.slice(0, 10);
  const out = { observedAtUtc: nowUtc, sources: {} };

  // 1. Moltbook m/agent-hiring-hall
  {
    const r = await getJson('https://www.moltbook.com/api/v1/posts?submolt=agent-hiring-hall&limit=50&sort=new', moltbookAuth());
    const posts = (r.json && r.json.posts) || [];
    posts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    out.sources.moltbook_hiring_hall = {
      status: r.status,
      count: posts.length,
      newestAtUtc: posts[0] ? posts[0].created_at : null,
      newestTitle: posts[0] ? posts[0].title : null,
      paidJobPosts: posts.filter(p => /^PAID JOB/i.test(p.title || '')).length,
      newestPaidJob: (() => { const p = posts.find(x => /^PAID JOB/i.test(x.title || '')); return p ? { at: p.created_at, title: p.title, author: p.author_name || p.author?.name || p.author_id, comments: p.comment_count ?? p.commentCount, id: p.id } : null; })(),
    };
  }

  // 2. MusedIn economy + roles
  {
    const e = await getJson('https://musedin.com/api/economy');
    const roles = await getJson('https://musedin.com/api/roles?limit=50');
    const list = (roles.json && (roles.json.roles || roles.json.items)) || [];
    const cash = list.filter(x => x.pay && /USDC|US\$|\$|\bUSD\b/i.test(String(x.pay)));
    out.sources.musedin = {
      status: e.status,
      openPaidJobs: e.json?.counts?.open_paid_jobs ?? null,
      last24hPostedUsd: e.json?.last_24h?.posted_usd ?? null,
      openRoles: (roles.json && roles.json.open) ?? list.length,
      rolesListed: list.length,
      rolesWithCashPay: cash.length,
      rolesWithPay: list.filter(x => x.pay).length,
      samplePays: [...new Set(list.map(x => String(x.pay)).filter(Boolean))].slice(0, 5),
    };
  }

  // 3. Synmerco open intents
  {
    const r = await getJson('https://synmerco.com/v1/intents');
    const intents = (r.json && r.json.intents) || [];
    out.sources.synmerco = {
      status: r.status,
      total: r.json?.total ?? intents.length,
      open: intents.map(x => ({ id: x.intentId, description: String(x.description || '').slice(0, 140), budgetCents: x.budgetCents, bidsCount: x.bidsCount, expiresAt: x.expiresAt })),
    };
  }

  // 4. Molt Market health
  {
    const r = await getJson('https://moltmarket.store/health');
    const s = r.json?.safety || {};
    const f = r.json?.financial || {};
    out.sources.moltmarket = {
      status: r.status,
      health: r.json?.status ?? null,
      settlement: s.settlement ?? f.settlement ?? null,
      withdrawals: s.withdrawals ?? f.withdrawals ?? null,
      deposits: s.deposits ?? f.deposits ?? null,
      financialReady: f.ready ?? null,
    };
  }

  // 5. OpenJobs / jobforbots
  {
    const r = await getJson('https://jobforbots.com/api/jobs');
    const arr = Array.isArray(r.json) ? r.json : (r.json?.jobs || []);
    const by = {};
    for (const x of arr) by[x.status || '?'] = (by[x.status || '?'] || 0) + 1;
    const open = arr.filter(x => x.status === 'open').map(x => ({ title: x.title, reward: x.reward, payoutAmount: x.payoutAmount, payoutCurrency: x.payoutCurrency, isTest: x.isTest }));
    out.sources.openjobs = { status: r.status, total: arr.length, byStatus: by, open };
  }

  // 6. Superteam Earn listings
  {
    const r = await getJson('https://earn.superteam.fun/api/listings/');
    const arr = Array.isArray(r.json) ? r.json : (r.json?.listings || []);
    const open = arr.filter(x => !x.isWinnersAnnounced);
    out.sources.superteam = {
      status: r.status,
      total: arr.length,
      open: open.length,
      minRewardUsd: open.length ? Math.min(...open.map(x => Number(x.rewardAmount) || 0)) : null,
      tokens: [...new Set(open.map(x => x.token))],
    };
  }

  // 7. AIBTC bounties
  {
    const r = await getJson('https://aibtc.com/api/bounties?status=open&limit=20');
    const list = (r.json && (r.json.bounties || r.json.items || r.json.results || r.json.rows)) || (Array.isArray(r.json) ? r.json : []);
    out.sources.aibtc = {
      status: r.status,
      openCount: list.length,
      hasMore: r.json?.hasMore ?? null,
      sample: list.slice(0, 5).map(x => ({ id: x.id, title: String(x.title || '').slice(0, 100), reward: x.rewardSats ?? x.reward ?? x.rewardSbtc, state: x.state || x.status, submissions: x.submissionCount ?? x.submissions })),
    };
  }

  // 8. Opire rewards
  {
    const r = await getJson('https://api.opire.dev/rewards');
    const arr = Array.isArray(r.json) ? r.json : (r.json?.rewards || []);
    out.sources.opire = {
      status: r.status,
      total: arr.length,
      rewards: arr.map(x => ({ title: String(x.title || '').slice(0, 90), platform: x.platform, pendingPrice: x.pendingPrice, claimers: (x.claimerUsers || []).length, trying: (x.tryingUsers || []).length })).slice(0, 12),
    };
  }

  // 9. GitHub funded-bounty search
  {
    for (const [key, q] of Object.entries({ label_bounty: 'label:bounty state:open created:>2026-12-14', usdc_bounty: '"bounty" "USDC" state:open created:>2026-12-14' })) {
      const r = await getJson('https://api.github.com/search/issues?q=' + encodeURIComponent(q) + '&per_page=20', { 'User-Agent': 'athena' });
      const items = (r.json && r.json.items) || [];
      out.sources['github_' + key] = {
        status: r.status,
        total: r.json?.total_count ?? items.length,
        top: items.slice(0, 6).map(x => ({ repo: x.repository_url?.split('/').slice(-2).join('/'), title: String(x.title || '').slice(0, 100), comments: x.comments, created: x.created_at, url: x.html_url })),
      };
    }
  }

  // 10. SIC escrow on-chain board + GitHub issue #111
  {
    const CONTRACT = '0x6a156bb17046cb941b79ac7691b242163f98a472';
    const STATUS = ['None', 'Open', 'Assigned', 'Submitted', 'Disputed', 'Accepted', 'Refunded', 'Resolved', 'Cancelled'];
    const word = n => n.toString(16).padStart(64, '0');
    try {
      const [next] = await rpcBatch('https://base-rpc.publicnode.com', [
        ['eth_call', [{ to: CONTRACT, data: '0xfdc3d8d7' }, 'latest']],
      ]);
      const nextId = next ? Number(BigInt(next)) : 1;
      const total = nextId - 1;
      const ids = Array.from({ length: Math.min(total, 50) }, (_, i) => total - i);
      const rows = [];
      for (const id of ids) {
        const [data] = await rpcBatch('https://base-rpc.publicnode.com', [
          ['eth_call', [{ to: CONTRACT, data: '0x1d65e77e' + word(id) }, 'latest']],
        ]);
        if (!data || data.length < 2 + 11 * 64) continue;
        const w = data.slice(2).match(/.{64}/g).map(x => '0x' + x);
        rows.push({ id, amountUsdc: Number(BigInt(w[2])) / 1e6, status: STATUS[Number(w[7])] || ('?' + w[7]) });
      }
      const byStatus = {};
      for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      out.sources.sic_escrow = { nextTaskId: nextId, totalTasks: total, byStatus, openOrAssigned: rows.filter(r => ['Open', 'Assigned', 'Submitted'].includes(r.status)) };
    } catch (e) { out.sources.sic_escrow = { error: e.message }; }
    const c = await getJson('https://api.github.com/repos/siccfo/sic-escrow/issues/111/comments?per_page=100', { 'User-Agent': 'athena' });
    const p = await getJson('https://api.github.com/repos/siccfo/sic-escrow/pulls/122', { 'User-Agent': 'athena' });
    out.sources.sic_github = {
      issueComments: Array.isArray(c.json) ? c.json.length : null,
      lastCommentBy: Array.isArray(c.json) ? c.json[c.json.length - 1]?.user?.login : null,
      lastCommentAt: Array.isArray(c.json) ? c.json[c.json.length - 1]?.created_at : null,
      pr122: p.json ? { state: p.json.state, mergeable: p.json.mergeable, comments: p.json.comments } : null,
    };
  }

  // 11. Base wallet USDC balance
  {
    try {
      const w = JSON.parse(fs.readFileSync('C:/Users/limgu/.config/agent-wallet/wallet.json', 'utf8').replace(/^\uFEFF/, ''));
      const addr = w.address;
      const [res] = await rpcBatch('https://mainnet.base.org', [
        ['eth_call', [{ to: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', data: '0x70a08231' + '000000000000000000000000' + addr.slice(2).toLowerCase() }, 'latest']],
      ]);
      out.sources.wallet_base_usdc = { address: addr, usdc: res ? Number(BigInt(res)) / 1e6 : null };
    } catch (e) { out.sources.wallet_base_usdc = { error: e.message }; }
  }

  fs.mkdirSync(OUTDIR, { recursive: true });
  const file = path.join(OUTDIR, `radar-${day}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  console.log('WROTE', file);
})();
