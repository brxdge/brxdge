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

  /* ---------------- TALENT ---------------- */
  function renderTalent(a) {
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
    main.innerHTML = `
      <div class="hello">
        <h1 class="disp">${welcome ? 'You are in' : 'Hi'}, ${esc(first(a.name))}</h1>
        <p>${welcome ? 'Your account is ready and your application is with the BRXDGE team.' : 'Your BRXDGE talent account.'}</p>
        <span class="badge ${esc(status)}">${esc(badge)}</span>
      </div>
      <div class="grid2">
        <div>
          <section class="card">
            <h2>Application</h2>
            <p class="sub">Where things stand.</p>
            <ol class="steps">${steps.map(([t, s, c], i) => `<li class="${c}"><span class="dot">${c === 'done' ? '✓' : i + 1}</span><span><b>${t}</b><small>${esc(s)}</small></span></li>`).join('')}</ol>
          </section>
          <section class="card">
            <h2>Your campaigns</h2>
            <p class="sub">Brand campaigns you have been part of with BRXDGE.</p>
            ${a.campaigns.length ? `<div class="list">${a.campaigns.map((c) => `<div class="it"><span><b>${esc(c.title || c.brandName)}</b><br><small>${esc(c.brandName)}</small></span><small>${esc(fmtDate(c.updatedAt))}</small></div>`).join('')}</div>` : `<p class="empty">Nothing yet. Campaigns show up here once you post for one.</p>`}
          </section>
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
    wirePw();
  }

  /* ---------------- BRAND ---------------- */
  function renderBrand(a) {
    const name = a.contactName || a.brandName;
    header(name);
    document.title = `${a.brandName} | BRXDGE`;
    main.innerHTML = `
      <div class="hello">
        <h1 class="disp">Welcome, ${esc(first(name))}</h1>
        <p>${esc(a.brandName)} campaign reports. Open one to see every creator, every post and live performance.</p>
      </div>
      ${a.reports.length ? `<div class="reports">${a.reports.map((r) => `
        <article class="rep">
          <span class="logo">${r.brandLogo ? `<img src="${esc(r.brandLogo)}" alt="">` : esc(initials(r.brandName))}</span>
          <div><h3>${esc(r.title || r.brandName)}</h3><p class="meta">${r.creatorCount} creator${r.creatorCount === 1 ? '' : 's'} · ${r.postCount} post${r.postCount === 1 ? '' : 's'}${r.updatedAt ? ` · updated ${esc(fmtDate(r.updatedAt))}` : ''}</p></div>
          <button class="btn" data-open="${esc(r.id)}">Open report</button>
        </article>`).join('')}</div>`
      : `<section class="card" style="margin-top:28px"><h2>No reports yet</h2><p class="sub">Your BRXDGE manager adds campaign reports here as soon as they are ready.</p></section>`}
      <div style="max-width:520px;margin-top:28px">${pwCard}</div>`;
    main.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
      const r = a.reports.find((x) => x.id === btn.dataset.open);
      if (!r || !r.slug) return toast('This report is not ready yet.');
      // report.js remembers an unlocked passcode under this exact key for
      // the tab's session, so saving it here opens the report straight
      // past its passcode screen. Same tab on purpose: sessionStorage is
      // per tab.
      try { sessionStorage.setItem(`brxdge-report-passcode:slug:${r.slug}`, r.passcode); } catch (e) { /* they'll see the passcode screen instead */ }
      location.assign(`/${encodeURIComponent(r.slug)}-report`);
    }));
    wirePw();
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
