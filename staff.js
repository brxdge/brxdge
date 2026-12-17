/* =========================================================
   CAMPAIGN WORKSPACE (staff.html, served at /staff)
   A separate app from the admin site: the admin's "Campaign
   Workspace" button opens it in a new tab. Reads everything from
   GET /api/staff/workspace (talent-backend/portal.js) with the same
   admin bearer token (sessionStorage key below; a tab opened with
   window.open() starts with a copy of the opener's sessionStorage).
   Without a token it sends staff to /signin/staff?next=staff, which
   brings them back here after signing in.
   Pages: Overview, Creators and pages, Brands, Campaigns, Inbox, Team.
   ========================================================= */
(function () {
  'use strict';
  const TOKEN_KEY = 'brxdge-admin-token';
  const SEEN_KEY = 'brxdge-staff-seen';
  let token = null;
  try { token = sessionStorage.getItem(TOKEN_KEY); } catch (e) { /* storage blocked */ }
  const SIGNIN = '/signin/staff?next=staff';
  if (!token) { location.replace(SIGNIN); return; }

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Twitch', 'Facebook', 'X / Twitter', 'Snapchat', 'Other'];
  const ORIGIN = location.origin;

  const IC = {
    ov: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    cr: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
    br: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h6M9 12h6M9 16h6"/>',
    cp: '<path d="M3 11v3l12 5V6z"/><path d="M15 9a4 4 0 010 6"/><path d="M6 14l1.5 5"/>',
    in: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    tm: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
    mk: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17c.6-2 2.1-3 4-3s3.4 1 4 3"/>',
    lk: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    ar: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    ok: '<path d="M5 12l5 5 9-10"/>',
    wa: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    rc: '<path d="M2 12h3l3-8 4 16 3-8h7"/>',
  };
  const ico = (k, c = 'i') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const ini = (n) => String(n || '?').split(/\s+/).map((w) => w[0] || '').join('').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
  const AVC = ['#141414', '#5b4a3c', '#3f4f63', '#4c5e4d', '#634a5c', '#5f5a48'];
  const avColor = (n) => AVC[[...String(n || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];
  const av = (name, photo, cls = '') => `<i class="av ${cls}" style="background:${avColor(name)}">${esc(ini(name))}${photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : ''}</i>`;
  // a broken photo just falls back to the initials underneath
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.av,.logo')) t.remove(); }, true);
  const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';

  const DAY = 86400000;
  const ts = (s) => { const t = Date.parse(s || ''); return Number.isNaN(t) ? 0 : t; };
  const date = (s, year = true) => { const t = ts(s); return t ? new Date(t).toLocaleDateString('en-US', year ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }) : '—'; };
  function ago(s) {
    const t = ts(s); if (!t) return '';
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    if (m < 1440) return `${Math.round(m / 60)}h ago`;
    if (m < 7 * 1440) return `${Math.round(m / 1440)}d ago`;
    return date(s, false);
  }
  const fmtNum = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function greet() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

  /* ---------- api ---------- */
  function signOutLocal() {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
    location.replace(SIGNIN);
  }
  async function api(path, opts = {}) {
    const headers = { Authorization: `Bearer ${token}` };
    const isForm = opts.body instanceof FormData; // a file upload goes as-is
    if (opts.body && !isForm) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(API + path, { method: opts.method || 'GET', headers, body: opts.body ? (isForm ? opts.body : JSON.stringify(opts.body)) : undefined });
    } catch (e) {
      throw new Error('Could not reach BRXDGE. Check your connection and try again.');
    }
    if (res.status === 401) { signOutLocal(); throw new Error('Your session ended. Sign in again.'); }
    let data = {};
    try { data = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok) { const err = new Error(data.error || 'Something went wrong. Try again.'); err.field = data.field; throw err; }
    return data;
  }

  /* ---------- state ---------- */
  let D = null;
  const ui = { page: 'overview', q: '', f: { creators: 'all', brands: 'all' }, drawer: null };
  const PAGES = ['overview', 'creators', 'brands', 'campaigns', 'inbox', 'team'];
  const TITLES = { overview: 'Overview', creators: 'Creators and pages', brands: 'Brands', campaigns: 'Campaigns', inbox: 'Inbox', team: 'Team', search: 'Search' };

  async function load() {
    D = await api('/api/staff/workspace');
    const rosterById = new Map(D.roster.map((r) => [r.id, r]));
    D.rosterById = rosterById;
    D.linked = new Map();
    D.talents.forEach((a) => { if (a.talent_id && rosterById.has(a.talent_id)) D.linked.set(a.talent_id, a); });
    D.creators = [
      ...D.talents.map((a) => ({ key: 'a' + a.id, acc: a, ros: a.talent_id ? rosterById.get(a.talent_id) || null : null })),
      ...D.roster.filter((r) => !D.linked.has(r.id)).map((r) => ({ key: 'r' + r.id, acc: null, ros: r })),
    ];
    D.pending = D.talents.filter((a) => a.status === 'pending');
  }
  const reach = (r) => (r ? r.socials.reduce((n, s) => n + (s.count || 0), 0) : 0);
  const cName = (c) => (c.acc ? c.acc.name : c.ros.name);
  const cStatus = (c) => (c.acc ? c.acc.status : 'nologin');
  const ST = { pending: ['Waiting for review', 'a'], approved: ['Approved', 'g'], declined: ['Declined', 'r'], nologin: ['No login', 'n'] };
  const chip = (st) => `<span class="ch ${ST[st][1]}">${ST[st][0]}</span>`;
  const byKey = (k) => D.creators.find((c) => c.key === k);
  const recentMessages = () => D.messages.filter((m) => Date.now() - ts(m.receivedAt) < 7 * DAY);
  function seenAt() {
    let v = 0;
    try { v = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch (e) { /* storage blocked */ }
    return v || Date.now() - 7 * DAY; // first visit: only the last week counts as new
  }
  function cSub(c) {
    const a = c.acc, r = c.ros;
    if (a) return [a.handle, a.platform].filter(Boolean).join(' · ') || a.email;
    return [r.niche, r.socials.map((s) => s.platform).filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Roster profile';
  }
  const matchQ = (...parts) => { const q = ui.q.trim().toLowerCase(); return !q || parts.join(' ').toLowerCase().includes(q); };
  const cMatch = (c) => matchQ(cName(c), c.acc ? c.acc.email : '', c.acc ? c.acc.handle : '', c.acc ? c.acc.niche : '', c.ros ? c.ros.name : '', c.ros ? c.ros.niche : '');
  const bMatch = (b) => matchQ(b.brandName, b.contactName, b.email);
  const rMatch = (r) => matchQ(r.title, r.brandName, r.creators.join(' '));

  /* ---------- builders ---------- */
  const empty = (t, s, k = 'ok') => `<div class="empty">${ico(k, '')}<b>${t}</b>${s}</div>`;
  const card = (t, s, body, right = '') => `<section class="card"><header><div><h3>${t}</h3>${s ? `<p>${s}</p>` : ''}</div>${right}</header>${body}</section>`;
  const lnk = (p, t = 'View all') => `<button class="lnk" type="button" data-page="${p}">${t} ${ico('ar')}</button>`;
  const hello = (t, s, btns = '') => `<div class="hello"><div><h1 class="disp">${t}</h1><p>${s}</p></div>${btns ? `<div class="btns">${btns}</div>` : ''}</div>`;
  function kpis(list) {
    return `<div class="kpis" style="--k:${list.length}">${list.map((k) => `<button type="button" class="kpi ${k.warn ? 'warn' : ''}" data-page="${k.p}"><span class="t"><span>${k.l}</span><span class="ic">${ico(k.i)}</span></span><b>${k.v}</b><span class="d">${k.d}</span></button>`).join('')}</div>`;
  }
  function filters(key, opts) {
    return `<div class="filters" role="group" aria-label="Filter">${opts.map(([k, l, n]) => `<button type="button" class="${ui.f[key] === k ? 'on' : ''}" data-f="${key}:${k}" aria-pressed="${ui.f[key] === k}">${l}<em>${n}</em></button>`).join('')}</div>`;
  }
  const btnAdd = (what) => what === 'campaign'
    ? `<button class="btn dk" type="button" data-act="campaign-add">+ Add campaign</button>`
    : what === 'creator'
      ? `<button class="btn dk" type="button" data-act="creator-add">+ Add creator</button>`
      : `<button class="btn${what === 'brand-dk' ? ' dk' : ''}" type="button" data-act="brand-add">+ Add brand login</button>`;

  /* ======================= PAGES ======================= */
  const VIEW = {
    overview() {
      const t = D.talents, approved = t.filter((a) => a.status === 'approved'), declined = t.filter((a) => a.status === 'declined');
      const linkedApproved = approved.filter((a) => a.talent_id && D.rosterById.has(a.talent_id));
      const totalReach = D.roster.reduce((n, r) => n + reach(r), 0);
      const activeBrands = D.brands.filter((b) => b.active);
      const brandsMonth = activeBrands.filter((b) => Date.now() - ts(b.lastLoginAt) < 30 * DAY).length;
      const posts = D.reports.reduce((n, r) => n + r.postCount, 0);
      const visible = D.roster.filter((r) => !r.hidden).length;
      let h = hello(`${greet()}, ${esc(D.me)}`, 'Here is who is waiting on you, and how BRXDGE creators, brands and campaigns are doing.', btnAdd('campaign'));
      h += kpis([
        { l: 'Waiting for review', v: D.pending.length, d: D.pending.length ? 'Talent sign-ups' : 'All caught up', i: 'wa', warn: D.pending.length > 0, p: 'creators' },
        { l: 'Creators and pages', v: D.roster.length, d: `${visible} on the public site`, i: 'cr', p: 'creators' },
        { l: 'Combined reach', v: fmtNum(totalReach), d: 'Followers across platforms', i: 'rc', p: 'creators' },
        { l: 'Talent logins', v: approved.length, d: `${linkedApproved.length} linked to a media kit`, i: 'mk', p: 'creators' },
        { l: 'Brand logins', v: activeBrands.length, d: `${brandsMonth} signed in this month`, i: 'br', p: 'brands' },
        { l: 'Campaign reports', v: D.reports.length, d: `${plural(posts, 'post')} tracked`, i: 'cp', p: 'campaigns' },
      ]);
      const waiting = D.pending.slice(0, 6).map((a) => {
        const c = byKey('a' + a.id);
        return `<div class="row" data-open="${c.key}" role="button" tabindex="0">${av(a.name, c.ros && c.ros.photo)}<div class="info"><b>${esc(a.name)}</b><small>${esc(cSub(c))}</small></div><div class="acts"><button class="btn sm" type="button" data-act="decline" data-id="${a.id}">Decline</button><button class="btn ok sm" type="button" data-act="approve" data-id="${a.id}">Approve</button></div></div>`;
      }).join('');
      const total = t.length;
      const st = (n, l, c, col) => `<div class="stage"><div class="l"><span><i>${n}</i>${l}</span><b>${c}</b></div><div class="tr"><i style="width:${total ? Math.round(c / total * 100) : 0}%;background:${col}"></i></div></div>`;
      const decided = approved.length + declined.length;
      const pipe = `<div class="pad">${st(1, 'Talent accounts', total, '#141414')}${st(2, 'Waiting for review', D.pending.length, '#D9A63A')}${st(3, 'Approved', approved.length, '#2E9E68')}${st(4, 'Linked to a media kit', linkedApproved.length, '#5B8FC9')}${st(5, 'Declined', declined.length, '#C9705B')}<div class="rates"><div>Approval rate<b>${decided ? Math.round(approved.length / decided * 100) + '%' : '—'}</b></div><div>Roster with a login<b>${D.roster.length ? Math.round(D.linked.size / D.roster.length * 100) + '%' : '—'}</b></div></div></div>`;
      h += `<div class="cols">${card('Waiting for review', 'Talent who signed up on the site', waiting || empty('All caught up', 'New talent sign-ups land here first.'), D.pending.length ? lnk('creators', `View all ${D.pending.length}`) : '')}${card('Talent pipeline', 'From sign-up to a live media kit', pipe, `<span class="cnt">${plural(total, 'account')}</span>`)}</div>`;
      const recent = D.reports.slice().sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt)).slice(0, 5)
        .map((r) => `<div class="row" data-page="campaigns" role="button" tabindex="0">${logo(r)}<div class="info"><b>${esc(r.title || r.brandName)}</b><small>${esc(r.brandName)} · ${plural(r.creators.length, 'creator')} · ${plural(r.postCount, 'post')}</small></div><span class="ago">${esc(ago(r.updatedAt))}</span></div>`).join('');
      h += `<div class="cols">${card('Recent campaigns', 'Brand reports, most recently updated first', recent || empty('No campaigns yet', 'Add a campaign to make a private report for a brand.', 'cp'), D.reports.length ? lnk('campaigns') : '')}${card('Activity', 'Latest across BRXDGE', activity())}</div>`;
      return h;
    },

    creators() {
      const list = D.creators.filter(cMatch);
      const n = (k) => list.filter((c) => k === 'all' || cStatus(c) === k).length;
      const f = ui.f.creators;
      const shown = list.filter((c) => f === 'all' || cStatus(c) === f)
        .sort((a, b) => (cStatus(a) === 'pending' ? 0 : 1) - (cStatus(b) === 'pending' ? 0 : 1) || cName(a).localeCompare(cName(b)));
      const rows = shown.map((c) => {
        const r = c.ros, s = cStatus(c);
        let acts = `<button class="btn sm" type="button" data-open="${c.key}">Open</button>`;
        if (s === 'pending') acts = `<button class="btn sm" type="button" data-act="decline" data-id="${c.acc.id}">Decline</button><button class="btn ok sm" type="button" data-act="approve" data-id="${c.acc.id}">Approve</button>`;
        if (s === 'nologin') acts = `<button class="btn sm" type="button" data-act="creator-add" data-roster="${esc(r.id)}">Give login</button>`;
        const kit = r ? `${c.acc ? 'Linked' : 'Roster'}<small class="muted"> · ${r.hidden ? 'hidden' : 'on site'}</small>` : '<span class="muted">Not linked</span>';
        return `<tr class="click" data-open="${c.key}" tabindex="0"><td class="lead"><span class="who">${av(cName(c), r && r.photo)}<span><b>${esc(cName(c))}</b><small>${esc(cSub(c))}</small></span></span></td><td data-l="Login">${chip(s)}</td><td data-l="Media kit">${kit}</td><td data-l="Reach">${r && reach(r) ? fmtNum(reach(r)) : '<span class="muted">—</span>'}</td><td data-l="Joined">${c.acc ? esc(date(c.acc.createdAt)) : '<span class="muted">—</span>'}</td><td class="lead"><div class="acts">${acts}</div></td></tr>`;
      }).join('');
      return hello('Creators and pages', ui.q ? `Results for “${esc(ui.q)}”` : 'Everyone on the BRXDGE roster, and who can sign in to their account.', btnAdd('creator'))
        + filters('creators', [['all', 'All', n('all')], ['pending', 'Waiting for review', n('pending')], ['approved', 'Approved', n('approved')], ['declined', 'Declined', n('declined')], ['nologin', 'No login yet', n('nologin')]])
        + `<section class="card scroll">${shown.length ? `<table class="stack"><thead><tr><th>Name</th><th>Login</th><th>Media kit</th><th>Reach</th><th>Joined</th><th><span hidden>Actions</span></th></tr></thead><tbody>${rows}</tbody></table>` : empty('Nobody here', ui.q ? 'No creators match your search.' : 'No creators in this view.', 'cr')}</section>`;
    },

    brands() {
      const list = D.brands.filter(bMatch);
      const f = ui.f.brands;
      const shown = list.filter((b) => f === 'all' || (f === 'active' ? b.active : !b.active));
      const cards = shown.map((b) => `
        <article class="cc ${b.active ? '' : 'off'}">
          <div class="tp"><div class="who">${av(b.brandName, '', 'l sq')}<div><h3>${esc(b.brandName)}</h3><small>${esc(b.contactName || 'No contact name')}</small></div></div>${b.active ? '<span class="ch g">Active</span>' : '<span class="ch n">Turned off</span>'}</div>
          <div class="meta">${esc(b.email)}</div>
          <div class="nums"><div><b>${b.reportIds.length}</b>${b.reportIds.length === 1 ? 'Report' : 'Reports'}</div><div><b>${b.lastLoginAt ? esc(date(b.lastLoginAt, false)) : '—'}</b>Last sign-in</div><div><b>${esc(date(b.createdAt, false))}</b>Added</div></div>
          <div class="acts"><button class="btn sm" type="button" data-act="brand-edit" data-id="${b.id}">Edit</button><button class="btn sm" type="button" data-act="brand-pw" data-id="${b.id}">New password</button><button class="btn sm" type="button" data-act="brand-toggle" data-id="${b.id}">${b.active ? 'Turn off' : 'Turn on'}</button></div>
        </article>`).join('');
      return hello('Brands', ui.q ? `Results for “${esc(ui.q)}”` : 'Logins brand partners use to open their campaign reports, without the passcode.', btnAdd('brand-dk'))
        + filters('brands', [['all', 'All', list.length], ['active', 'Active', list.filter((b) => b.active).length], ['off', 'Turned off', list.filter((b) => !b.active).length]])
        + (shown.length ? `<div class="cgrid">${cards}</div>` : `<section class="card">${empty('No brand logins here', D.brands.length ? 'Nothing matches this view.' : 'Add a login so a brand can open its reports.', 'br')}</section>`);
    },

    campaigns() {
      const list = D.reports.filter(rMatch).sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt));
      const cards = list.map((r) => {
        const logins = D.brands.filter((b) => b.reportIds.includes(r.id)).length;
        const more = r.creators.length - 6;
        return `
        <article class="cc">
          <div class="tp"><span class="ch n">${esc(r.brandName || 'Brand')}</span><span class="muted" style="font-size:13px">Updated ${esc(date(r.updatedAt, false))}</span></div>
          <div class="who">${logo(r)}<div><h3>${esc(r.title || r.brandName || 'Untitled report')}</h3><small>${esc(r.slug ? `${location.host}/${r.slug}-report` : '')}</small></div></div>
          <div class="nums"><div><b>${r.creators.length}</b>Creators</div><div><b>${r.postCount}</b>Posts</div><div><b>${logins}</b>Brand logins</div></div>
          ${r.creators.length ? `<div class="cast">${r.creators.slice(0, 6).map((n) => av(n, '', 's')).join('')}${more > 0 ? `<small>+${more} more</small>` : ''}</div>` : ''}
          <div class="acts"><button class="btn dk sm" type="button" data-act="report-open" data-id="${esc(r.id)}">Open report</button><button class="btn sm" type="button" data-act="report-copy" data-id="${esc(r.id)}">Copy link</button></div>
        </article>`;
      }).join('');
      return hello('Campaigns', ui.q ? `Results for “${esc(ui.q)}”` : 'Every brand report: who posted, and who can open it.', btnAdd('campaign'))
        + (list.length ? `<div class="cgrid">${cards}</div>` : `<section class="card">${empty('No campaigns here', D.reports.length ? 'No reports match your search.' : 'Add a campaign to make a private report for a brand.', 'cp')}</section>`);
    },

    inbox() {
      const list = D.messages.filter((m) => matchQ(m.name, m.email, m.message, m.talent));
      const seen = seenAt();
      const rows = list.map((m) => `
        <div class="row msgrow" data-act="msg-toggle" role="button" tabindex="0" aria-expanded="false">
          ${av(m.name)}
          <div class="info"><b>${esc(m.name)}${ts(m.receivedAt) > seen ? ' <span class="ch b">New</span>' : ''}</b><small>${esc(m.email)}${m.talent ? ` · about ${esc(m.talent)}` : ''} · ${esc(ago(m.receivedAt))}</small><div class="msg">${esc(m.message)}</div></div>
          <div class="acts"><a class="btn sm" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message to BRXDGE')}">Reply</a><button class="btn bad sm" type="button" data-act="msg-delete" data-id="${m.id}">Delete</button></div>
        </div>`).join('');
      return hello('Inbox', ui.q ? `Results for “${esc(ui.q)}”` : 'Messages from the contact form on brxdge.ca. Click a message to read all of it.')
        + `<section class="card">${rows || empty('No messages', ui.q ? 'Nothing matches your search.' : 'Contact form messages show up here.', 'in')}</section>`;
    },

    team() {
      const list = D.team.filter((m) => matchQ(m.username));
      const rows = list.map((m) => `<tr><td class="lead"><span class="who">${av(m.username)}<span><b>${esc(m.username)}</b>${m.username === D.me ? '<small>You</small>' : ''}</span></span></td><td data-l="Added">${esc(date(m.createdAt))}</td><td class="lead"><div class="acts">${m.username === D.me ? '' : `<button class="btn bad sm" type="button" data-act="team-remove" data-id="${esc(m.username)}">Remove</button>`}</div></td></tr>`).join('');
      return hello('Team', 'Everyone with a BRXDGE staff login.', `<button class="btn dk" type="button" data-act="team-add">+ Add teammate</button>`)
        + `<section class="card scroll">${rows ? `<table class="stack"><thead><tr><th>Username</th><th>Added</th><th><span hidden>Actions</span></th></tr></thead><tbody>${rows}</tbody></table>` : empty('Nobody here', 'No teammates match your search.', 'tm')}</section>`;
    },

    search() {
      const cs = D.creators.filter(cMatch).slice(0, 8), bs = D.brands.filter(bMatch).slice(0, 8), rs = D.reports.filter(rMatch).slice(0, 8);
      const cr = cs.map((c) => `<div class="row" data-open="${c.key}" role="button" tabindex="0">${av(cName(c), c.ros && c.ros.photo)}<div class="info"><b>${esc(cName(c))}</b><small>${esc(cSub(c))}</small></div><div class="chips">${chip(cStatus(c))}</div></div>`).join('');
      const br = bs.map((b) => `<div class="row" data-act="brand-edit" data-id="${b.id}" role="button" tabindex="0">${av(b.brandName, '', 'sq')}<div class="info"><b>${esc(b.brandName)}</b><small>${esc(b.contactName)} · ${esc(b.email)}</small></div></div>`).join('');
      const rp = rs.map((r) => `<div class="row" data-page="campaigns" role="button" tabindex="0">${logo(r)}<div class="info"><b>${esc(r.title || r.brandName)}</b><small>${esc(r.brandName)} · ${plural(r.creators.length, 'creator')}</small></div></div>`).join('');
      const none = !cr && !br && !rp;
      return hello('Search', `Results for “${esc(ui.q)}”`)
        + (none ? `<section class="card">${empty('No results', 'Try a name, an email or a brand.', 'cr')}</section>`
          : `<div class="cols">${card('Creators and pages', '', cr || empty('No creators', '', 'cr'), cr ? lnk('creators', 'See all') : '')}<div style="display:grid;gap:18px">${card('Brands', '', br || empty('No brands', '', 'br'))}${card('Campaigns', '', rp || empty('No campaigns', '', 'cp'))}</div></div>`);
    },
  };

  function logo(r) {
    const src = safeUrl(r.brandLogo) || (String(r.brandLogo || '').startsWith('/') ? r.brandLogo : '');
    return `<span class="logo" aria-hidden="true">${esc(ini(r.brandName))}${src ? `<img src="${esc(src)}" alt="" loading="lazy" style="position:absolute;inset:0;background:var(--soft)">` : ''}</span>`;
  }

  function activity() {
    const ev = [];
    D.talents.forEach((a) => {
      ev.push({ t: a.createdAt, html: `<b>${esc(a.name)}</b> got a talent account` });
      if (a.lastLoginAt) ev.push({ t: a.lastLoginAt, html: `<b>${esc(a.name)}</b> signed in` });
    });
    D.brands.forEach((b) => { if (b.lastLoginAt) ev.push({ t: b.lastLoginAt, html: `<b>${esc(b.contactName || b.email)}</b> from ${esc(b.brandName)} signed in` }); });
    D.reports.forEach((r) => ev.push({ t: r.updatedAt, html: `<b>${esc(r.title || r.brandName)}</b> report was updated` }));
    D.messages.slice(0, 20).forEach((m) => ev.push({ t: m.receivedAt, html: `<b>${esc(m.name)}</b> sent a message` }));
    const top = ev.filter((e) => ts(e.t)).sort((a, b) => ts(b.t) - ts(a.t)).slice(0, 6);
    if (!top.length) return empty('Nothing yet', 'Sign-ups, sign-ins and report updates show up here.', 'ov');
    return top.map((e) => `<div class="row static"><div class="info"><span class="evt">${e.html}</span><small>${esc(ago(e.t))}</small></div></div>`).join('');
  }

  /* ======================= SHELL ======================= */
  function nav() {
    const items = [
      ['overview', 'Overview', 'ov'],
      ['creators', 'Creators and pages', 'cr', D.pending.length, true],
      ['brands', 'Brands', 'br', D.brands.filter((b) => b.active).length],
      ['campaigns', 'Campaigns', 'cp', D.reports.length],
      ['inbox', 'Inbox', 'in', D.messages.filter((m) => ts(m.receivedAt) > seenAt()).length, true],
      ['team', 'Team', 'tm'],
    ];
    const cur = ui.page === 'search' ? '' : ui.page;
    $('#nav').innerHTML = items.map(([p, l, i, n, hot]) => `<button type="button" class="${cur === p ? 'on' : ''}" data-page="${p}" ${cur === p ? 'aria-current="page"' : ''}>${ico(i)}${l}${n ? `<span class="n ${hot ? 'hot' : ''}">${n}</span>` : ''}</button>`).join('');
    const weekSignups = D.talents.filter((a) => Date.now() - ts(a.createdAt) < 7 * DAY).length;
    $('#sbox').innerHTML = `<small>This week</small><b>${plural(weekSignups, 'talent sign-up')}</b> and <b>${plural(recentMessages().length, 'message')}</b>`;
    $('#me').innerHTML = `${av(D.me, '', 's')}<span>${esc(D.me)}</span>`;
    $('#crumb').innerHTML = `Campaign workspace / <b>${TITLES[ui.page]}</b>`;
    bell();
  }

  function bell() {
    const seen = seenAt();
    const newMsgs = D.messages.filter((m) => ts(m.receivedAt) > seen);
    $('#bdot').hidden = !(D.pending.length || newMsgs.length);
    const items = [
      ...D.pending.map((a) => ({ t: a.createdAt, html: `<button type="button" class="it new" data-open="a${a.id}"><b>${esc(a.name)}</b> is waiting for review<small>Signed up ${esc(ago(a.createdAt))}</small></button>` })),
      ...newMsgs.slice(0, 8).map((m) => ({ t: m.receivedAt, html: `<button type="button" class="it new" data-page="inbox"><b>${esc(m.name)}</b> sent a message<small>${esc(ago(m.receivedAt))}</small></button>` })),
    ].sort((a, b) => ts(b.t) - ts(a.t));
    $('#bpanel').innerHTML = `<header>Notifications${newMsgs.length ? '<button type="button" data-act="seen">Mark messages read</button>' : ''}</header>${items.length ? items.map((i) => i.html).join('') : '<div class="none">You are all caught up.</div>'}`;
  }

  function render() {
    if (ui.q.trim() && ui.page === 'overview') ui.page = 'search';
    if (!ui.q.trim() && ui.page === 'search') ui.page = 'overview';
    nav();
    $('#main').innerHTML = VIEW[ui.page]();
    document.title = `${TITLES[ui.page]} | Campaign Workspace`;
  }

  function go(p) {
    if (!PAGES.includes(p) && p !== 'search') p = 'overview';
    if (p !== ui.page && ui.q && ui.page !== 'search') { ui.q = ''; $('#q').value = ''; }
    ui.page = p;
    try { history.replaceState(null, '', p === 'overview' || p === 'search' ? '/staff' : '/staff#' + p); } catch (e) { /* ignore */ }
    closeMenu(); closeBell();
    render();
    window.scrollTo(0, 0);
    if (p === 'inbox') markSeen();
  }
  // Inbox shows its "New" tags for this visit, then the badges clear.
  function markSeen() {
    try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) { /* ignore */ }
    nav();
  }

  async function refresh() {
    await load();
    render();
    if (ui.drawer && ui.drawer.live) openDrawer(ui.drawer);
  }

  /* ---------- toast ---------- */
  function toast(msg, bad) {
    const t = $('#toast');
    $('#tmsg').textContent = msg;
    t.classList.toggle('bad', !!bad);
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('on'), 3200);
  }

  /* ---------- menu + bell ---------- */
  function closeMenu() { $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); }
  function closeBell() { $('#bpanel').classList.remove('open'); $('.bell').setAttribute('aria-expanded', 'false'); }

  /* ======================= DRAWER ======================= */
  let lastFocus = null;
  function drawerHtml(title, sub, body, foot, lead = '') {
    return `<header>${lead}<div><h2 class="disp" id="drTitle">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="x" type="button" data-act="close" aria-label="Close">${ico('x')}</button></header><div class="dbody">${body}</div>${foot ? `<div class="dfoot">${foot}</div>` : ''}`;
  }
  function showDrawer(html, focusField) {
    const dr = $('#dr');
    if (!dr.classList.contains('open')) lastFocus = document.activeElement;
    dr.innerHTML = html;
    dr.setAttribute('aria-labelledby', 'drTitle');
    dr.setAttribute('role', 'dialog');
    dr.setAttribute('aria-modal', 'true');
    dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false');
    $('#dscrim').classList.add('on');
    document.body.style.overflow = 'hidden';
    const f = (focusField && dr.querySelector('.dbody input:not([type=checkbox]):not([type=radio]), .dbody select')) || dr.querySelector('.x');
    setTimeout(() => f && f.focus({ preventScroll: true }), 60);
  }
  function closeDrawer() {
    const dr = $('#dr');
    dr.classList.remove('open'); dr.setAttribute('aria-hidden', 'true');
    $('#dscrim').classList.remove('on');
    document.body.style.overflow = '';
    ui.drawer = null;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function openDrawer(d) {
    ui.drawer = d;
    if (d.type === 'creator') return creatorDrawer(d.key);
    if (d.type === 'creator-add') return creatorAddDrawer(d.roster);
    if (d.type === 'brand') return brandDrawer(d.id, d);
    if (d.type === 'campaign-add') return campaignAddDrawer();
    if (d.type === 'team-add') return teamAddDrawer();
  }

  const fl = (id, label, input, extra = '') => `<div class="fl"><label for="${id}">${label}${extra}</label>${input}<div class="err" id="${id}-err" hidden></div></div>`;
  const inp = (id, type, val = '', attrs = '') => `<input id="${id}" name="${id}" type="${type}" value="${esc(val)}" ${attrs}>`;
  const platSel = (id, val) => `<select id="${id}" name="${id}"><option value="">Choose a platform</option>${PLATFORMS.map((p) => `<option ${p === val ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>`;
  function formError(form, err) {
    const box = form.querySelector('.ferr');
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    form.querySelectorAll('.fl .err').forEach((el) => { el.hidden = true; el.textContent = ''; });
    const input = err.field && form.querySelector(`[name="${err.field}"]`);
    const slot = err.field && form.querySelector(`#${err.field}-err`);
    if (input && slot) { slot.textContent = err.message; slot.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus(); box.hidden = true; }
    else { box.textContent = err.message; box.hidden = false; }
  }
  async function busy(btn, fn) {
    if (btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true;
    try { return await fn(); } finally { if (document.contains(btn)) { btn.disabled = false; btn.textContent = label; } }
  }

  function passwordView(kind, name, email, password, heading) {
    const path = kind === 'brand' ? '/signin/brand' : kind === 'staff' ? '/signin/staff' : '/signin/talent';
    const label = kind === 'staff' ? 'Username' : 'Email';
    const msg = `Hi ${firstName(name) || 'there'}, your BRXDGE ${kind === 'brand' ? 'brand' : kind === 'staff' ? 'staff' : 'talent'} login is ready.\n\nSign in: ${ORIGIN}${path}\n${label}: ${email}\nPassword: ${password}\n\n${kind === 'staff' ? 'Change your password in the admin site under Admin Profile.' : 'You can change your password after you sign in.'}`;
    ui.drawer = { type: 'secret' };
    showDrawer(drawerHtml(heading, `Send these to ${esc(name)}. The password is shown only this once.`,
      `<div class="secret">Sign in at <b>${esc(ORIGIN + path)}</b><br>${label} <b>${esc(email)}</b><br>Password <code>${esc(password)}</code></div><p class="note">Copy the message below and send it however you usually reach them. If it gets lost, use New password to make another one.</p><textarea id="secretMsg" readonly hidden>${esc(msg)}</textarea>`,
      `<button class="btn" type="button" data-act="copy-secret">Copy message</button><button class="btn dk" type="button" data-act="close">Done</button>`));
  }

  /* ---- creator: existing account or roster profile ---- */
  function creatorDrawer(key) {
    const c = byKey(key);
    if (!c) return closeDrawer();
    const a = c.acc, r = c.ros;
    const kitLinks = `<div class="linkrow">${r && !r.hidden ? `<a href="/?talent=${encodeURIComponent(r.slug)}" target="_blank" rel="noopener">View on site ${ico('ext')}</a>` : ''}</div>`;
    const socials = r && r.socials.length ? `<div class="dsec"><h4>Platforms</h4><dl class="facts">${r.socials.map((s) => `<dt>${esc(s.platform || 'Link')}</dt><dd>${safeUrl(s.url) ? `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.followers || 'Open profile')}</a>` : esc(s.followers || '—')}</dd>`).join('')}</dl></div>` : '';
    if (!a) {
      showDrawer(drawerHtml(esc(r.name), esc(r.niche || 'Roster profile'),
        `<div class="dsec"><div class="chips" style="margin-bottom:14px">${chip('nologin')}<span class="ch n">${r.hidden ? 'Hidden from site' : 'On the public site'}</span></div><dl class="facts"><dt>Reach</dt><dd>${fmtNum(reach(r))}</dd><dt>Email on file</dt><dd>${esc(r.email || '—')}</dd></dl>${kitLinks}</div>${socials}
         <div class="dsec"><h4>Account</h4><p class="muted" style="font-size:14px">${esc(firstName(r.name))} has a media kit but no login yet. Give them one so they can see their media kit and campaigns.</p></div>`,
        `<button class="btn dk" type="button" data-act="creator-add" data-roster="${esc(r.id)}">Give ${esc(firstName(r.name))} a login</button>`,
        av(r.name, r.photo, 'xl')));
      return;
    }
    const options = D.roster.filter((x) => !D.linked.has(x.id) || x.id === a.talent_id);
    const statusBtns = a.status === 'pending'
      ? `<button class="btn" type="button" data-act="decline" data-id="${a.id}">Decline</button><button class="btn ok" type="button" data-act="approve" data-id="${a.id}">Approve</button>`
      : a.status === 'approved' ? `<button class="btn" type="button" data-act="decline" data-id="${a.id}">Decline</button>`
        : `<button class="btn ok" type="button" data-act="approve" data-id="${a.id}">Approve</button>`;
    const handleUrl = safeUrl(a.handle);
    showDrawer(drawerHtml(esc(a.name), esc(a.email),
      `<div class="dsec"><div class="chips" style="margin-bottom:14px">${chip(a.status)}</div>
        <dl class="facts"><dt>Platform</dt><dd>${esc(a.platform || '—')}</dd><dt>Handle or link</dt><dd>${handleUrl ? `<a href="${esc(handleUrl)}" target="_blank" rel="noopener">${esc(a.handle)}</a>` : esc(a.handle || '—')}</dd><dt>Niche</dt><dd>${esc(a.niche || '—')}</dd><dt>Joined</dt><dd>${esc(date(a.createdAt))}</dd><dt>Last sign-in</dt><dd>${a.lastLoginAt ? esc(ago(a.lastLoginAt)) : 'Never'}</dd></dl></div>
       <div class="dsec"><h4>Media kit</h4>
        <div class="fl"><label for="linkSel">Roster profile</label><select id="linkSel" data-act="link" data-id="${a.id}"><option value="">Not linked</option>${options.map((x) => `<option value="${esc(x.id)}" ${x.id === a.talent_id ? 'selected' : ''}>${esc(x.name)}${x.hidden ? ' (hidden)' : ''}</option>`).join('')}</select><div class="hint">Linking shows their media kit in their account.</div></div>
        ${r ? kitLinks : ''}</div>
       ${socials}
       <form class="dsec form" id="detailsForm" data-id="${a.id}" novalidate><h4>Details</h4><div class="ferr" hidden></div>
        ${fl('name', 'Full name', inp('name', 'text', a.name, 'autocomplete="off"'))}
        ${fl('email', 'Email', inp('email', 'email', a.email, 'autocomplete="off" autocapitalize="none" spellcheck="false"'))}
        <div class="two">${fl('platform', 'Main platform', platSel('platform', a.platform))}${fl('handle', 'Handle or profile link', inp('handle', 'text', a.handle, 'autocapitalize="none" spellcheck="false"'))}</div>
        ${fl('niche', 'Niche', inp('niche', 'text', a.niche), ' <small>optional</small>')}
        <div><button class="btn" type="submit">Save details</button></div></form>`,
      `<span class="sp"><button class="btn" type="button" data-act="talent-pw" data-id="${a.id}">New password</button><button class="btn bad" type="button" data-act="talent-delete" data-id="${a.id}">Delete login</button></span>${statusBtns}`,
      av(a.name, r && r.photo, 'xl')));
  }

  /* ---- creator: add by hand ---- */
  function creatorAddDrawer(rosterId) {
    const free = D.roster.filter((x) => !D.linked.has(x.id));
    const r = rosterId ? D.rosterById.get(rosterId) : null;
    showDrawer(drawerHtml('Add a creator', 'Creates a talent login. You get a password to send them.',
      `<form class="form" id="addCreatorForm" novalidate><div class="ferr" hidden></div>
        ${fl('talent_id', 'Roster profile', `<select id="talent_id" name="talent_id"><option value="">None yet</option>${free.map((x) => `<option value="${esc(x.id)}" ${r && r.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`, ' <small>optional</small>')}
        ${fl('name', 'Full name', inp('name', 'text', r ? r.name : '', 'autocomplete="off"'))}
        ${fl('email', 'Email', inp('email', 'email', r ? r.email : '', 'autocomplete="off" autocapitalize="none" spellcheck="false"'))}
        <div class="two">${fl('platform', 'Main platform', platSel('platform', r ? guessPlatform(r) : ''))}${fl('handle', 'Handle or profile link', inp('handle', 'text', r && r.socials[0] ? r.socials[0].url : '', 'autocapitalize="none" spellcheck="false"'), ' <small>optional</small>')}</div>
        ${fl('niche', 'Niche', inp('niche', 'text', r ? r.niche : ''), ' <small>optional</small>')}
        <div class="fl"><span class="lb">Access</span><div class="opts">
          <label class="opt"><input type="radio" name="status" value="approved" checked><span><b>Approved</b><small>They can use their account as soon as they sign in.</small></span></label>
          <label class="opt"><input type="radio" name="status" value="pending"><span><b>Waiting for review</b><small>They can sign in, but stay under review until you approve them.</small></span></label>
        </div></div>
       </form>`,
      `<button class="btn" type="button" data-act="close">Cancel</button><button class="btn dk" type="submit" form="addCreatorForm">Create login</button>`), true);
    const el = $('#addCreatorForm').elements;
    el.talent_id.addEventListener('change', () => {
      const x = D.rosterById.get(el.talent_id.value);
      if (!x) return;
      if (!el.name.value.trim()) el.name.value = x.name;
      if (!el.email.value.trim() && x.email) el.email.value = x.email;
      if (!el.niche.value.trim()) el.niche.value = x.niche;
      if (!el.platform.value) el.platform.value = guessPlatform(x);
      if (!el.handle.value.trim() && x.socials[0]) el.handle.value = x.socials[0].url;
    });
  }
  function guessPlatform(r) {
    const p = (r.socials[0] && r.socials[0].platform || '').toLowerCase();
    if (!p) return '';
    if (p.includes('twitter') || p === 'x') return 'X / Twitter';
    return PLATFORMS.find((x) => x.toLowerCase() === p) || 'Other';
  }

  /* ---- brand login: add or edit ---- */
  function brandDrawer(id, d = {}) {
    const b = id ? D.brands.find((x) => x.id === id) : null;
    if (id && !b) return closeDrawer();
    const picks = D.reports.length
      ? `<div class="picks">${D.reports.map((r) => `<label class="chk"><input type="checkbox" name="reportIds" value="${esc(r.id)}" ${b && b.reportIds.includes(r.id) ? 'checked' : ''}><span>${esc(r.title || 'Untitled report')}<small>${esc(r.brandName)}</small></span></label>`).join('')}</div>`
      : `<p class="muted" style="font-size:14px">No brand reports yet. Make one in the admin site first, then tick it here.</p>`;
    showDrawer(drawerHtml(b ? esc(b.brandName) : 'Add a brand login', b ? esc(b.email) : 'The brand can open the reports you tick, without the passcode.',
      `<form class="form" id="brandForm" data-id="${b ? b.id : ''}" novalidate><div class="ferr" hidden></div>
        ${fl('brandName', 'Brand name', inp('brandName', 'text', b ? b.brandName : d.brandName || '', 'autocomplete="off"'))}
        ${fl('contactName', 'Contact name', inp('contactName', 'text', b ? b.contactName : '', 'autocomplete="off"'), ' <small>optional</small>')}
        ${fl('email', 'Contact email', inp('email', 'email', b ? b.email : '', 'autocomplete="off" autocapitalize="none" spellcheck="false"'))}
        <div class="fl"><span class="lb">Reports they can open</span>${picks}</div>
       </form>`,
      `${b ? `<span class="sp"><button class="btn bad" type="button" data-act="brand-delete" data-id="${b.id}">Delete login</button></span>` : ''}<button class="btn" type="button" data-act="close">Cancel</button><button class="btn dk" type="submit" form="brandForm">${b ? 'Save' : 'Create login'}</button>`,
      b ? av(b.brandName, '', 'xl sq') : ''), !b);
    if (!b) {
      // while adding, tick the reports for the brand typed (until someone ticks by hand)
      const form = $('#brandForm');
      let touched = false;
      form.addEventListener('change', (e) => { if (e.target.name === 'reportIds') touched = true; });
      const autoTick = () => {
        if (touched) return;
        const n = form.elements.brandName.value.trim().toLowerCase();
        form.querySelectorAll('input[name=reportIds]').forEach((cb) => {
          const r = D.reports.find((x) => x.id === cb.value);
          cb.checked = !!n && !!r && r.brandName.trim().toLowerCase() === n;
        });
      };
      form.elements.brandName.addEventListener('input', autoTick);
      if (d.brandName) autoTick();
    }
  }

  /* ---- campaign: add one (a private brand report with its own link) ----
     Three steps, like CampusFlow's "New campaign": Basics, Creators, Review.
     They're one form whose parts show and hide, so going Back loses nothing
     (not even the logo picked). Saved by POST /api/campaign-reports/add;
     posts and pages are added afterwards in the admin site. */
  const CAMP_STEPS = ['Basics', 'Creators', 'Review'];
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  function campaignAddDrawer() {
    const names = new Map();
    [...D.brands, ...D.reports].forEach((x) => { const n = String(x.brandName || '').trim(); if (n && !names.has(n.toLowerCase())) names.set(n.toLowerCase(), n); });
    const roster = D.roster.slice().sort((a, b) => a.name.localeCompare(b.name));
    const creators = roster.length
      ? `<div class="picks">${roster.map((r) => `<label class="chk cpick"><input type="checkbox" name="creatorIds" value="${esc(r.id)}">${av(r.name, r.photo, 's')}<span>${esc(r.name)}<small>${esc([r.niche, reach(r) ? `${fmtNum(reach(r))} reach` : '', r.hidden ? 'hidden from site' : ''].filter(Boolean).join(' · ') || 'Roster profile')}</small></span></label>`).join('')}</div>`
      : '<p class="muted" style="font-size:14px">No one on the roster yet. You can add creators and pages to the report in the admin site.</p>';
    const brands = D.brands.length
      ? `<div class="picks">${D.brands.map((b) => `<label class="chk"><input type="checkbox" name="brandIds" value="${b.id}"><span>${esc(b.brandName)}<small>${esc([b.contactName, b.email, b.active ? '' : 'turned off'].filter(Boolean).join(' · '))}</small></span></label>`).join('')}</div>`
      : '<p class="muted" style="font-size:14px">No brand logins yet. You can add one after this, or send the brand the link and passcode.</p>';
    showDrawer(drawerHtml('Add a campaign', 'Makes a private brand report with its own link and passcode.',
      `<form class="form" id="campaignForm" novalidate>
        <ol class="csteps">${CAMP_STEPS.map((t) => `<li>${t}</li>`).join('')}</ol>
        <div class="ferr" hidden></div>
        <div class="form" data-step="1">
          ${fl('title', 'Campaign name', inp('title', 'text', '', 'autocomplete="off" placeholder="e.g. Summer launch"'))}
          ${fl('brandName', 'Brand', inp('brandName', 'text', '', 'autocomplete="off" list="brandNames"') + `<datalist id="brandNames">${[...names.values()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`)}
          ${fl('brandLogo', 'Brand logo', '<input id="brandLogo" name="brandLogo" type="file" accept="image/*"><div class="hint">Leave it empty to reuse the logo from this brand’s last campaign.</div>', ' <small>optional</small>')}
          ${fl('notes', 'Notes shown to the brand', '<textarea id="notes" name="notes" rows="3"></textarea>', ' <small>optional</small>')}
        </div>
        <div class="form" data-step="2" hidden>
          <p class="muted" style="font-size:14px">Tick who is on this campaign. You add their posts later, in the admin site.</p>
          ${creators}
        </div>
        <div data-step="3" hidden>
          <div class="dsec"><h4>Who can open it without the passcode</h4>${brands}</div>
          <div class="dsec"><h4>Summary</h4><dl class="facts" id="campSum"></dl></div>
        </div>
       </form>`, campFoot(1)), true);
    const form = $('#campaignForm');
    form.addEventListener('change', (e) => { if (e.target.name === 'brandIds') form.dataset.touched = '1'; });
    campStep(1, false);
  }
  const campFoot = (n) => `${n > 1 ? '<button class="btn" type="button" data-act="camp-back">Back</button>' : '<button class="btn" type="button" data-act="close">Cancel</button>'}<button class="btn dk" type="submit" form="campaignForm">${n < CAMP_STEPS.length ? 'Continue' : 'Add campaign'}</button>`;
  function campStep(n, focus = true) {
    const form = $('#campaignForm');
    if (!form) return;
    form.dataset.step = String(n);
    form.querySelectorAll('div[data-step]').forEach((sec) => { sec.hidden = sec.dataset.step !== String(n); });
    form.querySelectorAll('.csteps li').forEach((li, i) => {
      li.className = i + 1 < n ? 'done' : i + 1 === n ? 'on' : '';
      if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    form.querySelector('.ferr').hidden = true;
    form.querySelectorAll('.fl .err').forEach((el) => { el.hidden = true; });
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    $('#dr .dfoot').innerHTML = campFoot(n);
    if (n === 3) campSummary(form);
    if (!focus) return;
    const sec = form.querySelector(`div[data-step="${n}"]`);
    const f = sec.querySelector('input,textarea') || $('#dr .dfoot [type=submit]');
    if (f) f.focus({ preventScroll: true });
    $('#dr .dbody').scrollTop = 0;
  }
  function campSummary(form) {
    const el = form.elements;
    const brand = el.brandName.value.trim();
    // the brand logins for this brand can open it, until someone ticks by hand
    if (form.dataset.touched !== '1') {
      form.querySelectorAll('input[name=brandIds]').forEach((cb) => {
        const b = D.brands.find((x) => x.id === Number(cb.value));
        cb.checked = !!b && b.active && sameName(b.brandName, brand);
      });
    }
    const picked = [...form.querySelectorAll('input[name=creatorIds]:checked')].map((c) => D.rosterById.get(c.value)).filter(Boolean);
    const file = el.brandLogo.files[0];
    const prevLogo = D.reports.some((r) => r.brandLogo && sameName(r.brandName, brand));
    // what the server will pick: the brand name as a slug, plus -2, -3... if taken
    const base = brand.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'brand';
    const taken = new Set(D.reports.map((r) => r.slug));
    let slug = base;
    for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
    const notes = el.notes.value.trim();
    $('#campSum').innerHTML = `<dt>Campaign</dt><dd>${esc(el.title.value.trim())}</dd><dt>Brand</dt><dd>${esc(brand)}</dd>`
      + `<dt>Logo</dt><dd>${file ? esc(file.name) : prevLogo ? 'Same as their last campaign' : 'None'}</dd>`
      + `<dt>Creators</dt><dd>${picked.length ? esc(picked.map((r) => r.name).join(', ')) : 'None yet'}</dd>`
      + (notes ? `<dt>Notes</dt><dd>${esc(notes)}</dd>` : '')
      + `<dt>Link</dt><dd>${esc(`${location.host}/${slug}-report`)}</dd><dt>Passcode</dt><dd>Made when you add it</dd>`;
  }
  async function uploadLogo(file) {
    if (file.size > 8 * 1024 * 1024) throw Object.assign(new Error('That image is too big. Use one under 8 MB.'), { field: 'brandLogo' });
    const fd = new FormData();
    fd.append('talentImage', file);
    try {
      const r = await api('/upload', { method: 'POST', body: fd });
      return r.url || '';
    } catch (err) { throw Object.assign(err, { field: err.field || 'brandLogo' }); }
  }
  function campaignDone(c, r) {
    const link = `${ORIGIN}/${r.slug}-report`;
    const who = D.brands.filter((b) => c.brandIds.includes(b.id));
    ui.drawer = { type: 'secret' };
    showDrawer(drawerHtml('Campaign added', `${esc(c.title)} for ${esc(c.brandName)}`,
      `<div class="secret">Report link <b>${esc(link)}</b><br>Passcode <code>${esc(r.passcode)}</code></div>
       <p class="note">${who.length
        ? `${esc(who.map((b) => b.brandName + (b.contactName ? ` (${b.contactName})` : '')).join(', '))} can open it from their brand login. Anyone else needs the link and passcode.`
        : `Send ${esc(c.brandName)} the link and passcode, or give them a brand login so they can open it without the passcode.`}</p>
       ${who.length ? '' : `<div class="linkrow"><button class="lnk" type="button" data-act="brand-add" data-brand="${esc(c.brandName)}">Add a brand login for ${esc(c.brandName)} ${ico('ar')}</button></div>`}
       <div class="dsec"><h4>Next</h4><p class="muted" style="font-size:14px">Add each creator’s posts, and any pages, in the admin site under Brand Reports. The report fills in as you go.</p></div>
       <textarea id="secretMsg" readonly hidden>${esc(`${c.title} report\n${link}\nPasscode: ${r.passcode}`)}</textarea>`,
      `<span class="sp"><a class="btn" href="/admin.html#reports">Open the admin site</a></span><button class="btn" type="button" data-act="copy-secret">Copy link and passcode</button><button class="btn dk" type="button" data-act="close">Done</button>`));
  }

  /* ---- teammate ---- */
  function teamAddDrawer() {
    showDrawer(drawerHtml('Add a teammate', 'They can sign in to the admin site and this workspace.',
      `<form class="form" id="teamForm" novalidate><div class="ferr" hidden></div>
        ${fl('username', 'Username', inp('username', 'text', '', 'autocomplete="off" autocapitalize="none" spellcheck="false"'))}
        ${fl('password', 'Password', inp('password', 'text', makePassword(), 'autocomplete="off" spellcheck="false"'), ' <small>at least 8 characters</small>')}
        <p class="muted" style="font-size:14px">We filled in a strong password. Keep it or type your own, then send it to them.</p>
       </form>`,
      `<button class="btn" type="button" data-act="close">Cancel</button><button class="btn dk" type="submit" form="teamForm">Add teammate</button>`), true);
  }
  function makePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const a = new Uint32Array(14);
    crypto.getRandomValues(a);
    return Array.from(a, (n) => chars[n % chars.length]).join('');
  }

  /* ======================= ACTIONS ======================= */
  async function setStatus(id, status) {
    const a = D.talents.find((x) => x.id === Number(id));
    await api(`/api/admin/talent-accounts/${id}`, { method: 'POST', body: { status } });
    toast(status === 'approved' ? `${a ? a.name : 'Creator'} approved` : `${a ? a.name : 'Creator'} declined`);
    if (ui.drawer && ui.drawer.type === 'creator') closeDrawer();
    await refresh();
  }

  const ACT = {
    async approve(t) { await busy(t, () => setStatus(t.dataset.id, 'approved')); },
    async decline(t) {
      const a = D.talents.find((x) => x.id === Number(t.dataset.id));
      if (!confirm(`Decline ${a ? a.name : 'this creator'}? They can still sign in and will see that they were not accepted.`)) return;
      await busy(t, () => setStatus(t.dataset.id, 'declined'));
    },
    async 'talent-pw'(t) {
      const a = D.talents.find((x) => x.id === Number(t.dataset.id));
      if (!a || !confirm(`Make a new password for ${a.name}? Their old one stops working and they are signed out everywhere.`)) return;
      await busy(t, async () => {
        const r = await api(`/api/admin/talent-accounts/${a.id}`, { method: 'POST', body: { resetPassword: true } });
        passwordView('talent', a.name, a.email, r.password, 'New password');
      });
    },
    async 'talent-delete'(t) {
      const a = D.talents.find((x) => x.id === Number(t.dataset.id));
      if (!a || !confirm(`Delete ${a.name}'s login? Their media kit stays on the roster.`)) return;
      await busy(t, async () => {
        await api(`/api/admin/talent-accounts/${a.id}`, { method: 'DELETE' });
        closeDrawer(); toast('Login deleted'); await refresh();
      });
    },
    'creator-add'(t) { openDrawer({ type: 'creator-add', roster: t.dataset.roster || '' }); },
    'brand-add'(t) { openDrawer({ type: 'brand', id: 0, live: false, brandName: t.dataset.brand || '' }); },
    'campaign-add'() { openDrawer({ type: 'campaign-add' }); },
    'camp-back'() { const f = $('#campaignForm'); if (f) campStep(Math.max(1, Number(f.dataset.step) - 1)); },
    'brand-edit'(t) { openDrawer({ type: 'brand', id: Number(t.dataset.id), live: false }); },
    async 'brand-pw'(t) {
      const b = D.brands.find((x) => x.id === Number(t.dataset.id));
      if (!b || !confirm(`Make a new password for ${b.brandName}? The old one stops working and they are signed out everywhere.`)) return;
      await busy(t, async () => {
        const r = await api(`/api/admin/brand-accounts/${b.id}`, { method: 'POST', body: { resetPassword: true } });
        passwordView('brand', b.contactName || b.brandName, b.email, r.password, 'New password');
        await refresh();
      });
    },
    async 'brand-toggle'(t) {
      const b = D.brands.find((x) => x.id === Number(t.dataset.id));
      if (!b) return;
      if (b.active && !confirm(`Turn off ${b.brandName}'s login? They are signed out and can't sign in until you turn it back on.`)) return;
      await busy(t, async () => {
        await api(`/api/admin/brand-accounts/${b.id}`, { method: 'POST', body: { active: !b.active } });
        toast(b.active ? `${b.brandName} turned off` : `${b.brandName} turned on`); await refresh();
      });
    },
    async 'brand-delete'(t) {
      const b = D.brands.find((x) => x.id === Number(t.dataset.id));
      if (!b || !confirm(`Delete ${b.brandName}'s login? Their reports are not affected.`)) return;
      await busy(t, async () => {
        await api(`/api/admin/brand-accounts/${b.id}`, { method: 'DELETE' });
        closeDrawer(); toast('Brand login deleted'); await refresh();
      });
    },
    'report-open'(t) {
      const r = D.reports.find((x) => x.id === t.dataset.id);
      if (!r || !r.slug) return toast('This report has no link yet. Save it in the admin site first.', true);
      try { sessionStorage.setItem(`brxdge-report-passcode:slug:${r.slug}`, r.passcode); } catch (e) { /* they'll see the passcode screen */ }
      location.assign(`/${r.slug}-report`);
    },
    async 'report-copy'(t) {
      const r = D.reports.find((x) => x.id === t.dataset.id);
      if (!r || !r.slug) return toast('This report has no link yet.', true);
      await copy(`${r.title || r.brandName} report\n${ORIGIN}/${r.slug}-report\nPasscode: ${r.passcode}`, 'Link and passcode copied');
    },
    'msg-toggle'(t, e) {
      if (e.target.closest('a,button')) return;
      t.classList.toggle('open');
      t.setAttribute('aria-expanded', t.classList.contains('open'));
    },
    async 'msg-delete'(t) {
      if (!confirm('Delete this message? This can\'t be undone.')) return;
      await busy(t, async () => {
        await api(`/api/contact-messages/${t.dataset.id}`, { method: 'DELETE' });
        toast('Message deleted'); await refresh();
      });
    },
    'team-add'() { openDrawer({ type: 'team-add' }); },
    async 'team-remove'(t) {
      const u = t.dataset.id;
      if (!confirm(`Remove ${u}? They are signed out and can't sign in again.`)) return;
      await busy(t, async () => {
        await api(`/api/admins/${encodeURIComponent(u)}`, { method: 'DELETE' });
        toast(`${u} removed`); await refresh();
      });
    },
    async 'copy-secret'() { await copy($('#secretMsg').value, 'Message copied'); },
    seen() {
      markSeen();
      $('#bpanel').classList.add('open');
    },
    bell(t) {
      const p = $('#bpanel');
      const open = !p.classList.contains('open');
      p.classList.toggle('open', open);
      t.setAttribute('aria-expanded', String(open));
    },
    menu() { const open = !$('#side').classList.contains('open'); $('#side').classList.toggle('open', open); $('#scrim').classList.toggle('on', open); },
    close() { closeDrawer(); },
    async signout() {
      try { await api('/api/logout', { method: 'POST' }); } catch (e) { /* signing out anyway */ }
      signOutLocal();
    },
  };

  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(done); } catch (err) { toast('Could not copy. Select the text and copy it yourself.', true); }
      ta.remove();
    }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('.bellw')) closeBell();
    const link = e.target.closest('a[href]');
    if (link && !link.dataset.act) return;
    const t = e.target.closest('[data-act],[data-page],[data-open],[data-f]');
    if (!t || t.tagName === 'SELECT') return;
    if (t.dataset.act) {
      const fn = ACT[t.dataset.act];
      if (!fn) return;
      e.preventDefault();
      try { await fn(t, e); } catch (err) { if (err.message) toast(err.message, true); }
      return;
    }
    if (t.dataset.f) { const [k, v] = t.dataset.f.split(':'); ui.f[k] = v; render(); return; }
    if (t.dataset.page) { go(t.dataset.page); return; }
    if (t.dataset.open) { closeBell(); openDrawer({ type: 'creator', key: t.dataset.open, live: true }); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#dr').classList.contains('open')) return closeDrawer();
      closeBell(); closeMenu();
      return;
    }
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[role=button][tabindex], tr.click')) { e.preventDefault(); t.click(); }
    // keep keyboard focus inside the open drawer
    if (e.key === 'Tab' && $('#dr').classList.contains('open')) {
      const f = [...$('#dr').querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]):not([hidden]),select,textarea:not([hidden])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // a field's error goes away as soon as it's edited
  document.addEventListener('input', (e) => {
    const f = e.target.closest && e.target.closest('.fl');
    if (!f || !e.target.hasAttribute('aria-invalid')) return;
    e.target.removeAttribute('aria-invalid');
    const err = f.querySelector('.err');
    if (err) err.hidden = true;
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id !== 'linkSel') return;
    t.disabled = true;
    try {
      await api(`/api/admin/talent-accounts/${t.dataset.id}`, { method: 'POST', body: { talent_id: t.value || null } });
      toast(t.value ? 'Media kit linked' : 'Media kit unlinked');
      await refresh();
    } catch (err) { toast(err.message, true); await refresh(); }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    e.preventDefault();
    const btn = document.querySelector(`[type=submit][form="${form.id}"]`) || form.querySelector('[type=submit]');
    const val = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    try {
      await busy(btn, async () => {
        if (form.id === 'detailsForm') {
          await api(`/api/admin/talent-accounts/${form.dataset.id}`, { method: 'POST', body: { name: val('name'), email: val('email'), platform: val('platform'), handle: val('handle'), niche: val('niche') } });
          toast('Details saved');
          await refresh();
        } else if (form.id === 'addCreatorForm') {
          if (!val('name')) throw Object.assign(new Error('Add their name.'), { field: 'name' });
          if (!val('email')) throw Object.assign(new Error('Add their email.'), { field: 'email' });
          const body = { talent_id: val('talent_id') || null, name: val('name'), email: val('email'), platform: val('platform'), handle: val('handle'), niche: val('niche'), status: form.querySelector('input[name=status]:checked').value };
          const r = await api('/api/admin/talent-accounts', { method: 'POST', body });
          await refresh();
          passwordView('talent', body.name, body.email.toLowerCase(), r.password, 'Creator added');
        } else if (form.id === 'brandForm') {
          if (!val('brandName')) throw Object.assign(new Error('Add the brand name.'), { field: 'brandName' });
          if (!val('email')) throw Object.assign(new Error('Add the contact\'s email.'), { field: 'email' });
          const body = { brandName: val('brandName'), contactName: val('contactName'), email: val('email'), reportIds: [...form.querySelectorAll('input[name=reportIds]:checked')].map((c) => c.value) };
          if (form.dataset.id) {
            await api(`/api/admin/brand-accounts/${form.dataset.id}`, { method: 'POST', body });
            closeDrawer(); toast('Brand login saved'); await refresh();
          } else {
            const r = await api('/api/admin/brand-accounts', { method: 'POST', body });
            await refresh();
            passwordView('brand', body.contactName || body.brandName, body.email.toLowerCase(), r.password, 'Brand login created');
          }
        } else if (form.id === 'campaignForm') {
          const step = Number(form.dataset.step) || 1;
          if (step === 1) {
            if (!val('title')) throw Object.assign(new Error('Add a campaign name.'), { field: 'title' });
            if (!val('brandName')) throw Object.assign(new Error('Add the brand.'), { field: 'brandName' });
            // "lumen beauty" for a brand we know as "Lumen Beauty": use the known spelling
            const known = [...D.brands, ...D.reports].find((x) => sameName(x.brandName, val('brandName')));
            if (known) form.elements.brandName.value = known.brandName.trim();
          }
          if (step < CAMP_STEPS.length) { campStep(step + 1); return; }
          const body = {
            title: val('title'), brandName: val('brandName'), notes: val('notes'),
            creatorIds: [...form.querySelectorAll('input[name=creatorIds]:checked')].map((c) => c.value),
            brandIds: [...form.querySelectorAll('input[name=brandIds]:checked')].map((c) => Number(c.value)),
          };
          let r;
          try {
            const file = form.elements.brandLogo.files[0];
            body.brandLogo = file ? await uploadLogo(file) : '';
            r = await api('/api/campaign-reports/add', { method: 'POST', body });
          } catch (err) {
            if (['title', 'brandName', 'brandLogo', 'notes'].includes(err.field)) campStep(1, false);
            throw err;
          }
          try { await refresh(); } catch (err) { /* it's saved; the list catches up on the next load */ }
          campaignDone(body, r);
        } else if (form.id === 'teamForm') {
          const body = { username: val('username'), password: form.elements.password.value };
          if (!body.username) throw Object.assign(new Error('Add a username.'), { field: 'username' });
          if (body.password.length < 8) throw Object.assign(new Error('Use at least 8 characters.'), { field: 'password' });
          await api('/api/admins', { method: 'POST', body });
          await refresh();
          passwordView('staff', body.username, body.username, body.password, 'Teammate added');
        }
      });
    } catch (err) { formError(form, err); }
  });

  // typing /staff#brands into the address bar (or a bookmark) switches page
  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    if (D && PAGES.includes(h) && h !== ui.page) go(h);
  });

  let qTimer;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { ui.q = e.target.value; render(); }, 120);
  });

  /* ---------- boot ---------- */
  (async function boot() {
    const intro = window.BrxIntro; // the BRXDGE workspace intro (intro.js)
    try { await load(); }
    catch (err) {
      if (intro) intro.fail(err.message);
      else document.body.insertAdjacentText('afterbegin', err.message);
      return;
    }
    const h = location.hash.slice(1);
    ui.page = PAGES.includes(h) ? h : 'overview';
    $('#app').hidden = false;
    render();
    if (ui.page === 'inbox') markSeen();
    if (intro) intro.done();
  })();
})();
