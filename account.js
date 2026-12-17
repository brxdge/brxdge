/* =========================================================
   SIGN-IN PORTALS — what a signed-in talent or brand sees
   (account.html at /account). The session comes from signin.js
   under PORTAL_KEY; anything else sends the visitor to /signin.
   ========================================================= */
(function () {
  const PORTAL_KEY = 'brxdge-portal';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main');
  const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Twitch', 'Facebook', 'X / Twitter', 'Snapchat', 'Other'];

  let session = null;
  try { session = JSON.parse(localStorage.getItem(PORTAL_KEY) || sessionStorage.getItem(PORTAL_KEY) || 'null'); } catch (e) { session = null; }
  if (!session || !session.token || !['talent', 'brand'].includes(session.kind)) { location.replace('/signin'); return; }

  function clearSession() {
    try { localStorage.removeItem(PORTAL_KEY); sessionStorage.removeItem(PORTAL_KEY); } catch (e) { /* ignore */ }
  }
  async function api(path, opts = {}) {
    const res = await fetch(API + path, Object.assign({}, opts, {
      headers: Object.assign({ Authorization: `Bearer ${session.token}` }, opts.body ? { 'Content-Type': 'application/json' } : {}),
    }));
    if (res.status === 401 && !path.endsWith('/password')) {
      clearSession();
      location.replace(`/signin/${session.kind}`);
      throw new Error('Signed out');
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    if (!res.ok) { const err = new Error(data.error || 'Something went wrong. Try again.'); err.field = data.field; throw err; }
    return data;
  }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600);
  }
  const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).join('').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
  const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };

  function header(name) {
    $('#who').innerHTML = `<span>Signed in as <b>${esc(name)}</b></span><span class="av" aria-hidden="true">${esc(initials(name))}</span><button class="btn ghost sm" id="signout">Sign out</button>`;
    $('#signout').addEventListener('click', async () => {
      try { await fetch(API + '/api/portal/logout', { method: 'POST', headers: { Authorization: `Bearer ${session.token}` } }); } catch (e) { /* ignore */ }
      clearSession();
      location.assign(`/signin/${session.kind}`);
    });
  }

  const pwCard = `
    <section class="card">
      <h2>Change password</h2>
      <p class="sub">You will stay signed in here and be signed out everywhere else.</p>
      <form id="pwForm" novalidate>
        <div class="alert bad" id="pwErr" role="alert"></div>
        <div class="f"><label for="currentPassword">Current password</label><input id="currentPassword" type="password" autocomplete="current-password"></div>
        <div class="f"><label for="newPassword">New password</label><input id="newPassword" type="password" autocomplete="new-password" minlength="8"><div class="hint">At least 8 characters.</div></div>
        <button class="btn" type="submit">Update password</button>
      </form>
    </section>`;
  function wirePw() {
    const form = $('#pwForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#pwErr'); err.classList.remove('on');
      const currentPassword = $('#currentPassword').value, newPassword = $('#newPassword').value;
      if (!currentPassword || newPassword.length < 8) { err.textContent = !currentPassword ? 'Enter your current password.' : 'Use at least 8 characters for the new password.'; err.classList.add('on'); return; }
      const b = form.querySelector('[type=submit]'); b.disabled = true;
      try {
        await api(`/api/${session.kind}/password`, { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
        form.reset(); toast('Password updated');
      } catch (ex) { err.textContent = ex.message; err.classList.add('on'); }
      b.disabled = false;
    });
  }

  /* ---------------- TALENT ----------------
     A creator's account: the campaigns the BRXDGE team put them on (with a
     "Next up" banner for the nearest deadline), campaigns open to every
     creator that they can join, their application, details and media kit. */
  const TST = { draft: 'Planning', active: 'Active', review: 'In review', wrapping: 'Wrapping up', completed: 'Completed' };
  const LIVE = ['active', 'review', 'wrapping'];
  const logoTag = (c) => `<span class="logo" aria-hidden="true">${c.brandLogo ? `<img src="${esc(c.brandLogo)}" alt="">` : esc(initials(c.brandName))}</span>`;
  function campPlan(c, extra = '') {
    return `${c.brief ? `<h4>Brief</h4><p class="cp-brief">${esc(c.brief)}</p>` : '<p class="empty" style="margin-top:8px">The brief is on its way.</p>'}
      ${c.requirements.length ? `<h4>Checklist</h4><ul class="cp-check">${c.requirements.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${extra}`;
  }
  function talentCamp(c) {
    const [dueText, late] = due(c);
    const meta = [c.brandName, c.platforms.join(' · ')].filter(Boolean).join(' · ');
    return `<article class="tc" id="tc-${c.id}" tabindex="-1">
      <div class="cp-top">${logoTag(c)}
        <div class="cp-hd"><h3>${esc(c.name)}</h3><p class="meta">${esc(meta)}</p>${dueText ? `<p class="cp-due ${late}">${esc(dueText)}</p>` : ''}</div>
        <span class="cp-st ${esc(c.status)}">${esc(TST[c.status] || c.status)}</span>
      </div>
      <p class="tc-me">Your progress: <b>${c.submitted} submitted</b> · <b>${c.approved} approved</b></p>
      <details class="cp-more" data-brief="${c.id}"><summary>Brief and checklist</summary><div class="cp-plan">${campPlan(c, c.deliverables ? `<p class="cp-small">${plural(c.deliverables, 'deliverable')} in total${c.creatorCount > 1 ? `, across ${c.creatorCount} creators` : ''}.</p>` : '')}</div></details>
    </article>`;
  }
  function openCamp(c) {
    const [dueText, late] = due(c);
    return `<article class="tc" id="oc-${c.id}">
      <div class="cp-top">${logoTag(c)}
        <div class="cp-hd"><h3>${esc(c.name)}</h3><p class="meta">${esc([c.brandName, c.platforms.join(' · ')].filter(Boolean).join(' · '))}</p>${dueText ? `<p class="cp-due ${late}">${esc(dueText)}</p>` : ''}</div>
      </div>
      <details class="cp-more"><summary>Brief and checklist</summary><div class="cp-plan">${campPlan(c)}</div></details>
      <div class="cp-acts"><button class="btn sm" type="button" data-join="${c.id}">Join this campaign</button></div>
    </article>`;
  }

  function renderTalent(a, focusId) {
    header(a.name);
    document.title = 'Your account | BRXDGE';
    const status = a.status;
    const welcome = new URLSearchParams(location.search).get('welcome');
    const steps = [
      ['Account created', fmtDate(a.createdAt), 'done'],
      ['Under review', status === 'pending' ? 'The BRXDGE team looks at your channels and content.' : status === 'declined' ? 'Reviewed' : 'Reviewed', status === 'pending' ? 'now' : 'done'],
      [status === 'declined' ? 'Not a fit right now' : 'Approved', status === 'approved' ? 'Welcome to the roster. Your manager will be in touch.' : status === 'declined' ? 'Thanks for applying. You are welcome to apply again as your channels grow.' : 'We email you as soon as it happens.', status === 'pending' ? '' : 'done'],
    ];
    const badge = { pending: 'Under review', approved: 'Approved', declined: 'Not approved' }[status] || status;
    const work = a.work || { mine: [], open: [] };
    const byDue = (x, y) => (x.deadline || '9999').localeCompare(y.deadline || '9999') || x.name.localeCompare(y.name);
    const rank = (c) => (LIVE.includes(c.status) ? 0 : c.status === 'draft' ? 1 : 2);
    const mine = work.mine.slice().sort((x, y) => rank(x) - rank(y) || byDue(x, y));
    const open = work.open.slice().sort(byDue);
    // the live campaign due soonest
    const next = mine.filter((c) => LIVE.includes(c.status)).sort(byDue)[0];
    let nextLine = '';
    if (next) {
      const [d] = due(next);
      nextLine = `${esc(next.name)}${d ? ` · ${esc(d)}` : ''}`;
    }
    const application = `
          <section class="card">
            <h2>Application</h2>
            <p class="sub">Where things stand.</p>
            <ol class="steps">${steps.map(([t, s2, c], i) => `<li class="${c}"><span class="dot">${c === 'done' ? '✓' : i + 1}</span><span><b>${t}</b><small>${esc(s2)}</small></span></li>`).join('')}</ol>
          </section>`;
    const campaigns = `
          <section class="card">
            <h2>Your campaigns</h2>
            <p class="sub">Campaigns the BRXDGE team put you on.</p>
            ${mine.length ? `<div class="tcs">${mine.map(talentCamp).join('')}</div>` : `<p class="empty">Nothing yet. When the team puts you on a campaign, it shows up here with its brief.</p>`}
          </section>
          ${open.length ? `<section class="card">
            <h2>Open campaigns</h2>
            <p class="sub">Open to every BRXDGE creator. Join one and the team will be in touch.</p>
            <div class="tcs">${open.map(openCamp).join('')}</div>
          </section>` : ''}
          ${a.campaigns.length ? `<section class="card">
            <h2>Past brand campaigns</h2>
            <p class="sub">Brand reports you appear in.</p>
            <div class="list">${a.campaigns.map((c) => `<div class="it"><span><b>${esc(c.title || c.brandName)}</b><br><small>${esc(c.brandName)}</small></span><small>${esc(fmtDate(c.updatedAt))}</small></div>`).join('')}</div>
          </section>` : ''}`;
    main.innerHTML = `
      <div class="hello">
        <h1 class="disp">${welcome ? 'You are in' : 'Hi'}, ${esc(first(a.name))}</h1>
        <p>${welcome ? 'Your account is ready and your application is with the BRXDGE team.' : 'Your BRXDGE talent account.'}</p>
        <span class="badge ${esc(status)}">${esc(badge)}</span>
      </div>
      ${next ? `<section class="nx" aria-label="Next up">
        <p class="nx-k">Next up</p>
        <h2 class="disp">${esc(next.brandName)}</h2>
        <p class="nx-l">${nextLine}</p>
        <div class="nx-a"><button class="btn" type="button" data-read="${next.id}">Read the brief</button>${mine.length > 1 ? `<a class="nx-all" href="#yours">All your campaigns (${mine.length})</a>` : ''}</div>
      </section>` : ''}
      <div class="grid2">
        <div id="yours">
          ${status === 'approved' || mine.length ? campaigns + application : application + campaigns}
          <section class="card">
            <h2>Your details</h2>
            <p class="sub">Email: ${esc(a.email)}</p>
            <form id="profileForm" novalidate>
              <div class="alert bad" id="profErr" role="alert"></div>
              <div class="f"><label for="pName">Full name</label><input id="pName" value="${esc(a.name)}" autocomplete="name" maxlength="120"></div>
              <div class="row2">
                <div class="f"><label for="pPlatform">Main platform</label><select id="pPlatform">${PLATFORMS.map((p) => `<option ${p === a.platform ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
                <div class="f"><label for="pHandle">Handle or profile link</label><input id="pHandle" value="${esc(a.handle)}" maxlength="200" autocapitalize="none" spellcheck="false"></div>
              </div>
              <div class="f"><label for="pNiche">Niche</label><input id="pNiche" value="${esc(a.niche)}" maxlength="80"></div>
              <button class="btn" type="submit">Save details</button>
            </form>
          </section>
        </div>
        <div>
          <section class="card">
            <h2>Media kit</h2>
            ${a.profile ? `
              <div class="kit"><span class="ph">${a.profile.photo ? `<img src="${esc(a.profile.photo)}" alt="">` : esc(initials(a.profile.name))}</span><span><b>${esc(a.profile.name)}</b><br><small style="color:var(--mute)">${esc(a.profile.niche || 'BRXDGE talent')}</small></span></div>
              <p style="margin-top:16px"><a class="btn block" href="/?talent=${encodeURIComponent(a.profile.slug)}">View your media kit</a></p>`
            : `<p class="empty">${status === 'approved' ? 'Your manager is setting up your media kit. It will appear here once it is live.' : 'Once you are approved, your BRXDGE media kit appears here.'}</p>`}
          </section>
          ${pwCard}
        </div>
      </div>`;
    if (welcome) history.replaceState(null, '', '/account');
    $('#profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#profErr'); err.classList.remove('on');
      const b = e.target.querySelector('[type=submit]'); b.disabled = true;
      try {
        const updated = await api('/api/talent/me', { method: 'POST', body: JSON.stringify({ name: $('#pName').value, platform: $('#pPlatform').value, handle: $('#pHandle').value, niche: $('#pNiche').value }) });
        header(updated.name); toast('Details saved');
      } catch (ex) { err.textContent = ex.message; err.classList.add('on'); }
      b.disabled = false;
    });
    // "Read the brief": open that campaign's brief and take them to it
    main.querySelectorAll('[data-read]').forEach((btn) => btn.addEventListener('click', () => {
      const d = main.querySelector(`details[data-brief="${btn.dataset.read}"]`);
      if (!d) return;
      d.open = true;
      d.closest('.tc').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      d.querySelector('summary').focus({ preventScroll: true });
    }));
    main.querySelectorAll('[data-join]').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const fresh = await api(`/api/talent/campaigns/${btn.dataset.join}/join`, { method: 'POST', body: '{}' });
        const c = fresh.work.mine.find((x) => String(x.id) === btn.dataset.join);
        renderTalent(fresh, btn.dataset.join);
        toast(c ? `You joined ${c.name}. The BRXDGE team will be in touch.` : 'You joined the campaign.');
      } catch (ex) { btn.disabled = false; toast(ex.message); }
    }));
    wirePw();
    if (focusId) { const el = document.getElementById(`tc-${focusId}`); if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); } }
  }

  /* ---------------- BRAND ----------------
     The campaigns the BRXDGE team shared with this login (staff tick them
     in the Campaign Workspace): the plan, who's on it and how far along it
     is. The brand approves each one or asks for changes, and opens the
     brand report linked to it. Reports shared directly are listed after. */
  const CST = { draft: 'Draft', active: 'Active', review: 'In review', wrapping: 'Wrapping up', completed: 'Completed' };
  const DAY = 864e5;
  // deadlines are plain dates (2027-01-30): read them as local days
  const ymd = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function due(c) {
    const t = ymd(c.deadline);
    if (!t) return ['', ''];
    const day = t.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    if (c.status === 'completed') return [`Final deadline ${day}`, ''];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const n = Math.round((t - now) / DAY);
    if (n < 0) return [`Due ${day} · ${plural(-n, 'day')} overdue`, 'late'];
    if (n === 0) return [`Due today, ${day}`, 'late'];
    return [`Due ${day} · ${plural(n, 'day')} left`, n <= 5 ? 'late' : ''];
  }
  const lastReview = (c) => (c.reviews.length ? c.reviews[c.reviews.length - 1] : null);
  const needsReview = (c) => c.status !== 'completed' && !lastReview(c);
  const bar = (label, n, y, cls) => `<div class="cp-pb"><span>${label}: <b>${y ? `${n} of ${y}` : n}</b></span><div class="cp-tr"><i class="${cls}" style="width:${y ? Math.min(100, Math.round(n / y * 100)) : 0}%"></i></div></div>`;

  function reviewBox(c) {
    const r = lastReview(c);
    const open = c.status !== 'completed';
    const who = (x) => (x.mine ? 'You' : esc(x.by));
    const ask = `<form class="cp-ask" data-id="${c.id}" hidden novalidate>
        <div class="f"><label for="note-${c.id}">What should change?</label><textarea id="note-${c.id}" rows="4" maxlength="1000" placeholder="For example: swap the second requirement, or move the deadline a week."></textarea></div>
        <div class="alert bad" role="alert"></div>
        <div class="cp-acts"><button class="btn sm" type="submit">Send to BRXDGE</button><button class="btn ghost sm" type="button" data-cancel>Cancel</button></div>
      </form>`;
    if (!r) {
      if (!open) return '';
      return `<div class="cp-rv" id="rv-${c.id}" tabindex="-1"><b>Does this plan look right?</b><p>Approve it, or tell the BRXDGE team what to change.</p>
        <div class="cp-acts"><button class="btn sm" type="button" data-approve="${c.id}">Approve</button><button class="btn ghost sm" type="button" data-ask="${c.id}">Ask for changes</button></div>${ask}</div>`;
    }
    const when = esc(fmtDate(r.at));
    if (r.state === 'approved') {
      return `<div class="cp-rv ok" id="rv-${c.id}" tabindex="-1"><b>✓ ${who(r)} approved this plan</b><small>${when}</small>${r.note ? `<p class="cp-note">${esc(r.note)}</p>` : ''}
        ${open ? `<div class="cp-acts"><button class="btn ghost sm" type="button" data-ask="${c.id}">Ask for changes</button></div>${ask}` : ''}</div>`;
    }
    return `<div class="cp-rv warn" id="rv-${c.id}" tabindex="-1"><b>${who(r)} asked for changes</b><small>${when}</small><p class="cp-note">${esc(r.note)}</p>
      ${open ? `<p>The BRXDGE team will update the plan. Approve it once it looks right.</p>
      <div class="cp-acts"><button class="btn sm" type="button" data-approve="${c.id}">Approve now</button><button class="btn ghost sm" type="button" data-ask="${c.id}">Add another note</button></div>${ask}` : ''}</div>`;
  }

  function campCard(c) {
    const t = c.creators.reduce((x, y) => ({ s: x.s + y.submitted, a: x.a + y.approved }), { s: 0, a: 0 });
    const [dueText, late] = due(c);
    const meta = [c.platforms.join(' · '), c.deliverables ? plural(c.deliverables, 'deliverable') : ''].filter(Boolean).join(' · ');
    const plan = `
      ${c.brief ? `<h4>Brief</h4><p class="cp-brief">${esc(c.brief)}</p>` : ''}
      ${c.requirements.length ? `<h4>Review checklist</h4><ul class="cp-check">${c.requirements.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <h4>Creators</h4>
      ${c.creators.length ? `<table class="cp-crs"><thead><tr><th>Creator</th><th>Submitted</th><th>Approved</th></tr></thead><tbody>${c.creators.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.submitted}</td><td>${x.approved}</td></tr>`).join('')}</tbody></table>` : '<p class="empty" style="margin-top:4px">The team is still choosing creators.</p>'}
      ${c.approver ? `<p class="cp-small">Client approver: ${esc(c.approver)}</p>` : ''}`;
    return `<article class="cp" data-camp="${c.id}">
      <div class="cp-top">
        <span class="logo" aria-hidden="true">${c.brandLogo ? `<img src="${esc(c.brandLogo)}" alt="">` : esc(initials(c.brandName))}</span>
        <div class="cp-hd"><h3>${esc(c.name)}</h3>${meta ? `<p class="meta">${esc(meta)}</p>` : ''}${dueText ? `<p class="cp-due ${late}">${esc(dueText)}</p>` : ''}</div>
        <span class="cp-st ${esc(c.status)}">${esc(CST[c.status] || c.status)}</span>
      </div>
      <div class="cp-prog">${bar('Submitted', t.s, c.deliverables, '')}${bar('Approved', t.a, c.deliverables, 'g')}</div>
      ${reviewBox(c)}
      <details class="cp-more" ${needsReview(c) ? 'open' : ''}><summary>The plan: brief, checklist and creators</summary><div class="cp-plan">${plan}</div></details>
      ${c.report ? `<div class="cp-foot"><button class="btn ghost sm" type="button" data-open="${esc(c.report.id)}" data-camp-report="${c.id}">Open the report</button></div>` : ''}
    </article>`;
  }

  function openReport(r) {
    if (!r || !r.slug) return toast('This report is not ready yet.');
    // report.js remembers an unlocked passcode under this exact key for
    // the tab's session, so saving it here opens the report straight
    // past its passcode screen. Same tab on purpose: sessionStorage is
    // per tab.
    try { sessionStorage.setItem(`brxdge-report-passcode:slug:${r.slug}`, r.passcode); } catch (e) { /* they'll see the passcode screen instead */ }
    location.assign(`/${encodeURIComponent(r.slug)}-report`);
  }

  function renderBrand(a, focusId) {
    const name = a.contactName || a.brandName;
    header(name);
    document.title = `${a.brandName} | BRXDGE`;
    const order = (c) => (needsReview(c) ? 0 : (lastReview(c) || {}).state === 'changes' && c.status !== 'completed' ? 1 : c.status === 'completed' ? 3 : 2);
    const camps = a.campaigns.slice().sort((x, y) => order(x) - order(y) || (x.deadline || '9999').localeCompare(y.deadline || '9999') || x.name.localeCompare(y.name));
    const waiting = camps.filter(needsReview).length;
    const reports = a.reports.length ? `<div class="reports">${a.reports.map((r) => `
        <article class="rep">
          <span class="logo">${r.brandLogo ? `<img src="${esc(r.brandLogo)}" alt="">` : esc(initials(r.brandName))}</span>
          <div><h3>${esc(r.title || r.brandName)}</h3><p class="meta">${r.creatorCount} creator${r.creatorCount === 1 ? '' : 's'} · ${r.postCount} post${r.postCount === 1 ? '' : 's'}${r.updatedAt ? ` · updated ${esc(fmtDate(r.updatedAt))}` : ''}</p></div>
          <button class="btn" data-open="${esc(r.id)}">Open report</button>
        </article>`).join('')}</div>` : '';
    main.innerHTML = `
      <div class="hello">
        <h1 class="disp">Welcome, ${esc(first(name))}</h1>
        <p>${esc(a.brandName)} campaigns with BRXDGE. Review each plan, follow its progress and open its report.</p>
        ${waiting ? `<span class="badge pending">${plural(waiting, 'campaign')} waiting for your review</span>` : ''}
      </div>
      ${camps.length ? `<h2 class="cp-sec">Campaigns <span>${camps.length}</span></h2><div class="cps">${camps.map((c) => campCard(c)).join('')}</div>`
        : `<section class="card" style="margin-top:28px"><h2>No campaigns yet</h2><p class="sub">Your BRXDGE manager shares each campaign here, so you can review the plan and follow it.</p></section>`}
      ${reports ? `<h2 class="cp-sec">${camps.length ? 'Other reports' : 'Reports'} <span>${a.reports.length}</span></h2>${reports}` : ''}
      <div style="max-width:520px;margin-top:28px">${pwCard}</div>`;
    main.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
      const camp = btn.dataset.campReport ? a.campaigns.find((c) => String(c.id) === btn.dataset.campReport) : null;
      openReport(camp ? camp.report : a.reports.find((x) => x.id === btn.dataset.open));
    }));
    wireReviews(a);
    wirePw();
    if (focusId) { const el = document.getElementById(`rv-${focusId}`); if (el) el.focus({ preventScroll: false }); }
  }

  function wireReviews(a) {
    async function send(id, state, note, btn, err) {
      btn.disabled = true;
      try {
        const fresh = await api(`/api/brand/campaigns/${id}/review`, { method: 'POST', body: JSON.stringify({ state, note }) });
        renderBrand(fresh, id);
        toast(state === 'approved' ? 'Approved. The BRXDGE team has been told.' : 'Sent. The BRXDGE team will update the plan.');
      } catch (ex) {
        btn.disabled = false;
        if (err) { err.textContent = ex.message; err.classList.add('on'); } else toast(ex.message);
      }
    }
    main.querySelectorAll('[data-approve]').forEach((btn) => btn.addEventListener('click', () => send(btn.dataset.approve, 'approved', '', btn)));
    main.querySelectorAll('[data-ask]').forEach((btn) => btn.addEventListener('click', () => {
      const form = main.querySelector(`.cp-ask[data-id="${btn.dataset.ask}"]`);
      form.hidden = false;
      btn.closest('.cp-acts').hidden = true;
      form.querySelector('textarea').focus();
    }));
    main.querySelectorAll('.cp-ask').forEach((form) => {
      const err = form.querySelector('.alert');
      form.querySelector('[data-cancel]').addEventListener('click', () => {
        form.hidden = true; err.classList.remove('on');
        const acts = form.parentElement.querySelector('.cp-acts');
        acts.hidden = false;
        const back = acts.querySelector('[data-ask]'); if (back) back.focus();
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        err.classList.remove('on');
        const note = form.querySelector('textarea').value.trim();
        if (!note) { err.textContent = 'Tell the team what to change.'; err.classList.add('on'); form.querySelector('textarea').focus(); return; }
        send(form.dataset.id, 'changes', note, form.querySelector('[type=submit]'), err);
      });
    });
  }

  (async () => {
    const intro = window.BrxIntro; // the BRXDGE workspace intro (intro.js)
    try {
      const me = await api(`/api/${session.kind}/me`);
      session.kind === 'brand' ? renderBrand(me) : renderTalent(me);
      if (intro) intro.done();
    } catch (e) {
      if (e.message === 'Signed out') return;
      main.innerHTML = `<div class="loading"><p>We couldn't load your account. <a href="">Try again</a></p></div>`;
      if (intro) intro.fail('We couldn\'t load your account.');
    }
  })();
})();
