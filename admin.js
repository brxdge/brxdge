/* ============================================================
   BRXDGE ADMIN DASHBOARD
   IS_LOCAL / API are now defined once in config.js, loaded by a
   <script> tag in admin.html right before this file — this used to be
   its own hardcoded copy of the URL that drifted out of sync with
   script.js's copy (this dashboard was pointed at an old, dead Render
   deployment while the public site had already moved to Railway,
   silently reading/writing a completely different set of data). See
   config.js for the full story.
   ============================================================ */
const TOKEN_KEY = 'brxdge-admin-token';
let token = null;
let me = { username: '' }; 

let rosterData = [];
let managersData = [];
let messagesData = [];
let adminsData = [];
let brandsData = [];
let blogData = [];
let campaignsData = [];
let reportsData = [];
// Portal Accounts page: talent sign-ups + brand logins (see talent-backend/portal.js)
let portalData = { talents: [], brands: [], reports: [], roster: [] };
let portalFilter = 'pending';

try { token = sessionStorage.getItem(TOKEN_KEY); } catch(e) {}

/* ---------------- TOAST ---------------- */
function showToast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------------- API HELPER ---------------- */
async function api(path, opts = {}){
  const headers = Object.assign({}, opts.headers || {});
  if(token) headers['Authorization'] = `Bearer ${token}`;
  if(opts.body && !(opts.body instanceof FormData)){
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(API + path, Object.assign({}, opts, { headers }));
  if(res.status === 401){
    signOut();
    throw new Error('Session expired');
  }
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if(!res.ok){
    const message = (data && data.error) ? data.error : (typeof data === 'string' ? data : 'Request failed');
    throw new Error(message);
  }
  return data;
}

/* ---------------- AUTH ---------------- */
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  errEl.classList.remove('show');
  const btn = e.target.querySelector('button');
  btn.disabled = true;

  try {
    const res = await fetch(API + '/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if(!res.ok || !data.ok){
      errEl.textContent = data.error || 'Incorrect username or password';
      errEl.classList.add('show');
      return;
    }
    token = data.token;
    try { sessionStorage.setItem(TOKEN_KEY, token); } catch(e){}
    await enterDashboard();
  } catch(err){
    errEl.textContent = 'Could not reach the server — is it running?';
    errEl.classList.add('show');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('signOutBtn').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch(e){}
  signOut();
});

function signOut(){
  token = null;
  try { sessionStorage.removeItem(TOKEN_KEY); } catch(e){}
  document.getElementById('dashboard').classList.remove('show');
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('loginPassword').value = '';
}

async function enterDashboard(){
  try {
    me = await api('/api/me');
  } catch(err){
    return; // signOut() already fired inside api() on 401
  }
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('dashboard').classList.add('show');
  document.getElementById('whoamiName').textContent = me.username;
  await Promise.all([loadRoster(), loadManagers(), loadBrands(), loadMessages(), loadBlog(), loadCampaigns(), loadReports(), loadPortal()]);
  renderTalentPage();
  renderManagersPage();
  renderBrandsPage();
  renderMessagesPage();
  renderProfilePage();
  renderCampaignsPage();
  renderBlogPage();
  renderReportsPage();
  renderPortalPage();
}

/* ---------------- NAVIGATION ---------------- */
document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item[data-page]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    document.getElementById('page-' + btn.dataset.page).style.display = 'block';
  });
});

/* ---------------- DATA LOADERS ---------------- */
async function loadRoster(){ rosterData = await api('/api/roster'); }
async function loadManagers(){ managersData = await api('/api/managers'); }
async function loadBrands(){
  // Caught locally (unlike the other loaders) so that if the live backend
  // hasn't been redeployed with the new /api/brands route yet — or that
  // one request hiccups for any other reason — it can't reject the
  // Promise.all() in enterDashboard() and take the whole dashboard down
  // with it. renderBrandsPage() already handles an empty brandsData with
  // a friendly "No brands yet" state.
  try {
    brandsData = await api('/api/brands');
  } catch(err){
    console.error('Failed to load brands:', err);
    brandsData = [];
  }
}
async function loadBlog(){
  // Same "catch locally" reasoning as loadBrands() above.
  try {
    blogData = await api('/api/blog');
  } catch(err){
    console.error('Failed to load blog posts:', err);
    blogData = [];
  }
}
async function loadCampaigns(){
  try {
    campaignsData = await api('/api/campaigns');
  } catch(err){
    console.error('Failed to load campaigns:', err);
    campaignsData = [];
  }
}
async function loadReports(){
  try {
    reportsData = await api('/api/campaign-reports');
  } catch(err){
    console.error('Failed to load campaign reports:', err);
    reportsData = [];
  }
}
async function loadMessages(){
  messagesData = await api('/api/contact-messages');
  updateMessagesBadge();
}
function updateMessagesBadge(){
  const badge = document.getElementById('messagesBadge');
  if(messagesData.length > 0){
    badge.style.display = 'inline-block';
    badge.textContent = messagesData.length;
  } else {
    badge.style.display = 'none';
  }
}

/* ---------------- SHARED HELPERS ---------------- */
// Matches the public site's talentPhotoUrl() fallback (script.js) — a
// talent/manager without an uploaded photo yet used to render as a bare
// `src=""`, which the browser resolves to the current page URL and shows
// as a broken-image icon. Falling back to the same generated placeholder
// the public site already uses keeps the admin preview honest (what you
// see here is what a visitor actually sees) instead of just looking broken.
function photoOrFallback(entry){
  const p = entry && entry.photo ? String(entry.photo).trim() : '';
  if(p) return p;
  const seed = (entry && (entry.seed || entry.name)) || 'X';
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=c8302c,f0c239,fff8e9`;
}
function formatFollowers(n){ return n || '0'; }
function escapeHtml(str){
  return (str || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function slugify(str){
  return (str||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
}

// Full-color platform icon, matching the public site's look.
function platformIconColor(p){
  const uid = Math.random().toString(36).slice(2,9);
  const icons = {
    'Instagram': `<defs><linearGradient id="a${uid}" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FFDD55"/><stop offset="26%" stop-color="#FF543E"/><stop offset="60%" stop-color="#C837AB"/><stop offset="100%" stop-color="#5B51D8"/></linearGradient></defs><rect width="34" height="34" rx="9" fill="url(#a${uid})"/><rect x="9" y="9" width="16" height="16" rx="5" stroke="#fff" stroke-width="1.8" fill="none"/><circle cx="17" cy="17" r="4.2" stroke="#fff" stroke-width="1.8" fill="none"/><circle cx="22.3" cy="11.7" r="1.1" fill="#fff"/>`,
    'TikTok': `<rect width="34" height="34" rx="9" fill="#000"/><path d="M21 8.2c.5 3 2.6 4.9 5 5.2" stroke="#25F4EE" stroke-width="1.9" fill="none" stroke-linecap="round" transform="translate(-1.3,0)"/><path d="M19.7 8c.5 3 2.6 4.9 5 5.2" stroke="#FE2C55" stroke-width="1.9" fill="none" stroke-linecap="round" transform="translate(1.3,0)"/><path d="M20 8v12.3a3.9 3.9 0 1 1-3-3.8" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round"/>`,
    'YouTube': `<rect width="34" height="34" rx="9" fill="#FF0000"/><path d="M14.5 12.3l8 4.7-8 4.7z" fill="#fff"/>`,
    'Twitter / X': `<rect width="34" height="34" rx="9" fill="#000"/><path d="M9 9l16 16M25 9L9 25" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
    'Facebook': `<rect width="34" height="34" rx="9" fill="#1877F2"/><path d="M19.6 12.1h2.1V8.8h-2.8c-2.4 0-4 1.6-4 4.3V15H12v3.4h2.9V27h3.6v-8.6h2.7l.4-3.4h-3.1v-1.4c0-.9.4-1.5 1.1-1.5z" fill="#fff"/>`,
    'Snapchat': `<rect width="34" height="34" rx="9" fill="#FFFC00"/><path d="M17 8.6c2.9 0 4.9 2.1 4.9 5.2 0 1.2 0 2.3.3 3.1.4.8 1.1 1.1 1.9 1.5.5.2.5.9 0 1.1-.6.4-1.4.6-1.4 1.1 0 .3.3.9.9 1.5-.2.6-1.1.9-1.9 1-.1.6-.3 1.2-1.1 1.2-.8 0-1.2-.3-2.2-.3-1 0-1.6.7-2.4.7s-1.5-.7-2.4-.7c-1 0-1.4.3-2.2.3-.8 0-1-.6-1.1-1.2-.8-.1-1.7-.4-1.9-1 .6-.6.9-1.2.9-1.5 0-.5-.8-.7-1.4-1.1-.5-.2-.5-.9 0-1.1.8-.4 1.5-.7 1.9-1.5.3-.8.3-1.9.3-3.1 0-3.1 2-5.2 4.9-5.2z" fill="#000" fill-opacity="0.82"/>`,
    'Twitch': `<rect width="34" height="34" rx="9" fill="#9146FF"/><path d="M11.2 8.5h13v9.6l-3.2 3.2h-3l-2.4 2.4h-2.1v-2.4h-2.3V8.5z" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M18 12v4M21.6 12v4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`,
    'LinkedIn': `<rect width="34" height="34" rx="9" fill="#0A66C2"/><circle cx="11.6" cy="11.2" r="1.6" fill="#fff"/><rect x="10.3" y="14.7" width="2.6" height="10.1" fill="#fff"/><path d="M16.4 14.7h2.5v1.4c.6-1 1.7-1.7 3.2-1.7 2.5 0 4 1.6 4 4.9v6.3h-2.6v-5.9c0-1.6-.6-2.6-2-2.6-1.1 0-1.8.8-2.1 1.6-.1.2-.1.6-.1 1v5.9h-2.6V14.7z" fill="#fff"/>`,
    'Pinterest': `<rect width="34" height="34" rx="9" fill="#E60023"/><path d="M17 8.4c-4.7 0-7.2 3.3-7.2 6.7 0 1.6.9 3.6 2.3 4.3.2.1.4 0 .4-.2l.3-1.2c.1-.3 0-.4-.1-.6-.6-.7-1-1.7-1-2.9 0-3.7 2.8-6.3 6.4-6.3 3.1 0 4.9 1.9 4.9 4.5 0 3.4-1.5 6.2-3.6 6.2-1.2 0-2.1-1-1.8-2.2.3-1.4.9-2.9.9-4 0-.9-.5-1.6-1.5-1.6-1.2 0-2.2 1.2-2.2 2.9 0 1 .4 1.7.4 1.7s-1.3 5.1-1.5 6c-.4 1.7-.1 3.7 0 3.9.1.1.1.1.2 0 .1-.1 1.3-1.6 1.7-3.1.1-.5.7-2.7.7-2.7.3.6 1.4 1.2 2.5 1.2 3.3 0 5.8-3 5.8-6.9.1-3.7-3-6.6-7.4-6.6z" fill="#fff"/>`,
    'Threads': `<rect width="34" height="34" rx="9" fill="#000"/><path d="M12.4 11.3c2.3-1.3 5.7-.8 6.3 2.2.5 2.5-.7 5.4-3.8 5.4-2 0-3.2-1.1-3.2-2.6 0-1.7 1.9-2.5 4-2.5 1.8 0 2.9.5 3.5 1.2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    'Other': `<rect width="34" height="34" rx="9" fill="#6b6b6b"/><path d="M13.5 17a3.5 3.5 0 0 1 3.5-3.5H19a3.5 3.5 0 1 1 0 7h-1.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M20.5 17a3.5 3.5 0 0 1-3.5 3.5H15a3.5 3.5 0 1 1 0-7h1.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg width="30" height="30" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg">${icons[p] || icons['Other']}</svg>`;
}

/* ============================================================
   PAGE: TALENT MEDIA KITS
   ============================================================ */
function totalReach(socials){
  return (socials || []).reduce((sum, s) => {
    const n = parseFollowerCount(s.followers);
    return sum + n;
  }, 0);
}
function parseFollowerCount(str){
  if(!str) return 0;
  const m = String(str).trim().match(/^([\d.]+)\s*(K|M|B)?$/i);
  if(!m) return 0;
  let n = parseFloat(m[1]);
  const suffix = (m[2] || '').toUpperCase();
  if(suffix === 'K') n *= 1e3;
  if(suffix === 'M') n *= 1e6;
  if(suffix === 'B') n *= 1e9;
  return n;
}
function formatReach(n){
  if(n >= 1e9) return (n/1e9).toFixed(1).replace(/\.0$/,'') + 'B';
  if(n >= 1e6) return (n/1e6).toFixed(1).replace(/\.0$/,'') + 'M';
  if(n >= 1e3) return (n/1e3).toFixed(1).replace(/\.0$/,'') + 'K';
  return String(Math.round(n));
}

function renderTalentPage(){
  const grandTotalReach = rosterData.reduce((sum, t) => sum + totalReach(t.socials), 0);
  const niches = new Set(rosterData.map(t => t.niche).filter(Boolean));

  document.getElementById('page-talent').innerHTML = `
    <h1 class="page-title">Talent Media Kits</h1>
    <p class="page-sub">Add, edit, and remove talent profiles shown on the public site.</p>

    <div class="stat-row">
      <div class="stat-card"><div class="lbl">Total Talent</div><div class="val">${rosterData.length}</div></div>
      <div class="stat-card"><div class="lbl">Combined Reach</div><div class="val">${formatReach(grandTotalReach)}</div></div>
      <div class="stat-card"><div class="lbl">Categories</div><div class="val">${niches.size}</div></div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div><h2>All Talent</h2><p>${rosterData.length} profile${rosterData.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addTalentBtn" style="width:auto;">+ Add Talent</button>
      </div>
      <div class="talent-grid" id="talentGrid"></div>
    </div>
  `;
  document.getElementById('addTalentBtn').addEventListener('click', () => openTalentModal(null));

  const grid = document.getElementById('talentGrid');
  if(!rosterData.length){
    grid.innerHTML = `<p style="color:var(--muted); font-size:14px;">No talent yet — add your first one above.</p>`;
    return;
  }
  grid.innerHTML = rosterData.map(t => `
    <div class="talent-card${t.hidden ? ' talent-card--hidden' : ''}">
      ${t.hidden ? '<span class="talent-card-hidden-badge">Hidden</span>' : ''}
      <img src="${photoOrFallback(t)}" alt="${escapeHtml(t.name)}" onerror="this.style.background='#eee'">
      <div class="talent-card-body">
        <div class="talent-card-name">${escapeHtml(t.name)}</div>
        <div class="talent-card-niche">${escapeHtml(t.niche || '')}</div>
        <div class="platform-row">${(t.socials||[]).slice(0,5).map(s => `<span class="p-pill">${platformIconColor(s.platform)}</span>`).join('')}</div>
        <div class="talent-card-actions">
          <button class="btn btn-ghost btn-sm" data-edit="${t.id}">Edit Media Kit</button>
          <button class="btn btn-ghost btn-sm" data-toggle-hidden="${t.id}">${t.hidden ? 'Show' : 'Hide'}</button>
          <button class="btn btn-danger btn-sm" data-delete="${t.id}">Delete</button>
        </div>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => openTalentModal(btn.dataset.edit));
  });
  grid.querySelectorAll('[data-toggle-hidden]').forEach(btn => {
    btn.addEventListener('click', () => toggleTalentHidden(btn.dataset.toggleHidden));
  });
  grid.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', () => deleteTalent(btn.dataset.delete));
  });
}

async function deleteTalent(id){
  const t = rosterData.find(x => x.id === id);
  if(!confirm(`Remove "${t ? t.name : 'this talent'}" from the public roster?`)) return;
  rosterData = rosterData.filter(x => x.id !== id);
  try {
    await api('/api/roster', { method: 'POST', body: JSON.stringify(rosterData) });
    showToast('Talent removed');
    renderTalentPage();
  } catch(err){
    showToast(err.message);
  }
}

// Hide/Show (client revision, "Major revisions"): unlike Delete, this never
// removes the talent's record — it only flips a `hidden` flag that the
// public site's GET /api/roster filters on, so a hidden talent's data
// never even reaches a visitor's browser (see the isSignedIn() check in
// talent-backend/index.js) while staying fully intact and editable here.
// Same "mutate rosterData, then POST the whole array" pattern as every
// other roster edit in this file (openTalentModal's onSave, deleteTalent
// above) rather than a dedicated endpoint, since the backend already only
// knows how to replace the whole roster at once.
async function toggleTalentHidden(id){
  const t = rosterData.find(x => x.id === id);
  if(!t) return;
  const willHide = !t.hidden;
  rosterData = rosterData.map(x => x.id === id ? { ...x, hidden: willHide } : x);
  try {
    await api('/api/roster', { method: 'POST', body: JSON.stringify(rosterData) });
    showToast(willHide ? `"${t.name}" is now hidden from the public site` : `"${t.name}" is visible on the public site again`);
    renderTalentPage();
  } catch(err){
    showToast(err.message);
  }
}

// The old version of this function was a single long flat form built and
// wired up right here — name, niche, gender, availability, photos, gallery,
// socials, all in one scroll. It's now a shared, phase-by-phase wizard
// (talent-wizard.js, loaded by admin.html right before this file) so the
// admin dashboard and the public site's manager-facing "+ Add Talent"
// button use the exact same step-by-step form instead of two copies that
// only covered a subset of what a talent can actually have and would
// silently drift apart every time one got a field the other didn't.
function openTalentModal(id){
  const existing = id ? rosterData.find(t => t.id === id) : null;
  const overlay = document.getElementById('talentModalOverlay');
  const modalEl = document.getElementById('talentModal');

  function close(){
    overlay.classList.remove('show');
    modalEl.innerHTML = '';
  }

  overlay.classList.add('show');

  openTalentWizard({
    container: modalEl,
    existing,
    uploadImage,
    fetchYouTube: (channelUrl, count) => api('/api/youtube-latest?channelUrl=' + encodeURIComponent(channelUrl) + '&count=' + count),
    fetchTikTok: (videoUrl) => api('/api/tiktok-oembed?url=' + encodeURIComponent(videoUrl)),
    onCancel: close,
    onSave: async (entry, isEditing) => {
      if(isEditing){
        rosterData = rosterData.map(t => t.id === entry.id ? entry : t);
      } else {
        rosterData.push(entry);
      }
      await api('/api/roster', { method: 'POST', body: JSON.stringify(rosterData) });
      close();
      showToast(isEditing ? 'Talent updated' : 'Talent added');
      renderTalentPage();
    },
  });
}

async function uploadImage(file){
  const formData = new FormData();
  formData.append('talentImage', file);
  const data = await api('/upload', { method: 'POST', body: formData });
  return data.url;
}

/* ============================================================
   PAGE: MANAGERS (editable table — the public "Managers" section)
   ============================================================ */
function renderManagersPage(){
  document.getElementById('page-managers').innerHTML = `
    <h1 class="page-title">Managers</h1>
    <p class="page-sub">Shown in the "Managers" section of the public site. Edit their info and photo here.</p>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Team</h2><p>${managersData.length} manager${managersData.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addManagerBtn" style="width:auto;">+ Add Manager</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Name</th><th>Role</th><th>Bio</th><th></th></tr></thead>
        <tbody id="managersTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.getElementById('addManagerBtn').addEventListener('click', () => openManagerModal(null));

  const tbody = document.getElementById('managersTbody');
  if(!managersData.length){
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--muted); padding:16px 0;">No managers yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = managersData.map((m, i) => `
    <tr>
      <td><img class="table-avatar" src="${photoOrFallback(m)}" onerror="this.style.background='#eee'"></td>
      <td><b>${escapeHtml(m.name)}</b></td>
      <td>${escapeHtml(m.role)}</td>
      <td class="truncate">${escapeHtml(m.bio)}</td>
      <td class="table-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
        <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
      </td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openManagerModal(Number(btn.dataset.edit))));
  tbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteManager(Number(btn.dataset.delete))));
}

async function deleteManager(index){
  const m = managersData[index];
  if(!confirm(`Remove "${m.name}" from the Managers section?`)) return;
  managersData = managersData.filter((_, i) => i !== index);
  try {
    await api('/api/managers', { method: 'POST', body: JSON.stringify(managersData) });
    showToast('Manager removed');
    renderManagersPage();
  } catch(err){
    showToast(err.message);
  }
}

function openManagerModal(index){
  const existing = index !== null ? managersData[index] : null;
  document.getElementById('managerModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit Manager' : 'Add Manager'}</h3>
    <p class="sub">Shown on the public site's Managers section.</p>
    <form id="managerForm">
      <div class="field"><label>Name</label><input type="text" id="mName" value="${escapeHtml(existing?.name)}" required></div>
      <div class="field"><label>Role</label><input type="text" id="mRole" value="${escapeHtml(existing?.role)}" placeholder="e.g. Brand Partnerships"></div>
      <div class="field"><label>Bio</label><textarea id="mBio" rows="2">${escapeHtml(existing?.bio)}</textarea></div>
      <div class="field"><label>Photo</label><input type="file" id="mPhotoFile" accept="image/*"></div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('managerModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));

  document.getElementById('managerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      let photo = existing?.photo || '';
      const file = document.getElementById('mPhotoFile').files[0];
      if(file) photo = await uploadImage(file);

      const entry = {
        name: document.getElementById('mName').value.trim(),
        role: document.getElementById('mRole').value.trim(),
        bio: document.getElementById('mBio').value.trim(),
        photo,
      };
      if(existing){ managersData[index] = entry; } else { managersData.push(entry); }
      await api('/api/managers', { method: 'POST', body: JSON.stringify(managersData) });
      overlay.classList.remove('show');
      showToast(existing ? 'Manager updated' : 'Manager added');
      renderManagersPage();
    } catch(err){
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ============================================================
   PAGE: BRAND MARQUEE (feeds both marquees on the public site — the
   text ticker uses just `name`, the logo row uses `logo` and falls back
   to an initial-letter badge client-side for any brand with no logo yet)
   ============================================================ */
function renderBrandsPage(){
  document.getElementById('page-brands').innerHTML = `
    <h1 class="page-title">Brand Marquee</h1>
    <p class="page-sub">Add, edit, and remove the brand partners shown in the two scrolling marquees under "Featured Talent" on the public site. Order here is the order they scroll in.</p>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Brands</h2><p>${brandsData.length} brand${brandsData.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addBrandBtn" style="width:auto;">+ Add Brand</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Name</th><th>Logo</th><th></th></tr></thead>
        <tbody id="brandsTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.getElementById('addBrandBtn').addEventListener('click', () => openBrandModal(null));

  const tbody = document.getElementById('brandsTbody');
  if(!brandsData.length){
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--muted); padding:16px 0;">No brands yet — add your first one above.</td></tr>`;
    return;
  }
  tbody.innerHTML = brandsData.map((b, i) => `
    <tr>
      <td>${b.logo
        ? `<img class="table-logo" src="${b.logo}" onerror="this.style.background='#eee'">`
        : `<div class="brand-logo-fallback">${escapeHtml((b.name||'?').charAt(0).toUpperCase())}</div>`}</td>
      <td><b>${escapeHtml(b.name)}</b></td>
      <td style="color:var(--muted);">${b.logo ? 'Uploaded' : 'No logo — using initial'}</td>
      <td class="table-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
        <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
      </td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openBrandModal(Number(btn.dataset.edit))));
  tbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteBrand(Number(btn.dataset.delete))));
}

async function deleteBrand(index){
  const b = brandsData[index];
  if(!confirm(`Remove "${b.name}" from the brand marquee?`)) return;
  brandsData = brandsData.filter((_, i) => i !== index);
  try {
    await api('/api/brands', { method: 'POST', body: JSON.stringify(brandsData) });
    showToast('Brand removed');
    renderBrandsPage();
  } catch(err){
    showToast(err.message);
  }
}

function openBrandModal(index){
  const existing = index !== null ? brandsData[index] : null;
  document.getElementById('brandModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit Brand' : 'Add Brand'}</h3>
    <p class="sub">Shown in both brand marquees on the public site.</p>
    <form id="brandForm">
      <div class="field"><label>Brand Name</label><input type="text" id="bName" value="${escapeHtml(existing?.name)}" required></div>
      <div class="field">
        <label>Logo</label>
        ${existing?.logo ? `<img class="table-logo" style="width:56px; height:56px; margin-bottom:8px;" src="${existing.logo}">` : ''}
        <input type="file" id="bLogoFile" accept="image/*">
        <p style="font-size:11px; color:var(--muted); margin-top:4px;">Optional — a square image works best. Without one, the logo marquee shows the brand's first initial instead.</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('brandModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));

  document.getElementById('brandForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      let logo = existing?.logo || '';
      const file = document.getElementById('bLogoFile').files[0];
      if(file) logo = await uploadImage(file);

      const entry = {
        name: document.getElementById('bName').value.trim(),
        logo,
      };
      if(existing){ brandsData[index] = entry; } else { brandsData.push(entry); }
      await api('/api/brands', { method: 'POST', body: JSON.stringify(brandsData) });
      overlay.classList.remove('show');
      showToast(existing ? 'Brand updated' : 'Brand added');
      renderBrandsPage();
    } catch(err){
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ============================================================
   PAGE: BLOG (articles only — Case Studies live on the
   "Case Study & Campaign Results" page instead, see below)
   ============================================================ */
// slugify() already exists above (shared with the talent-card URL slugs).
// blogData is one shared library for both post types (postType is
// 'article' or 'case-study'); this page just filters it down to
// articles so the admin nav matches the public site's actual grouping
// (Articles -> #blog section, Case Studies -> #proof section).

function renderBlogPage(){
  const articles = blogData.map((p, i) => ({ post: p, i })).filter(x => x.post.postType !== 'case-study');
  document.getElementById('page-blog').innerHTML = `
    <h1 class="page-title">Blog</h1>
    <p class="page-sub">Articles shown in the Blog section on the public site. (Case Studies are managed from "Case Study &amp; Campaign Results" instead.)</p>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Articles</h2><p>${articles.length} article${articles.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addBlogBtn" style="width:auto;">+ Add Article</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Title</th><th>Talent</th><th></th></tr></thead>
        <tbody id="blogTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.getElementById('addBlogBtn').addEventListener('click', () => openBlogModal(null, 'article'));

  const tbody = document.getElementById('blogTbody');
  if(!articles.length){
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--muted); padding:16px 0;">No articles yet — add your first one above.</td></tr>`;
    return;
  }
  tbody.innerHTML = articles.map(({ post: p, i }) => `
    <tr>
      <td>${p.coverImage
        ? `<img class="table-logo" src="${p.coverImage}" onerror="this.style.background='#eee'">`
        : `<div class="brand-logo-fallback">${escapeHtml((p.title||'?').charAt(0).toUpperCase())}</div>`}</td>
      <td><b>${escapeHtml(p.title)}</b></td>
      <td style="color:var(--muted);">${escapeHtml(p.talentName) || '—'}</td>
      <td class="table-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
        <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
      </td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openBlogModal(Number(btn.dataset.edit))));
  tbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteBlogPost(Number(btn.dataset.delete))));
}

// blogData backs both the Blog page (articles) and the Case Studies
// panel on the Case Study & Campaign Results page, so any add/edit/
// delete here has to refresh both pages — otherwise whichever one
// isn't currently visible would show stale data the next time you
// switch to it.
async function deleteBlogPost(index){
  const p = blogData[index];
  if(!confirm(`Delete "${p.title}"?`)) return;
  blogData = blogData.filter((_, i) => i !== index);
  try {
    await api('/api/blog', { method: 'POST', body: JSON.stringify(blogData) });
    showToast('Post deleted');
    renderBlogPage();
    renderCampaignsPage();
  } catch(err){
    showToast(err.message);
  }
}

function openBlogModal(index, defaultType){
  const existing = (index !== null && index !== undefined) ? blogData[index] : null;
  const isCaseStudy = existing ? existing.postType === 'case-study' : defaultType === 'case-study';
  document.getElementById('blogModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit Post' : (isCaseStudy ? 'Add Case Study' : 'Add Article')}</h3>
    <p class="sub">Articles show in the Blog section; Case Studies show in the Case Study &amp; Campaign Results section instead — set which with Type below.</p>
    <form id="blogForm">
      <div class="field"><label>Title</label><input type="text" id="pTitle" value="${escapeHtml(existing?.title)}" required></div>
      <div class="field">
        <label>Type</label>
        <select id="pType">
          <option value="article" ${!isCaseStudy ? 'selected' : ''}>Article</option>
          <option value="case-study" ${isCaseStudy ? 'selected' : ''}>Case Study</option>
        </select>
      </div>
      <div class="field"><label>Talent (optional)</label><input type="text" id="pTalent" value="${escapeHtml(existing?.talentName)}"></div>
      <div class="field"><label>Author (optional)</label><input type="text" id="pAuthor" value="${escapeHtml(existing?.author)}"></div>
      <div class="field"><label>Excerpt</label><textarea id="pExcerpt" rows="2">${escapeHtml(existing?.excerpt)}</textarea></div>
      <div class="field"><label>Body</label><textarea id="pBody" rows="6">${escapeHtml(existing?.body)}</textarea></div>
      <div class="field">
        <label>Cover Image</label>
        ${existing?.coverImage ? `<img class="table-logo" style="width:56px; height:56px; margin-bottom:8px;" src="${existing.coverImage}">` : ''}
        <input type="file" id="pCoverFile" accept="image/*">
        <p style="font-size:11px; color:var(--muted); margin-top:4px;">Optional — without one, a generated avatar is used instead.</p>
      </div>
      <div id="pCaseStudyFields" style="display:${isCaseStudy ? 'block' : 'none'};">
        <div class="field"><label>Followers Before / After</label>
          <div style="display:flex; gap:8px;">
            <input type="text" id="pFollowersBefore" placeholder="e.g. 12K" value="${escapeHtml(existing?.statFollowersBefore)}">
            <input type="text" id="pFollowersAfter" placeholder="e.g. 84K" value="${escapeHtml(existing?.statFollowersAfter)}">
          </div>
        </div>
        <div class="field"><label>Engagement Before / After</label>
          <div style="display:flex; gap:8px;">
            <input type="text" id="pEngagementBefore" placeholder="e.g. 2.1%" value="${escapeHtml(existing?.statEngagementBefore)}">
            <input type="text" id="pEngagementAfter" placeholder="e.g. 6.4%" value="${escapeHtml(existing?.statEngagementAfter)}">
          </div>
        </div>
        <div class="field"><label>Brand Deals</label><input type="text" id="pBrandDeals" value="${escapeHtml(existing?.statBrandDeals)}"></div>
        <div class="field"><label>Revenue</label><input type="text" id="pRevenue" value="${escapeHtml(existing?.statRevenue)}"></div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('blogModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));

  document.getElementById('pType').addEventListener('change', (e) => {
    document.getElementById('pCaseStudyFields').style.display = e.target.value === 'case-study' ? 'block' : 'none';
  });

  document.getElementById('blogForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      let coverImage = existing?.coverImage || '';
      const file = document.getElementById('pCoverFile').files[0];
      if(file) coverImage = await uploadImage(file);

      const title = document.getElementById('pTitle').value.trim();
      const entry = {
        slug: existing?.slug || (slugify(title) + '-' + Date.now().toString(36)),
        title,
        postType: document.getElementById('pType').value,
        talentName: document.getElementById('pTalent').value.trim(),
        author: document.getElementById('pAuthor').value.trim(),
        excerpt: document.getElementById('pExcerpt').value.trim(),
        body: document.getElementById('pBody').value.trim(),
        coverImage,
        publishedAt: existing?.publishedAt || new Date().toISOString(),
        statFollowersBefore: document.getElementById('pFollowersBefore').value.trim(),
        statFollowersAfter: document.getElementById('pFollowersAfter').value.trim(),
        statEngagementBefore: document.getElementById('pEngagementBefore').value.trim(),
        statEngagementAfter: document.getElementById('pEngagementAfter').value.trim(),
        statBrandDeals: document.getElementById('pBrandDeals').value.trim(),
        statRevenue: document.getElementById('pRevenue').value.trim(),
      };
      if(existing){ blogData[index] = entry; } else { blogData.push(entry); }
      await api('/api/blog', { method: 'POST', body: JSON.stringify(blogData) });
      overlay.classList.remove('show');
      showToast(existing ? 'Post updated' : 'Post added');
      renderBlogPage();
      renderCampaignsPage();
    } catch(err){
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ============================================================
   PAGE: CASE STUDY & CAMPAIGN RESULTS
   Two panels on one page: Campaigns (its own table/endpoint) and
   Case Studies (the postType==='case-study' slice of blogData) —
   this mirrors how the public site shows them together as the
   "Campaigns" / "Case Studies" sub-groups of the same #proof section.
   ============================================================ */
function renderCampaignsPage(){
  const caseStudies = blogData.map((p, i) => ({ post: p, i })).filter(x => x.post.postType === 'case-study');
  document.getElementById('page-campaigns').innerHTML = `
    <h1 class="page-title">Case Study &amp; Campaign Results</h1>
    <p class="page-sub">Campaigns and Case Studies — shown together in the Case Study &amp; Campaign Results section on the public site. (Articles are managed from Blog instead.)</p>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Campaigns</h2><p>${campaignsData.length} campaign${campaignsData.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addCampaignBtn" style="width:auto;">+ Add Campaign</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Brand</th><th>Creator</th><th></th></tr></thead>
        <tbody id="campaignsTbody"></tbody>
      </table>
      </div>
    </div>

    <div class="panel" style="margin-top:24px;">
      <div class="panel-head">
        <div><h2>Case Studies</h2><p>${caseStudies.length} case stud${caseStudies.length===1?'y':'ies'}</p></div>
        <button class="btn btn-primary" id="addCaseStudyBtn" style="width:auto;">+ Add Case Study</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Title</th><th>Talent</th><th></th></tr></thead>
        <tbody id="caseStudyTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.getElementById('addCampaignBtn').addEventListener('click', () => openCampaignModal(null));
  document.getElementById('addCaseStudyBtn').addEventListener('click', () => openBlogModal(null, 'case-study'));

  const tbody = document.getElementById('campaignsTbody');
  if(!campaignsData.length){
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--muted); padding:16px 0;">No campaigns yet — add your first one above.</td></tr>`;
  } else {
    tbody.innerHTML = campaignsData.map((c, i) => `
      <tr>
        <td>${c.brandLogo
          ? `<img class="table-logo" src="${c.brandLogo}" onerror="this.style.background='#eee'">`
          : `<div class="brand-logo-fallback">${escapeHtml((c.brandName||'?').charAt(0).toUpperCase())}</div>`}</td>
        <td><b>${escapeHtml(c.brandName)}</b></td>
        <td style="color:var(--muted);">${escapeHtml(c.creatorName) || '—'}</td>
        <td class="table-actions">
          <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
          <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
        </td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openCampaignModal(Number(btn.dataset.edit))));
    tbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteCampaign(Number(btn.dataset.delete))));
  }

  const csTbody = document.getElementById('caseStudyTbody');
  if(!caseStudies.length){
    csTbody.innerHTML = `<tr><td colspan="4" style="color:var(--muted); padding:16px 0;">No case studies yet — add your first one above.</td></tr>`;
  } else {
    csTbody.innerHTML = caseStudies.map(({ post: p, i }) => `
      <tr>
        <td>${p.coverImage
          ? `<img class="table-logo" src="${p.coverImage}" onerror="this.style.background='#eee'">`
          : `<div class="brand-logo-fallback">${escapeHtml((p.title||'?').charAt(0).toUpperCase())}</div>`}</td>
        <td><b>${escapeHtml(p.title)}</b></td>
        <td style="color:var(--muted);">${escapeHtml(p.talentName) || '—'}</td>
        <td class="table-actions">
          <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
          <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
        </td>
      </tr>
    `).join('');
    csTbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openBlogModal(Number(btn.dataset.edit))));
    csTbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteBlogPost(Number(btn.dataset.delete))));
  }
}

async function deleteCampaign(index){
  const c = campaignsData[index];
  if(!confirm(`Remove the "${c.brandName}" campaign?`)) return;
  campaignsData = campaignsData.filter((_, i) => i !== index);
  try {
    await api('/api/campaigns', { method: 'POST', body: JSON.stringify(campaignsData) });
    showToast('Campaign removed');
    renderCampaignsPage();
  } catch(err){
    showToast(err.message);
  }
}

function openCampaignModal(index){
  const existing = index !== null ? campaignsData[index] : null;
  document.getElementById('campaignModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit Campaign' : 'Add Campaign'}</h3>
    <p class="sub">Shown in the "Campaigns" group of the Case Study &amp; Campaign Results section on the public site.</p>
    <form id="campaignForm">
      <div class="field"><label>Brand Name</label><input type="text" id="cBrandName" value="${escapeHtml(existing?.brandName)}" required></div>
      <div class="field"><label>Creator (optional)</label><input type="text" id="cCreatorName" value="${escapeHtml(existing?.creatorName)}"></div>
      <div class="field"><label>Objective</label><textarea id="cObjective" rows="2">${escapeHtml(existing?.objective)}</textarea></div>
      <div class="field"><label>Deliverables (comma-separated)</label><input type="text" id="cDeliverables" placeholder="e.g. 3 TikToks, 1 IG Reel, 2 Stories" value="${escapeHtml((existing?.deliverables || []).join(', '))}"></div>
      <div class="field"><label>Reach / Engagement</label>
        <div style="display:flex; gap:8px;">
          <input type="text" id="cReach" placeholder="e.g. 2.4M" value="${escapeHtml(existing?.reach)}">
          <input type="text" id="cEngagement" placeholder="e.g. 8.1%" value="${escapeHtml(existing?.engagement)}">
        </div>
      </div>
      <div class="field"><label>Results</label><textarea id="cResults" rows="2">${escapeHtml(existing?.results)}</textarea></div>
      <div class="field">
        <label>Brand Logo</label>
        ${existing?.brandLogo ? `<img class="table-logo" style="width:56px; height:56px; margin-bottom:8px;" src="${existing.brandLogo}">` : ''}
        <input type="file" id="cLogoFile" accept="image/*">
      </div>
      <div class="field">
        <label>Cover Image</label>
        ${existing?.coverImage ? `<img class="table-logo" style="width:56px; height:56px; margin-bottom:8px;" src="${existing.coverImage}">` : ''}
        <input type="file" id="cCoverFile" accept="image/*">
        <p style="font-size:11px; color:var(--muted); margin-top:4px;">Optional — without one, a generated avatar is used instead.</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('campaignModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));

  document.getElementById('campaignForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      let brandLogo = existing?.brandLogo || '';
      const logoFile = document.getElementById('cLogoFile').files[0];
      if(logoFile) brandLogo = await uploadImage(logoFile);

      let coverImage = existing?.coverImage || '';
      const coverFile = document.getElementById('cCoverFile').files[0];
      if(coverFile) coverImage = await uploadImage(coverFile);

      const entry = {
        brandName: document.getElementById('cBrandName').value.trim(),
        creatorName: document.getElementById('cCreatorName').value.trim(),
        objective: document.getElementById('cObjective').value.trim(),
        deliverables: document.getElementById('cDeliverables').value.split(',').map(s => s.trim()).filter(Boolean),
        reach: document.getElementById('cReach').value.trim(),
        engagement: document.getElementById('cEngagement').value.trim(),
        results: document.getElementById('cResults').value.trim(),
        brandLogo,
        coverImage,
      };
      if(existing){ campaignsData[index] = entry; } else { campaignsData.push(entry); }
      await api('/api/campaigns', { method: 'POST', body: JSON.stringify(campaignsData) });
      overlay.classList.remove('show');
      showToast(existing ? 'Campaign updated' : 'Campaign added');
      renderCampaignsPage();
    } catch(err){
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ============================================================
   PAGE: CAMPAIGN REPORTS
   Private, per-brand reporting dashboards — NOT the public "Case Study
   & Campaign Results" page above. Each report is a standalone link
   (report.html?t=<shareToken>) you hand to ONE brand so they can see
   every creator + every post made for their campaign, with no login.
   ============================================================ */
const REPORT_PLATFORMS = ['Instagram','TikTok','YouTube','Twitter / X','Facebook','Snapchat','Twitch','LinkedIn','Pinterest','Threads','Other'];

// Content types offered in the Deliverables dropdown (singular — the report
// card pluralizes them: "4 Feed posts", "2 Stories"). "Custom…" covers the rest.
const DELIVERABLE_TYPES = ['Feed post','Story','Reel','Carousel','TikTok video','YouTube video','YouTube Short','Live stream','Tweet / X post','Facebook post','Blog post','Event appearance'];

// Province/territory a page operates in — a dropdown instead of free text
// since (per the team) it's often not obvious just from looking at the
// page itself, so it's easy to mistype or skip entirely if left as a
// blank field.
const CANADIAN_PROVINCES = [
  'Alberta','British Columbia','Manitoba','New Brunswick',
  'Newfoundland and Labrador','Northwest Territories','Nova Scotia',
  'Nunavut','Ontario','Prince Edward Island','Quebec','Saskatchewan',
  'Yukon','National / Multiple',
];

// The working copy of whichever report is currently open in the modal —
// edited in place by the creators editor below, then read back out (and
// discarded on Cancel) when the form is submitted.
let reportDraft = null;

// Which subset of reportDraft.creators the editor list is currently
// showing — 'all' | 'creator' | 'page'. Reset to 'all' every time a report
// is opened (see openReportModal) so the filter never carries over stale
// from a previously-edited report.
let reportCreatorsFilter = 'all';

// Prefers the new pretty URL (brxdge.ca/<slug>-report/) now that every
// report gets a slug — falls back to the old ?t=<shareToken> form only
// for the rare case of a report whose slug somehow isn't set yet (a save
// still in flight, or an ancient row from before the backend migration/
// backfill in db.js ran).
function shareLinkFor(report){
  if(report && report.slug) return `${location.origin}/${report.slug}-report/`;
  return `${location.origin}/report.html?t=${encodeURIComponent(report && report.shareToken || '')}`;
}

async function copyReportLink(report){
  const link = shareLinkFor(report);
  try {
    await navigator.clipboard.writeText(link);
    showToast('Link copied');
  } catch(err){
    showToast('Could not copy automatically — the link is in the field above');
  }
}

async function copyReportPasscode(report){
  try {
    await navigator.clipboard.writeText(report && report.passcode || '');
    showToast('Passcode copied');
  } catch(err){
    showToast('Could not copy automatically — the passcode is in the field above');
  }
}

// Swaps in a fresh passcode for one report — e.g. it leaked, or the brand
// contact changed. A single dedicated endpoint rather than routing this
// through the bulk "save the whole array" POST, since that endpoint has
// no way to distinguish "leave the passcode alone" from "here's a new
// one" without a sentinel value threaded through it.
async function regenerateReportPasscode(index){
  const report = reportsData[index];
  if(!report || !report.id) return;
  if(!confirm(`Generate a new passcode for ${report.brandName || 'this brand'}? Their old passcode will stop working immediately.`)) return;
  try {
    const res = await api(`/api/campaign-reports/${encodeURIComponent(report.id)}/regenerate-passcode`, { method: 'POST' });
    report.passcode = res.passcode;
    const field = document.getElementById('rPasscodeField');
    if(field) field.value = res.passcode;
    showToast('New passcode generated');
  } catch(err){
    showToast(err.message);
  }
}

function renderReportsPage(){
  document.getElementById('page-reports').innerHTML = `
    <h1 class="page-title">Brand Reports</h1>
    <p class="page-sub">Private, shareable dashboards for one brand at a time. Send the link and passcode and they can see every creator's profile and the specific posts made for that campaign — no login needed on their end.</p>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Brand Reports</h2><p>${reportsData.length} report${reportsData.length===1?'':'s'}</p></div>
        <button class="btn btn-primary" id="addReportBtn" style="width:auto;">+ Add Brand Report</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th></th><th>Title</th><th>Brand</th><th>Creators</th><th></th><th></th></tr></thead>
        <tbody id="reportsTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.getElementById('addReportBtn').addEventListener('click', () => openReportModal(null));

  const tbody = document.getElementById('reportsTbody');
  if(!reportsData.length){
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--muted); padding:16px 0;">No reports yet — add your first one above.</td></tr>`;
    return;
  }
  tbody.innerHTML = reportsData.map((r, i) => `
    <tr>
      <td>${r.brandLogo
        ? `<img class="table-logo" src="${r.brandLogo}" onerror="this.style.background='#eee'">`
        : `<div class="brand-logo-fallback">${escapeHtml((r.brandName||'?').charAt(0).toUpperCase())}</div>`}</td>
      <td><b>${escapeHtml(r.title)}</b></td>
      <td style="color:var(--muted);">${escapeHtml(r.brandName)}</td>
      <td style="color:var(--muted);">${(r.creators||[]).length}</td>
      <td class="table-actions"><button class="btn btn-ghost btn-sm" data-copy="${i}">Copy Link</button></td>
      <td class="table-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${i}">Edit</button>
        <button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button>
      </td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openReportModal(Number(btn.dataset.edit))));
  tbody.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => deleteReport(Number(btn.dataset.delete))));
  tbody.querySelectorAll('[data-copy]').forEach(btn => btn.addEventListener('click', () => copyReportLink(reportsData[Number(btn.dataset.copy)])));
}

async function deleteReport(index){
  const r = reportsData[index];
  if(!confirm(`Delete the "${r.title}" report? The link you shared with ${r.brandName || 'the brand'} will stop working.`)) return;
  reportsData = reportsData.filter((_, i) => i !== index);
  try {
    await api('/api/campaign-reports', { method: 'POST', body: JSON.stringify(reportsData) });
    showToast('Report deleted');
    renderReportsPage();
  } catch(err){
    showToast(err.message);
  }
}

function openReportModal(index){
  const existing = (index !== null && index !== undefined) ? reportsData[index] : null;
  // Deep copy so editing (or Cancel) never mutates reportsData until Save.
  reportDraft = existing ? JSON.parse(JSON.stringify(existing)) : { id: '', shareToken: '', slug: '', passcode: '', title: '', brandName: '', brandLogo: '', notes: '', creators: [] };
  if(!Array.isArray(reportDraft.creators)) reportDraft.creators = [];
  reportCreatorsFilter = 'all';

  document.getElementById('reportModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit Brand Report' : 'Add Brand Report'}</h3>
    <p class="sub">A private, passcode-protected link for one brand. Add each creator who posted for this campaign, their profile link(s), and the specific posts they made.</p>
    <form id="reportForm">
      <div class="field"><label>Report Title</label><input type="text" id="rTitle" value="${escapeHtml(reportDraft.title)}" placeholder="e.g. Lumen Beauty — Summer Launch" required></div>
      <div class="field"><label>Brand Name</label><input type="text" id="rBrandName" value="${escapeHtml(reportDraft.brandName)}" required></div>
      <div class="field">
        <label>Brand Logo (optional)</label>
        ${reportDraft.brandLogo ? `<img class="table-logo" style="width:48px; height:48px; margin-bottom:8px;" src="${reportDraft.brandLogo}">` : ''}
        <input type="file" id="rLogoFile" accept="image/*">
      </div>
      <div class="field"><label>Notes shown to the brand (optional)</label><textarea id="rNotes" rows="2">${escapeHtml(reportDraft.notes)}</textarea></div>

      <div class="report-creators-editor">
        <div class="panel-head" style="padding:0 0 10px; margin-bottom:0;">
          <div><h2 style="font-size:15px;">Creators &amp; Pages</h2></div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-ghost btn-sm" id="addReportCreatorBtn">+ Add Creator</button>
            <button type="button" class="btn btn-ghost btn-sm" id="addReportPageBtn">+ Add Page</button>
          </div>
        </div>
        <div class="report-type-toggle" id="reportFilterTabs" style="margin-bottom:10px;">
          <button type="button" class="report-type-btn active" data-filter="all">All</button>
          <button type="button" class="report-type-btn" data-filter="creator">Creators</button>
          <button type="button" class="report-type-btn" data-filter="page">Pages</button>
        </div>
        <div id="reportCreatorsList"></div>
      </div>

      <div class="field" style="margin-top:6px;">
        <label>Report URL</label>
        <div class="report-share-link-row"><input type="text" id="rSlug" value="${escapeHtml(reportDraft.slug || '')}" placeholder="auto-generated from brand name"></div>
        <p class="field-hint" id="rSlugPreview" style="font-size:11.5px; color:var(--muted); margin-top:5px;">${location.origin}/${escapeHtml(reportDraft.slug) || '...'}-report/</p>
      </div>

      ${existing
        ? `<div class="field"><label>Share Link</label><div class="report-share-link-row"><input type="text" id="rShareLinkField" readonly value="${escapeHtml(shareLinkFor(existing))}"><button type="button" class="btn btn-ghost btn-sm" id="copyReportLinkBtn">Copy</button></div></div>
           <div class="field"><label>Passcode <span style="font-weight:400; color:var(--muted);">— required to view this report</span></label><div class="report-share-link-row"><input type="text" id="rPasscodeField" readonly value="${escapeHtml(reportDraft.passcode || '')}"><button type="button" class="btn btn-ghost btn-sm" id="copyPasscodeBtn">Copy</button><button type="button" class="btn btn-ghost btn-sm" id="regenPasscodeBtn">Regenerate</button></div></div>`
        : `<p style="font-size:12px; color:var(--muted); margin-top:14px;">The share link and passcode are generated once you save.</p>`}

      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('reportModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));

  document.getElementById('rShareLinkField')?.addEventListener('click', (e) => e.target.select());
  document.getElementById('copyReportLinkBtn')?.addEventListener('click', () => copyReportLink(existing));
  document.getElementById('rPasscodeField')?.addEventListener('click', (e) => e.target.select());
  document.getElementById('copyPasscodeBtn')?.addEventListener('click', () => copyReportPasscode(reportDraft));
  document.getElementById('regenPasscodeBtn')?.addEventListener('click', () => regenerateReportPasscode(index));
  // Live preview only — the server is the one that actually slugifies/
  // dedupes on save, this just shows roughly what that'll produce so
  // typing "Nike CA" previews as ".../nike-ca-report/" before you save.
  document.getElementById('rSlug')?.addEventListener('input', (e) => {
    const preview = e.target.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || '...';
    document.getElementById('rSlugPreview').textContent = `${location.origin}/${preview}-report/`;
  });

  renderCreatorsEditor();
  // Both buttons create the same underlying object shape (every field
  // exists either way) — only `type` differs, which is what
  // renderCreatorsEditor() uses to decide which field set to show. That
  // keeps switching the toggle on an existing entry lossless: nothing
  // has to be deleted or recreated, a hidden field's value is just
  // sitting there unused until you switch back.
  document.getElementById('addReportCreatorBtn').addEventListener('click', () => {
    reportDraft.creators.push({ id: 'local_' + Math.random().toString(36).slice(2, 9), type: 'creator', name: '', email: '', photo: '', followers: '', province: '', rates: [], profiles: [], posts: [] });
    // If the list is currently filtered down to just Pages, a brand-new
    // Creator would land out of view the moment it's added — switch back
    // to "All" so it's visible right away instead of seeming to vanish.
    setReportCreatorsFilter(reportCreatorsFilter === 'page' ? 'all' : reportCreatorsFilter);
  });
  document.getElementById('addReportPageBtn').addEventListener('click', () => {
    reportDraft.creators.push({ id: 'local_' + Math.random().toString(36).slice(2, 9), type: 'page', name: '', email: '', photo: '', followers: '', province: '', rates: [], profiles: [], posts: [] });
    setReportCreatorsFilter(reportCreatorsFilter === 'creator' ? 'all' : reportCreatorsFilter);
  });
  document.getElementById('reportFilterTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if(!btn) return;
    setReportCreatorsFilter(btn.dataset.filter);
  });

  document.getElementById('reportForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      let brandLogo = reportDraft.brandLogo || '';
      const logoFile = document.getElementById('rLogoFile').files[0];
      if(logoFile) brandLogo = await uploadImage(logoFile);

      const entry = {
        id: reportDraft.id || '',
        shareToken: reportDraft.shareToken || '',
        // Blank is fine — the server auto-generates a slug from the brand
        // name when this comes through empty (and re-dedupes either way).
        slug: document.getElementById('rSlug').value.trim(),
        passcode: reportDraft.passcode || '',
        title: document.getElementById('rTitle').value.trim(),
        brandName: document.getElementById('rBrandName').value.trim(),
        brandLogo,
        notes: document.getElementById('rNotes').value.trim(),
        creators: reportDraft.creators
          .map(c => ({
            id: c.id || '',
            type: c.type === 'page' ? 'page' : 'creator',
            name: (c.name || '').trim(),
            email: (c.email || '').trim(),
            photo: c.photo || '',
            followers: (c.followers || '').trim(),
            province: c.province || '',
            rates: (c.rates || []).filter(r => (r.deliverable && r.deliverable.trim()) || (r.price && r.price.trim())),
            deliverables: (c.deliverables || [])
              .map(d => ({ type: String(d.type || '').trim(), count: Math.floor(Number(d.count)) }))
              .filter(d => d.type && Number.isFinite(d.count) && d.count >= 1),
            // Keep a profile if it has a link OR a follower count — a count-only
            // badge (no link yet) must survive saving, not get dropped.
            profiles: (c.profiles || []).filter(p => (p.url && p.url.trim()) || (p.followers && String(p.followers).trim())),
            posts: (c.posts || []).filter(p => p.url && p.url.trim()),
          }))
          .filter(c => c.name),
      };
      if(existing){ reportsData[index] = entry; } else { reportsData.push(entry); }
      await api('/api/campaign-reports', { method: 'POST', body: JSON.stringify(reportsData) });
      await loadReports(); // pick up the server-assigned id/shareToken for a brand-new report
      overlay.classList.remove('show');
      showToast(existing ? 'Report updated' : 'Report added — copy its link from the list');
      renderReportsPage();
    } catch(err){
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// Profile Links block, shared by both renderPageFields() and
// renderCreatorFields() below — a page/creator can have several social
// profiles, and each one now carries its OWN follower/subscriber count
// (used to be a single follower count per page, which couldn't represent
// someone with, say, 4.9M on Instagram and 91K on YouTube at once). The
// count shows right on that profile's badge on the report card, so a
// brand sees it with no click — see platformBadge() usage in
// renderCreatorCards() in report.js.
function renderProfileLinksBlock(c, ci){
  return `
    <div class="report-links-block">
      <label>Profile Links <span style="font-weight:400; color:var(--muted);">(follower/subscriber count shown right on the badge on the report — no click needed)</span></label>
      ${(c.profiles||[]).map((p, pi) => `
        <div class="report-link-row">
          <select class="report-profile-platform" data-creator="${ci}" data-idx="${pi}">
            ${REPORT_PLATFORMS.map(pl => `<option value="${pl}" ${p.platform===pl?'selected':''}>${pl}</option>`).join('')}
          </select>
          <input type="text" class="report-profile-url" data-creator="${ci}" data-idx="${pi}" placeholder="https://instagram.com/..." value="${escapeHtml(p.url)}">
          <button type="button" class="btn btn-ghost btn-sm" data-remove-profile="${ci}:${pi}">&times;</button>
        </div>
        <div class="report-link-row" style="margin-top:-6px;">
          <input type="text" class="report-profile-followers" data-creator="${ci}" data-idx="${pi}" placeholder="Followers/subscribers, e.g. 4.9M" value="${escapeHtml(p.followers)}" style="flex:1;">
          ${p.platform === 'Instagram' ? `<button type="button" class="btn btn-ghost btn-sm" data-autofetch-profile-followers="${ci}:${pi}" title="Pulls the current follower count from Instagram — only works when the linked account is set up as a Business/Creator account">Auto-fetch</button>` : ''}
          ${p.platform === 'YouTube' ? `<button type="button" class="btn btn-ghost btn-sm" data-autofetch-profile-followers="${ci}:${pi}" title="Pulls the current subscriber count from YouTube">Auto-fetch</button>` : ''}
        </div>
      `).join('')}
      <button type="button" class="btn btn-ghost btn-sm" data-add-profile="${ci}">+ Add Profile Link</button>
    </div>
  `;
}

// "Page" entries (a brand-facing page, not necessarily anyone on your
// roster) get a lean field set: name, province, rates, and profile
// links — no email/photo/roster-matching, since a page isn't a person
// you're tracking live analytics for.
// Deliverables block — how many of each content type this creator/page is
// scheduled to post (e.g. 4 Feed posts, 2 Stories). Shown on their report
// card as "4 Feed posts" / "2 Stories" chips. The type is a dropdown so the
// wording stays consistent across creators; "Custom…" reveals a text box for
// anything not on the list. c.deliverables = [{ type, count }].
function renderDeliverablesBlock(c, ci){
  return `
    <div class="report-links-block">
      <label>Deliverables <span style="font-weight:400; color:var(--muted);">(how many of each this creator will post — shown as chips on the report card)</span></label>
      ${(c.deliverables||[]).map((d, di) => {
        const isCustom = d._custom || (d.type && !DELIVERABLE_TYPES.includes(d.type));
        return `
        <div class="report-link-row">
          <select class="report-deliv-type" data-creator="${ci}" data-idx="${di}">
            ${DELIVERABLE_TYPES.map(t => `<option value="${escapeHtml(t)}" ${(!isCustom && d.type===t)?'selected':''}>${escapeHtml(t)}</option>`).join('')}
            <option value="__custom" ${isCustom?'selected':''}>Custom…</option>
          </select>
          ${isCustom ? `<input type="text" class="report-deliv-custom" data-creator="${ci}" data-idx="${di}" placeholder="e.g. Podcast mention" value="${escapeHtml(d._custom && !d.type ? '' : (d.type || ''))}">` : ''}
          <input type="number" min="1" step="1" class="report-deliv-count" data-creator="${ci}" data-idx="${di}" placeholder="Qty" value="${escapeHtml(String(d.count == null ? '' : d.count))}" style="flex:0 0 80px;">
          <button type="button" class="btn btn-ghost btn-sm" data-remove-deliv="${ci}:${di}">&times;</button>
        </div>`;
      }).join('')}
      <button type="button" class="btn btn-ghost btn-sm" data-add-deliv="${ci}">+ Add Deliverable</button>
    </div>
  `;
}

function renderPageFields(c, ci){
  return `
    <div class="field"><label>Page Name</label><input type="text" class="report-creator-name" data-creator="${ci}" value="${escapeHtml(c.name)}" placeholder="Page name"></div>
    <div class="field">
      <label>Province <span style="font-weight:400; color:var(--muted);">(optional)</span></label>
      <select class="report-creator-province" data-creator="${ci}">
        <option value="">Not specified</option>
        ${CANADIAN_PROVINCES.map(p => `<option value="${p}" ${c.province===p?'selected':''}>${p}</option>`).join('')}
      </select>
    </div>
    <div class="report-links-block">
      <label>Rates <span style="font-weight:400; color:var(--muted);">(what this page charges per deliverable — shown right on the report, so brands don't have to ask)</span></label>
      ${(c.rates||[]).map((r, ri) => `
        <div class="report-link-row">
          <input type="text" class="report-rate-deliverable" data-creator="${ci}" data-idx="${ri}" placeholder="e.g. Instagram Reel" value="${escapeHtml(r.deliverable)}">
          <input type="text" class="report-rate-price" data-creator="${ci}" data-idx="${ri}" placeholder="e.g. $500" value="${escapeHtml(r.price)}" style="flex:0 0 120px;">
          <button type="button" class="btn btn-ghost btn-sm" data-remove-rate="${ci}:${ri}">&times;</button>
        </div>
      `).join('')}
      <button type="button" class="btn btn-ghost btn-sm" data-add-rate="${ci}">+ Add Rate</button>
    </div>
    ${renderDeliverablesBlock(c, ci)}
    ${renderProfileLinksBlock(c, ci)}
  `;
}

// "Creator" entries — roster auto-fill, name, email (for the Live
// Performance analytics match), photo, profile links, and post links.
// Follower count, province, and rates now apply to both Creator and Page
// entries (they used to be Page-only) — the report card shows the
// follower count right under the name and the rate right beside it, so a
// brand doesn't have to click in to see either.
function renderCreatorFields(c, ci){
  return `
    <select class="report-pick-talent" data-creator="${ci}">
      <option value="">Auto-fill from talent roster (pulls their photo + socials)…</option>
      ${rosterData.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('')}
    </select>
    <div class="field"><label>Creator Name</label><input type="text" class="report-creator-name" data-creator="${ci}" value="${escapeHtml(c.name)}" placeholder="Creator name"></div>
    <div class="field"><label>Email <span style="font-weight:400; color:var(--muted);">(matches this creator to their real analytics for the Live Performance panel)</span></label><input type="email" class="report-creator-email" data-creator="${ci}" value="${escapeHtml(c.email)}" placeholder="Must match their email in the talent roster"></div>
    <div class="field">
      <label>Photo</label>
      ${c.photo ? `<img class="table-logo" style="width:44px; height:44px; margin-bottom:6px;" src="${c.photo}">` : ''}
      <input type="file" class="report-creator-photo-file" data-creator="${ci}" accept="image/*">
    </div>
    <div class="field">
      <label>Province <span style="font-weight:400; color:var(--muted);">(optional)</span></label>
      <select class="report-creator-province" data-creator="${ci}">
        <option value="">Not specified</option>
        ${CANADIAN_PROVINCES.map(p => `<option value="${p}" ${c.province===p?'selected':''}>${p}</option>`).join('')}
      </select>
    </div>
    <div class="report-links-block">
      <label>Rates <span style="font-weight:400; color:var(--muted);">(optional — what this creator charges per deliverable, shown right on the report)</span></label>
      ${(c.rates||[]).map((r, ri) => `
        <div class="report-link-row">
          <input type="text" class="report-rate-deliverable" data-creator="${ci}" data-idx="${ri}" placeholder="e.g. Instagram Reel" value="${escapeHtml(r.deliverable)}">
          <input type="text" class="report-rate-price" data-creator="${ci}" data-idx="${ri}" placeholder="e.g. $500" value="${escapeHtml(r.price)}" style="flex:0 0 120px;">
          <button type="button" class="btn btn-ghost btn-sm" data-remove-rate="${ci}:${ri}">&times;</button>
        </div>
      `).join('')}
      <button type="button" class="btn btn-ghost btn-sm" data-add-rate="${ci}">+ Add Rate</button>
    </div>
    ${renderDeliverablesBlock(c, ci)}
    ${renderProfileLinksBlock(c, ci)}
    <div class="report-links-block">
      <label>Post Links</label>
          ${(c.posts||[]).map((p, pi) => `
            <div class="report-post-box">
              <div class="report-link-row">
                <select class="report-post-platform" data-creator="${ci}" data-idx="${pi}">
                  ${REPORT_PLATFORMS.map(pl => `<option value="${pl}" ${p.platform===pl?'selected':''}>${pl}</option>`).join('')}
                </select>
                <input type="text" class="report-post-url" data-creator="${ci}" data-idx="${pi}" placeholder="https://instagram.com/p/..." value="${escapeHtml(p.url)}">
                <input type="text" class="report-post-label" data-creator="${ci}" data-idx="${pi}" placeholder="Label (optional)" value="${escapeHtml(p.label)}" style="flex:0 0 120px;">
                <button type="button" class="btn btn-ghost btn-sm" data-remove-post="${ci}:${pi}">&times;</button>
              </div>
              <div class="report-post-thumb-row">
                ${p.thumbnail
                  ? `<img class="report-post-thumb-preview" src="${p.thumbnail}" alt="">`
                  : `<div class="report-post-thumb-preview report-post-thumb-empty">No thumbnail</div>`}
                <div class="report-post-thumb-actions">
                  ${(p.platform === 'TikTok' || p.platform === 'YouTube')
                    ? `<button type="button" class="btn btn-ghost btn-sm" data-autofetch-thumb="${ci}:${pi}">Auto-fetch thumbnail</button>`
                    : ''}
                  <label class="report-thumb-upload-label">
                    Upload thumbnail
                    <input type="file" class="report-post-thumb-file" data-creator="${ci}" data-idx="${pi}" accept="image/*" style="display:none;">
                  </label>
                </div>
              </div>
              ${/* Real per-post numbers — YouTube only. YouTube's API hands
                   out view/like/comment counts for any public video with
                   just an API key; Instagram/TikTok don't expose that to
                   outside apps without the creator's own login, so there's
                   nothing honest to auto-fetch here for those platforms —
                   see /api/youtube-video-stats in talent-backend/index.js. */''}
              ${p.platform === 'YouTube' ? `
                <div class="report-post-stats-row">
                  ${p.stats ? `
                    <span class="report-post-stat">👁 ${escapeHtml(p.stats.viewsLabel)} views</span>
                    <span class="report-post-stat">❤ ${escapeHtml(p.stats.likesLabel)} likes</span>
                    <span class="report-post-stat">💬 ${escapeHtml(p.stats.commentsLabel)} comments</span>
                  ` : `<span class="report-post-stat report-post-stat-empty">No stats fetched yet</span>`}
                  <button type="button" class="btn btn-ghost btn-sm" data-fetch-stats="${ci}:${pi}">${p.stats ? 'Refresh stats' : 'Fetch real stats'}</button>
                </div>
              ` : ''}
            </div>
          `).join('')}
          <button type="button" class="btn btn-ghost btn-sm" data-add-post="${ci}">+ Add Post Link</button>
        </div>
  `;
}

// Switches the All/Creators/Pages filter: updates which entries
// renderCreatorsEditor() shows and keeps the tab buttons' active state in
// sync with it. Centralized here (rather than inline in the tab click
// handler) so the "+ Add Creator"/"+ Add Page"/type-toggle handlers can
// also call it when they need to clear a filter that would otherwise hide
// the very entry that was just added or switched.
function setReportCreatorsFilter(filter){
  reportCreatorsFilter = filter;
  const tabs = document.getElementById('reportFilterTabs');
  if(tabs) tabs.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
  renderCreatorsEditor();
}

function renderCreatorsEditor(){
  const wrap = document.getElementById('reportCreatorsList');
  if(!wrap) return;
  // Filter by index rather than filtering reportDraft.creators directly,
  // so `ci` below always stays the entry's real position in that array —
  // every data-creator/data-set-type/data-remove-creator attribute (and
  // all the index-based wiring in wireCreatorsEditorEvents) depends on
  // that staying true even when only a subset of entries is on screen.
  const indices = reportDraft.creators
    .map((c, ci) => ci)
    .filter(ci => reportCreatorsFilter === 'all' || (reportDraft.creators[ci].type === 'page' ? 'page' : 'creator') === reportCreatorsFilter);

  if(!reportDraft.creators.length){
    wrap.innerHTML = `<p style="color:var(--muted); font-size:13px; margin:4px 0 12px;">No creators or pages added yet.</p>`;
  } else if(!indices.length){
    wrap.innerHTML = `<p style="color:var(--muted); font-size:13px; margin:4px 0 12px;">No ${reportCreatorsFilter === 'creator' ? 'creators' : 'pages'} in this report yet.</p>`;
  } else {
    wrap.innerHTML = indices.map(ci => {
      const c = reportDraft.creators[ci];
      const type = c.type === 'page' ? 'page' : 'creator';
      return `
      <div class="report-creator-box">
        <div class="report-creator-head">
          <div class="report-type-toggle">
            <button type="button" class="report-type-btn ${type==='creator'?'active':''}" data-set-type="${ci}:creator">Creator</button>
            <button type="button" class="report-type-btn ${type==='page'?'active':''}" data-set-type="${ci}:page">Page</button>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-remove-creator="${ci}">Remove</button>
        </div>
        ${type === 'page' ? renderPageFields(c, ci) : renderCreatorFields(c, ci)}
      </div>
    `;
    }).join('');
  }
  wireCreatorsEditorEvents();
}

function wireCreatorsEditorEvents(){
  const wrap = document.getElementById('reportCreatorsList');
  if(!wrap) return;

  wrap.querySelectorAll('[data-set-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ci, newType] = btn.dataset.setType.split(':');
      reportDraft.creators[Number(ci)].type = newType;
      // If the list is filtered to one type and this toggle just moved the
      // entry to the other one, switching types would otherwise make the
      // box disappear mid-edit — fall back to "All" so it stays in view.
      if(reportCreatorsFilter !== 'all' && reportCreatorsFilter !== newType) setReportCreatorsFilter('all');
      else renderCreatorsEditor();
    });
  });

  wrap.querySelectorAll('.report-pick-talent').forEach(sel => {
    sel.addEventListener('change', (e) => {
      const ci = Number(e.target.dataset.creator);
      const talent = rosterData.find(t => t.id === e.target.value);
      if(!talent) return;
      const c = reportDraft.creators[ci];
      c.name = talent.name || c.name;
      // Auto-fills straight from the roster record so the two never drift
      // apart by a typo — this IS the match the Live Performance panel
      // relies on server-side, so picking a talent here is the easiest way
      // to get it right (a manually-typed email has to match exactly).
      c.email = talent.email || c.email;
      c.photo = photoOrFallback(talent) || c.photo;
      c.profiles = (talent.socials || []).filter(s => s.url).map(s => ({ platform: s.platform || 'Other', url: s.url }));
      // Same auto-fill idea for province: only applied when the roster's
      // free-text `location` happens to exactly match one of our dropdown
      // options, so a talent whose location is something unrelated (a
      // city, "Remote", etc.) just leaves this for manual entry instead of
      // filling in something wrong.
      if(!c.province && CANADIAN_PROVINCES.includes(talent.location)) c.province = talent.location;
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('.report-creator-name').forEach(inp => {
    inp.addEventListener('input', (e) => { reportDraft.creators[Number(e.target.dataset.creator)].name = e.target.value; });
  });
  wrap.querySelectorAll('.report-creator-province').forEach(sel => {
    sel.addEventListener('change', (e) => { reportDraft.creators[Number(e.target.dataset.creator)].province = e.target.value; });
  });
  wrap.querySelectorAll('.report-creator-email').forEach(inp => {
    inp.addEventListener('input', (e) => { reportDraft.creators[Number(e.target.dataset.creator)].email = e.target.value; });
  });
  wrap.querySelectorAll('.report-creator-photo-file').forEach(inp => {
    inp.addEventListener('change', async (e) => {
      const ci = Number(e.target.dataset.creator);
      const file = e.target.files[0];
      if(!file) return;
      try {
        reportDraft.creators[ci].photo = await uploadImage(file);
        renderCreatorsEditor();
      } catch(err){
        showToast(err.message);
      }
    });
  });
  wrap.querySelectorAll('[data-remove-creator]').forEach(btn => {
    btn.addEventListener('click', () => {
      reportDraft.creators.splice(Number(btn.dataset.removeCreator), 1);
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-add-rate]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ci = Number(btn.dataset.addRate);
      if(!reportDraft.creators[ci].rates) reportDraft.creators[ci].rates = [];
      reportDraft.creators[ci].rates.push({ deliverable: '', price: '' });
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-remove-rate]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ci, ri] = btn.dataset.removeRate.split(':').map(Number);
      reportDraft.creators[ci].rates.splice(ri, 1);
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('.report-rate-deliverable').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].rates[Number(e.target.dataset.idx)].deliverable = e.target.value;
    });
  });
  wrap.querySelectorAll('.report-rate-price').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].rates[Number(e.target.dataset.idx)].price = e.target.value;
    });
  });
  // Deliverables (type dropdown + quantity). Switching to/from "Custom…"
  // re-renders so the free-text box appears/disappears; typing a quantity or
  // custom name just updates the draft (no re-render, so focus is kept).
  wrap.querySelectorAll('[data-add-deliv]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ci = Number(btn.dataset.addDeliv);
      if(!reportDraft.creators[ci].deliverables) reportDraft.creators[ci].deliverables = [];
      reportDraft.creators[ci].deliverables.push({ type: DELIVERABLE_TYPES[0], count: 1 });
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-remove-deliv]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ci, di] = btn.dataset.removeDeliv.split(':').map(Number);
      reportDraft.creators[ci].deliverables.splice(di, 1);
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('.report-deliv-type').forEach(sel => {
    sel.addEventListener('change', (e) => {
      const d = reportDraft.creators[Number(e.target.dataset.creator)].deliverables[Number(e.target.dataset.idx)];
      if(e.target.value === '__custom'){ d.type = ''; d._custom = true; }
      else { d.type = e.target.value; delete d._custom; }
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('.report-deliv-custom').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const d = reportDraft.creators[Number(e.target.dataset.creator)].deliverables[Number(e.target.dataset.idx)];
      d.type = e.target.value;
      d._custom = true;
    });
  });
  wrap.querySelectorAll('.report-deliv-count').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].deliverables[Number(e.target.dataset.idx)].count = e.target.value;
    });
  });
  wrap.querySelectorAll('[data-add-profile]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ci = Number(btn.dataset.addProfile);
      if(!reportDraft.creators[ci].profiles) reportDraft.creators[ci].profiles = [];
      reportDraft.creators[ci].profiles.push({ platform: 'Instagram', url: '', followers: '' });
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-add-post]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ci = Number(btn.dataset.addPost);
      if(!reportDraft.creators[ci].posts) reportDraft.creators[ci].posts = [];
      reportDraft.creators[ci].posts.push({ platform: 'Instagram', url: '', label: '', thumbnail: '' });
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-remove-profile]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ci, pi] = btn.dataset.removeProfile.split(':').map(Number);
      reportDraft.creators[ci].profiles.splice(pi, 1);
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('[data-remove-post]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ci, pi] = btn.dataset.removePost.split(':').map(Number);
      reportDraft.creators[ci].posts.splice(pi, 1);
      renderCreatorsEditor();
    });
  });
  wrap.querySelectorAll('.report-profile-platform').forEach(sel => {
    sel.addEventListener('change', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].profiles[Number(e.target.dataset.idx)].platform = e.target.value;
      renderCreatorsEditor(); // re-render: the Auto-fetch button only shows for Instagram/YouTube
    });
  });
  wrap.querySelectorAll('.report-profile-url').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].profiles[Number(e.target.dataset.idx)].url = e.target.value;
    });
  });
  wrap.querySelectorAll('.report-profile-followers').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].profiles[Number(e.target.dataset.idx)].followers = e.target.value;
    });
  });
  wrap.querySelectorAll('.report-post-platform').forEach(sel => {
    sel.addEventListener('change', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].posts[Number(e.target.dataset.idx)].platform = e.target.value;
      renderCreatorsEditor(); // re-render: the "Auto-fetch thumbnail" button only shows for TikTok/YouTube
    });
  });
  wrap.querySelectorAll('.report-post-url').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].posts[Number(e.target.dataset.idx)].url = e.target.value;
    });
  });
  wrap.querySelectorAll('.report-post-label').forEach(inp => {
    inp.addEventListener('input', (e) => {
      reportDraft.creators[Number(e.target.dataset.creator)].posts[Number(e.target.dataset.idx)].label = e.target.value;
    });
  });
  wrap.querySelectorAll('.report-post-thumb-file').forEach(inp => {
    inp.addEventListener('change', async (e) => {
      const ci = Number(e.target.dataset.creator), pi = Number(e.target.dataset.idx);
      const file = e.target.files[0];
      if(!file) return;
      try {
        reportDraft.creators[ci].posts[pi].thumbnail = await uploadImage(file);
        renderCreatorsEditor();
      } catch(err){
        showToast(err.message);
      }
    });
  });
  wrap.querySelectorAll('[data-autofetch-thumb]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const [ci, pi] = btn.dataset.autofetchThumb.split(':').map(Number);
      const post = reportDraft.creators[ci].posts[pi];
      const url = (post.url || '').trim();
      if(!url){ showToast('Enter the post URL first'); return; }
      btn.disabled = true;
      try {
        const thumb = await fetchPostThumbnail(post.platform, url);
        if(!thumb){ showToast('Could not find a thumbnail for that URL'); return; }
        post.thumbnail = thumb;
        renderCreatorsEditor();
      } catch(err){
        showToast(err.message || 'Could not fetch a thumbnail for that URL');
      } finally {
        btn.disabled = false;
      }
    });
  });
  wrap.querySelectorAll('[data-fetch-stats]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const [ci, pi] = btn.dataset.fetchStats.split(':').map(Number);
      const post = reportDraft.creators[ci].posts[pi];
      const url = (post.url || '').trim();
      if(!url){ showToast('Enter the post URL first'); return; }
      btn.disabled = true;
      try {
        const stats = await api('/api/youtube-video-stats?url=' + encodeURIComponent(url));
        // Only the numbers/labels — not `title`/`fetchedAt` from the API
        // response — get stored on the post; keeps the saved JSON to just
        // what report.js actually renders.
        post.stats = {
          views: stats.views, likes: stats.likes, comments: stats.comments,
          viewsLabel: stats.viewsLabel, likesLabel: stats.likesLabel, commentsLabel: stats.commentsLabel,
        };
        renderCreatorsEditor();
        showToast('Stats fetched');
      } catch(err){
        showToast(err.message || 'Could not fetch stats for that video');
      } finally {
        btn.disabled = false;
      }
    });
  });
  // Per-profile Auto-fetch — only rendered for Instagram/YouTube rows (see
  // renderProfileLinksBlock above). Instagram goes through Meta's official
  // Business Discovery API (the only Meta-sanctioned way to read another
  // account's follower count with no login from that account — needs the
  // TARGET account to itself be a Business/Creator account, and
  // IG_BUSINESS_ACCOUNT_ID + IG_ACCESS_TOKEN configured on the server, see
  // IG_API_SETUP.md). YouTube reuses the same /api/youtube-latest endpoint
  // the platform preview modal uses, just for its channel.subscriberCountLabel
  // and ignoring the posts it also returns. Either way the field above
  // stays a normal text input — this button is a shortcut, not a
  // replacement, so manual entry always still works.
  wrap.querySelectorAll('[data-autofetch-profile-followers]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const [ci, pi] = btn.dataset.autofetchProfileFollowers.split(':').map(Number);
      const profile = reportDraft.creators[ci].profiles[pi];
      const url = (profile.url || '').trim();
      if(!url){ showToast('Enter the profile URL first'); return; }
      btn.disabled = true;
      try {
        if(profile.platform === 'Instagram'){
          const m = url.match(/instagram\.com\/([^/?#]+)/i);
          const username = m ? m[1] : null;
          if(!username){ showToast('Could not read a username from that Instagram URL'); return; }
          const result = await api('/api/instagram-follower-count?username=' + encodeURIComponent(username));
          profile.followers = result.followersLabel;
          showToast(`Pulled ${result.followersLabel} followers from @${username}`);
        } else if(profile.platform === 'YouTube'){
          const result = await api('/api/youtube-latest?count=1&channelUrl=' + encodeURIComponent(url));
          if(!result.channel || !result.channel.subscriberCountLabel){ showToast('That channel has its subscriber count hidden, or none was found'); return; }
          profile.followers = result.channel.subscriberCountLabel;
          showToast(`Pulled ${result.channel.subscriberCountLabel} subscribers`);
        } else {
          return;
        }
        renderCreatorsEditor();
      } catch(err){
        showToast(err.message || 'Could not fetch a follower count for that profile');
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// Auto-fetches a post's thumbnail without the manager needing to
// download/upload an image themselves — only possible for platforms
// with a public (or already-integrated) thumbnail source:
//  - YouTube: the thumbnail URL is fully predictable from the video ID
//    (no API key needed), so this is just a regex extraction.
//  - TikTok: reuses the existing /api/tiktok-oembed proxy (already
//    built for the media kit's "latest TikTok" feature) — it's a public
//    oEmbed endpoint, no auth/API key required.
// Instagram/X/etc. don't have a public oEmbed brxdge can call without
// Meta app review + an access token, so those platforms fall back to
// the manual "Upload thumbnail" button instead (see the Post Links UI).
async function fetchPostThumbnail(platform, url){
  if(platform === 'YouTube'){
    const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if(!m) return null;
    return `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg`;
  }
  if(platform === 'TikTok'){
    const data = await api('/api/tiktok-oembed?url=' + encodeURIComponent(url));
    return data.thumbnail_url || null;
  }
  return null;
}

/* ============================================================
   PAGE: CONTACT RESPONSES
   ============================================================ */
// "Instagram", "Word of mouth (Jane Doe)", or '' for messages sent before
// the site asked "How did you hear about us?".
function formatMessageSource(m){
  if(!m || !m.source) return '';
  return m.sourceDetail ? `${m.source} (${m.sourceDetail})` : m.source;
}

// Which of the site's four contact options a message came through
// (client revision, Nov 2026): Brand Partnerships, Talent Representation,
// Media Page Representation or General Inquiry. Messages sent before that
// carry it as an "[Inquiry type: Brand]" line at the top of the text
// instead, so those are read from there.
const MESSAGE_TYPES = ['Brand Partnerships', 'Talent Representation', 'Media Page Representation', 'General Inquiry'];
const LEGACY_MESSAGE_TYPES = { Brand: 'Brand Partnerships', Creator: 'Talent Representation', Page: 'Media Page Representation', Other: 'General Inquiry' };
function messageType(m){
  if(!m) return '';
  if(m.inquiryType) return m.inquiryType;
  const legacy = /^\[Inquiry type: ([^\]]+)\]/.exec(m.message || '');
  return legacy ? (LEGACY_MESSAGE_TYPES[legacy[1]] || legacy[1]) : '';
}
// The message text without the legacy "[Inquiry type: …]" line.
function messageBody(m){
  return String((m && m.message) || '').replace(/^\[Inquiry type: [^\]]+\]\s*/, '');
}
let messagesTypeFilter = 'All';

// One stat card per answer, most common first — a quick read on which
// channels are actually bringing in brands and talent. Only counts
// messages that answered (older ones predate the question).
function buildSourceBreakdown(){
  const counts = {};
  messagesData.forEach(m => { if(m.source) counts[m.source] = (counts[m.source] || 0) + 1; });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if(!entries.length) return '';
  const answered = entries.reduce((sum, [, n]) => sum + n, 0);
  return `
    <div class="source-breakdown-head">
      <h2>How they heard about us</h2>
      <p>${answered} of ${messagesData.length} message${messagesData.length === 1 ? '' : 's'} answered</p>
    </div>
    <div class="stat-row">
      ${entries.map(([source, n]) => `
        <div class="stat-card">
          <div class="lbl">${escapeHtml(source)}</div>
          <div class="val">${n} <span class="stat-pct">${Math.round((n / answered) * 100)}%</span></div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderMessagesPage(){
  const typeCounts = {};
  messagesData.forEach(m => { const t = messageType(m); if(t) typeCounts[t] = (typeCounts[t] || 0) + 1; });
  if(messagesTypeFilter !== 'All' && !typeCounts[messagesTypeFilter]) messagesTypeFilter = 'All';
  const visible = messagesData
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => messagesTypeFilter === 'All' || messageType(m) === messagesTypeFilter);
  const filterChips = ['All', ...MESSAGE_TYPES].map(t => {
    const n = t === 'All' ? messagesData.length : (typeCounts[t] || 0);
    return `<button type="button" class="chip${t === messagesTypeFilter ? ' active' : ''}" data-msg-type="${escapeHtml(t)}" aria-pressed="${t === messagesTypeFilter}"${n || t === 'All' ? '' : ' disabled'}>${escapeHtml(t)} <span class="chip-count">${n}</span></button>`;
  }).join('');
  document.getElementById('page-messages').innerHTML = `
    <h1 class="page-title">Contact Responses</h1>
    <p class="page-sub">Everyone who's submitted the site's contact form.</p>

    ${buildSourceBreakdown()}

    <div class="panel">
      <div class="panel-head"><div><h2>Messages</h2><p>${messagesTypeFilter === 'All' ? `${messagesData.length} total` : `${visible.length} of ${messagesData.length}`}</p></div></div>
      <div class="msg-type-filter" role="group" aria-label="Filter by inquiry type">${filterChips}</div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th>Date</th><th>Type</th><th>Name</th><th>Email</th><th>Talent</th><th>Heard via</th><th>Message</th><th></th></tr></thead>
        <tbody id="messagesTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  document.querySelectorAll('#page-messages [data-msg-type]').forEach(chip => {
    chip.addEventListener('click', () => { messagesTypeFilter = chip.dataset.msgType; renderMessagesPage(); });
  });
  const tbody = document.getElementById('messagesTbody');
  if(!visible.length){
    tbody.innerHTML = `<tr><td colspan="8" style="color:var(--muted); padding:16px 0;">${messagesData.length ? 'No messages of this type.' : 'No messages yet.'}</td></tr>`;
    return;
  }
  tbody.innerHTML = visible.map(({ m, i }) => `
    <tr class="clickable-row" data-open="${i}">
      <td style="white-space:nowrap;">${new Date(m.receivedAt).toLocaleDateString()}</td>
      <td>${messageType(m) ? `<span class="msg-type-tag">${escapeHtml(messageType(m))}</span>` : '—'}</td>
      <td><b>${escapeHtml(m.name)}</b></td>
      <td>${escapeHtml(m.email)}</td>
      <td>${escapeHtml(m.talent) || '—'}</td>
      <td>${escapeHtml(formatMessageSource(m)) || '—'}</td>
      <td class="truncate">${escapeHtml(messageBody(m))}</td>
      <td class="table-actions"><button class="btn btn-danger btn-sm" data-delete="${i}">Delete</button></td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-open]').forEach(row => {
    row.addEventListener('click', () => openMessageModal(messagesData[Number(row.dataset.open)]));
  });
  // Delete buttons live inside a clickable row — stop the click from also
  // bubbling up and opening the modal.
  tbody.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteMessage(messagesData[Number(btn.dataset.delete)]);
    });
  });
}

async function deleteMessage(m){
  if(!m) return;
  if(!confirm(`Delete the message from "${m.name}"? This can't be undone.`)) return;
  try {
    const id = m.id || m._id;
    if(!id){ throw new Error('This message has no id — cannot delete it yet.'); }
    await api('/api/contact-messages/' + encodeURIComponent(id), { method: 'DELETE' });
    messagesData = messagesData.filter(x => (x.id || x._id) !== id);
    updateMessagesBadge();
    document.getElementById('messageModalOverlay').classList.remove('show');
    showToast('Message deleted');
    renderMessagesPage();
  } catch(err){
    showToast(err.message);
  }
}

function openMessageModal(m){
  document.getElementById('messageModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${escapeHtml(m.name)}</h3>
    <p class="sub">${escapeHtml(m.email)} · ${new Date(m.receivedAt).toLocaleString()}${m.talent ? ' · Re: ' + escapeHtml(m.talent) : ''}</p>
    ${messageType(m) ? `<p class="sub" style="margin-top:-6px;">Inquiry type: <b>${escapeHtml(messageType(m))}</b></p>` : ''}
    ${m.source ? `<p class="sub" style="margin-top:-6px;">Heard about us via: <b>${escapeHtml(formatMessageSource(m))}</b></p>` : ''}
    <p style="white-space:pre-wrap; line-height:1.5; font-size:14.5px;">${escapeHtml(messageBody(m))}</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-danger" style="width:auto; margin-right:auto;" data-delete-msg>Delete</button>
      <a class="btn btn-primary" style="width:auto; text-decoration:none;" href="${replyMailtoHref(m)}">Reply by Email</a>
    </div>
  `;
  const overlay = document.getElementById('messageModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => overlay.classList.remove('show')));
  overlay.querySelector('[data-delete-msg]').addEventListener('click', () => deleteMessage(m));
}

// Builds a proper mailto: link. The previous version ran the whole address
// through encodeURIComponent(), which turns "@" into "%40" — most mail
// clients then fail to parse a recipient at all. Per RFC 6068 the address
// itself shouldn't be percent-encoded; only the query part (subject/body)
// should be.
function replyMailtoHref(m){
  const subject = 'Re: your message to BRXDGE' + (m.talent ? ` about ${m.talent}` : '');
  return `mailto:${m.email}?subject=${encodeURIComponent(subject)}`;
}

/* ============================================================
   PAGE: ADMIN PROFILE
   ============================================================ */
async function renderProfilePage(){
  try { adminsData = await api('/api/admins'); } catch(e){ adminsData = []; }

  document.getElementById('page-profile').innerHTML = `
    <h1 class="page-title">Admin Profile</h1>
    <p class="page-sub">Account settings, notes, and other admin logins.</p>

    <div class="panel">
      <div class="panel-head"><div><h2>Notes</h2><p>Private — only visible to you.</p></div></div>
      <form id="notesForm">
        <div class="field"><textarea id="notesInput" rows="5" placeholder="Anything worth remembering...">${escapeHtml(me.notes)}</textarea></div>
        <button type="submit" class="btn btn-primary" style="width:auto;">Save Notes</button>
      </form>
    </div>

    <div class="panel">
      <div class="panel-head"><div><h2>Change Password</h2></div></div>
      <form id="passwordForm">
        <div class="field-row">
          <div class="field"><label>Current Password</label><input type="password" id="currentPassword" required></div>
          <div class="field"><label>New Password</label><input type="password" id="newPassword" minlength="8" required></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:auto;">Update Password</button>
      </form>
    </div>

    <div class="panel">
      <div class="panel-head"><div><h2>Change Username</h2><p>Currently: <b>${escapeHtml(me.username)}</b></p></div></div>
      <form id="usernameForm">
        <div class="field-row">
          <div class="field"><label>New Username</label><input type="text" id="newUsername" required></div>
          <div class="field"><label>Current Password</label><input type="password" id="usernamePassword" required></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:auto;">Update Username</button>
      </form>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div><h2>Other Admin Accounts</h2><p>Everyone with access to this dashboard.</p></div>
      </div>
      <div class="table-scroll" style="margin-bottom:18px;">
      <table class="data-table">
        <thead><tr><th>Username</th><th>Created</th><th></th></tr></thead>
        <tbody id="adminsTbody"></tbody>
      </table>
      </div>
      <form id="addAdminForm">
        <div class="field-row">
          <div class="field"><label>New Admin Username</label><input type="text" id="newAdminUsername" required></div>
          <div class="field"><label>Password</label><input type="password" id="newAdminPassword" minlength="8" required></div>
        </div>
        <button type="submit" class="btn btn-ghost">+ Add Admin</button>
      </form>
    </div>
  `;

  const tbody = document.getElementById('adminsTbody');
  tbody.innerHTML = adminsData.map(a => `
    <tr>
      <td><b>${escapeHtml(a.username)}</b>${a.username === me.username ? ' <span style="color:var(--muted); font-weight:400;">(you)</span>' : ''}</td>
      <td>${new Date(a.createdAt).toLocaleDateString()}</td>
      <td>${a.username === me.username ? '' : `<button class="btn btn-danger btn-sm" data-remove="${escapeHtml(a.username)}">Remove</button>`}</td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if(!confirm(`Remove admin "${btn.dataset.remove}"?`)) return;
      try {
        await api('/api/admins/' + encodeURIComponent(btn.dataset.remove), { method: 'DELETE' });
        showToast('Admin removed');
        renderProfilePage();
      } catch(err){ showToast(err.message); }
    });
  });

  document.getElementById('notesForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/me/notes', { method: 'POST', body: JSON.stringify({ notes: document.getElementById('notesInput').value }) });
      me.notes = document.getElementById('notesInput').value;
      showToast('Notes saved');
    } catch(err){ showToast(err.message); }
  });

  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/me/password', { method: 'POST', body: JSON.stringify({
        currentPassword: document.getElementById('currentPassword').value,
        newPassword: document.getElementById('newPassword').value,
      })});
      showToast('Password updated');
      e.target.reset();
    } catch(err){ showToast(err.message); }
  });

  document.getElementById('usernameForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/me/username', { method: 'POST', body: JSON.stringify({
        newUsername: document.getElementById('newUsername').value.trim(),
        currentPassword: document.getElementById('usernamePassword').value,
      })});
      me.username = data.username;
      document.getElementById('whoamiName').textContent = data.username;
      showToast('Username updated');
      renderProfilePage();
    } catch(err){ showToast(err.message); }
  });

  document.getElementById('addAdminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admins', { method: 'POST', body: JSON.stringify({
        username: document.getElementById('newAdminUsername').value.trim(),
        password: document.getElementById('newAdminPassword').value,
      })});
      showToast('Admin account created');
      renderProfilePage();
    } catch(err){ showToast(err.message); }
  });
}

/* ============================================================
   PAGE: PORTAL ACCOUNTS
   Talent who signed up at /signup (approve, decline, link to their
   roster media kit) and the email + password logins brands use at
   /signin/brand to open their Brand Reports. API: talent-backend/portal.js
   ============================================================ */
async function loadPortal(){
  // Caught locally, like loadBrands(): if the backend hasn't been
  // redeployed with portal.js yet, the rest of the dashboard still loads.
  try { portalData = await api('/api/admin/portal-accounts'); }
  catch(err){ portalData = { talents: [], brands: [], reports: [], roster: [] }; }
}

function updatePortalBadge(){
  const n = portalData.talents.filter(t => t.status === 'pending').length;
  const badge = document.getElementById('portalBadge');
  badge.style.display = n ? 'inline-block' : 'none';
  badge.textContent = n;
}

function portalDate(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleDateString();
}

function renderPortalPage(){
  const P = portalData;
  updatePortalBadge();
  const counts = { all: P.talents.length, pending: 0, approved: 0, declined: 0 };
  P.talents.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
  const shown = P.talents.filter(t => portalFilter === 'all' || t.status === portalFilter);
  const rosterOptions = (selected) => `<option value="">Not linked</option>` + P.roster.map(r =>
    `<option value="${escapeHtml(r.id)}"${r.id === selected ? ' selected' : ''}>${escapeHtml(r.name)}</option>`).join('');
  const chips = [['pending', 'Waiting'], ['approved', 'Approved'], ['declined', 'Declined'], ['all', 'All']].map(([k, l]) =>
    `<button type="button" class="chip${portalFilter === k ? ' active' : ''}" data-portal-filter="${k}" aria-pressed="${portalFilter === k}">${l} <span class="chip-count">${counts[k] || 0}</span></button>`).join('');

  const talentRows = shown.length ? shown.map(t => `
    <tr>
      <td><b>${escapeHtml(t.name)}</b><br><span style="color:var(--muted)">${escapeHtml(t.handle)}</span></td>
      <td>${escapeHtml(t.email)}</td>
      <td>${escapeHtml(t.platform) || '—'}${t.niche ? `<br><span style="color:var(--muted)">${escapeHtml(t.niche)}</span>` : ''}</td>
      <td style="white-space:nowrap;">${portalDate(t.createdAt)}</td>
      <td><span class="portal-status portal-status--${escapeHtml(t.status)}">${escapeHtml(t.status)}</span></td>
      <td><select class="portal-select" data-talent-link="${t.id}" aria-label="Roster profile for ${escapeHtml(t.name)}">${rosterOptions(t.talent_id)}</select></td>
      <td class="table-actions">
        ${t.status !== 'approved' ? `<button class="btn btn-primary btn-sm" style="width:auto" data-talent-status="approved" data-id="${t.id}">Approve</button>` : ''}
        ${t.status === 'pending' ? `<button class="btn btn-ghost btn-sm" data-talent-status="declined" data-id="${t.id}">Decline</button>` : ''}
        ${t.status !== 'pending' ? `<button class="btn btn-ghost btn-sm" data-talent-status="pending" data-id="${t.id}">Move to waiting</button>` : ''}
        <button class="btn btn-danger btn-sm" data-talent-delete="${t.id}">Delete</button>
      </td>
    </tr>`).join('')
    : `<tr><td colspan="7" style="color:var(--muted); padding:16px 0;">${P.talents.length ? 'No accounts in this view.' : 'No talent has signed up yet. Share brxdge.ca/signup to start.'}</td></tr>`;

  const brandRows = P.brands.length ? P.brands.map(b => `
    <tr>
      <td><b>${escapeHtml(b.brandName)}</b></td>
      <td>${escapeHtml(b.contactName) || '—'}</td>
      <td>${escapeHtml(b.email)}</td>
      <td>${b.reportIds.length ? b.reportIds.map(id => { const r = P.reports.find(x => x.id === id); return r ? escapeHtml(r.title || r.brandName) : ''; }).filter(Boolean).join(', ') : '<span style="color:var(--muted)">None yet</span>'}</td>
      <td style="white-space:nowrap;">${portalDate(b.lastLoginAt)}</td>
      <td><span class="portal-status portal-status--${b.active ? 'active' : 'off'}">${b.active ? 'Active' : 'Off'}</span></td>
      <td class="table-actions">
        <button class="btn btn-ghost btn-sm" data-brand-edit="${b.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-brand-reset="${b.id}">New password</button>
        <button class="btn btn-ghost btn-sm" data-brand-toggle="${b.id}">${b.active ? 'Turn off' : 'Turn on'}</button>
        <button class="btn btn-danger btn-sm" data-brand-delete="${b.id}">Delete</button>
      </td>
    </tr>`).join('')
    : `<tr><td colspan="7" style="color:var(--muted); padding:16px 0;">No brand logins yet. Add one to let a brand open its reports with an email and password.</td></tr>`;

  const page = document.getElementById('page-portal');
  page.innerHTML = `
    <h1 class="page-title">Portal Accounts</h1>
    <p class="page-sub">Talent who signed up on the site, and the logins brands use to open their reports.</p>
    <div class="portal-links"><span><code>/signup</code> talent sign-up</span><span><code>/signin/talent</code></span><span><code>/signin/brand</code></span><span><code>/signin/staff</code></span></div>

    <div class="panel">
      <div class="panel-head"><div><h2>Talent sign-ups</h2><p>${counts.pending} waiting for review. Approving emails the talent (once email sending is set up). Link an account to its roster profile to show their media kit in their account.</p></div></div>
      <div class="msg-type-filter" role="group" aria-label="Filter talent accounts">${chips}</div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th>Talent</th><th>Email</th><th>Platform</th><th>Signed up</th><th>Status</th><th>Roster profile</th><th></th></tr></thead>
        <tbody>${talentRows}</tbody>
      </table>
      </div>
    </div>

    <div class="panel" style="margin-top:22px;">
      <div class="panel-head">
        <div><h2>Brand logins</h2><p>Each login opens only the reports you pick, without the passcode.</p></div>
        <button class="btn btn-primary" style="width:auto;" data-brand-add>+ Add brand login</button>
      </div>
      <div class="table-scroll">
      <table class="data-table">
        <thead><tr><th>Brand</th><th>Contact</th><th>Email</th><th>Reports</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead>
        <tbody>${brandRows}</tbody>
      </table>
      </div>
    </div>
  `;
}

// One delegated listener for the whole page (it re-renders often).
document.getElementById('page-portal').addEventListener('click', async (e) => {
  const el = e.target.closest('button');
  if(!el) return;
  const d = el.dataset;
  try {
    if(d.portalFilter){ portalFilter = d.portalFilter; renderPortalPage(); return; }
    if(d.talentStatus){
      el.disabled = true;
      await api('/api/admin/talent-accounts/' + d.id, { method: 'POST', body: JSON.stringify({ status: d.talentStatus }) });
      showToast(d.talentStatus === 'approved' ? 'Talent approved' : d.talentStatus === 'declined' ? 'Talent declined' : 'Moved to waiting');
    } else if(d.talentDelete){
      const t = portalData.talents.find(x => String(x.id) === d.talentDelete);
      if(!confirm(`Delete ${t ? t.name : 'this'}'s talent account? They won't be able to sign in. This can't be undone.`)) return;
      await api('/api/admin/talent-accounts/' + d.talentDelete, { method: 'DELETE' });
      showToast('Talent account deleted');
    } else if(d.brandAdd !== undefined){
      openBrandLoginModal(null); return;
    } else if(d.brandEdit){
      openBrandLoginModal(portalData.brands.find(b => String(b.id) === d.brandEdit)); return;
    } else if(d.brandReset){
      const b = portalData.brands.find(x => String(x.id) === d.brandReset);
      if(!confirm(`Make a new password for ${b.brandName}? Their current password stops working and they're signed out.`)) return;
      const r = await api('/api/admin/brand-accounts/' + b.id, { method: 'POST', body: JSON.stringify({ resetPassword: true }) });
      showBrandPassword(b, r.password, 'New password');
    } else if(d.brandToggle){
      const b = portalData.brands.find(x => String(x.id) === d.brandToggle);
      await api('/api/admin/brand-accounts/' + b.id, { method: 'POST', body: JSON.stringify({ active: !b.active }) });
      showToast(b.active ? 'Brand login turned off' : 'Brand login turned on');
    } else if(d.brandDelete){
      const b = portalData.brands.find(x => String(x.id) === d.brandDelete);
      if(!confirm(`Delete the ${b.brandName} login (${b.email})? This can't be undone.`)) return;
      await api('/api/admin/brand-accounts/' + b.id, { method: 'DELETE' });
      showToast('Brand login deleted');
    } else return;
    await loadPortal();
    renderPortalPage();
  } catch(err){
    showToast(err.message);
    el.disabled = false;
  }
});

document.getElementById('page-portal').addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-talent-link]');
  if(!sel) return;
  try {
    await api('/api/admin/talent-accounts/' + sel.dataset.talentLink, { method: 'POST', body: JSON.stringify({ talent_id: sel.value || null }) });
    showToast(sel.value ? 'Linked to roster profile' : 'Unlinked');
    await loadPortal();
  } catch(err){ showToast(err.message); }
});

function closePortalModal(){ document.getElementById('portalModalOverlay').classList.remove('show'); }

function openBrandLoginModal(existing){
  const reports = portalData.reports;
  const picked = new Set(existing ? existing.reportIds : []);
  document.getElementById('portalModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${existing ? 'Edit brand login' : 'Add brand login'}</h3>
    <p class="sub">${existing ? 'Change who this login belongs to and which reports it opens.' : 'A temporary password is made for you. Send it to the brand with the sign-in link.'}</p>
    <form id="brandLoginForm">
      <div class="field-row">
        <div class="field"><label for="blBrand">Brand name</label><input type="text" id="blBrand" required value="${escapeHtml(existing ? existing.brandName : '')}"></div>
        <div class="field"><label for="blContact">Contact name</label><input type="text" id="blContact" value="${escapeHtml(existing ? existing.contactName : '')}"></div>
      </div>
      <div class="field"><label for="blEmail">Email they sign in with</label><input type="email" id="blEmail" required value="${escapeHtml(existing ? existing.email : '')}"></div>
      <div class="field">
        <label>Reports this login can open</label>
        ${reports.length ? `<div class="portal-reports">${reports.map(r => `<label><input type="checkbox" value="${escapeHtml(r.id)}"${picked.has(r.id) ? ' checked' : ''}> ${escapeHtml(r.title || r.brandName)} <span style="color:var(--muted)">· ${escapeHtml(r.brandName)}</span></label>`).join('')}</div>`
          : `<p class="field-hint">No Brand Reports yet. Create one under Brand Reports, then come back to add it.</p>`}
      </div>
      <p class="login-error" id="blError"></p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary" style="width:auto;">${existing ? 'Save' : 'Create login'}</button>
      </div>
    </form>
  `;
  const overlay = document.getElementById('portalModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closePortalModal));
  // When adding, tick the reports for a brand with the same name as you type.
  if(!existing){
    document.getElementById('blBrand').addEventListener('input', (e) => {
      const name = e.target.value.trim().toLowerCase();
      overlay.querySelectorAll('.portal-reports input').forEach(cb => {
        const r = reports.find(x => x.id === cb.value);
        if(r && !cb.dataset.touched) cb.checked = !!name && r.brandName.trim().toLowerCase() === name;
      });
    });
    overlay.querySelectorAll('.portal-reports input').forEach(cb => cb.addEventListener('change', () => { cb.dataset.touched = '1'; }));
  }
  document.getElementById('brandLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('blError');
    errEl.classList.remove('show');
    const body = {
      brandName: document.getElementById('blBrand').value.trim(),
      contactName: document.getElementById('blContact').value.trim(),
      email: document.getElementById('blEmail').value.trim(),
      reportIds: [...overlay.querySelectorAll('.portal-reports input:checked')].map(cb => cb.value),
    };
    const btn = e.target.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const r = await api(existing ? '/api/admin/brand-accounts/' + existing.id : '/api/admin/brand-accounts', { method: 'POST', body: JSON.stringify(body) });
      await loadPortal();
      renderPortalPage();
      if(existing){ closePortalModal(); showToast('Brand login saved'); }
      else showBrandPassword(body, r.password, 'Login created');
    } catch(err){
      errEl.textContent = err.message;
      errEl.classList.add('show');
    } finally {
      btn.disabled = false;
    }
  });
}

// Shown once, right after creating a login or making a new password —
// the server only stores a hash, so this is the only time it's readable.
function showBrandPassword(b, password, title){
  const url = `${location.origin}/signin/brand`;
  const message = `Your BRXDGE brand login\n\nSign in: ${url}\nEmail: ${b.email}\nPassword: ${password}\n\nYou can change the password after signing in.`;
  document.getElementById('portalModal').innerHTML = `
    <button class="modal-close" data-close>&times;</button>
    <h3>${escapeHtml(title)}</h3>
    <p class="sub">Send these to ${escapeHtml(b.contactName || b.brandName)}. The password is shown only this once.</p>
    <div class="portal-temp">
      <div>Sign in at <b>${escapeHtml(url)}</b></div>
      <div style="margin-top:6px;">Email <b>${escapeHtml(b.email)}</b></div>
      <div style="margin-top:6px;">Password <code>${escapeHtml(password)}</code></div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" id="copyBrandLogin">Copy message</button>
      <button type="button" class="btn btn-primary" style="width:auto;" data-close>Done</button>
    </div>
  `;
  const overlay = document.getElementById('portalModalOverlay');
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closePortalModal));
  document.getElementById('copyBrandLogin').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(message); showToast('Copied'); }
    catch(err){ showToast('Copy blocked. Select the details and copy them by hand.'); }
  });
}

/* ---------------- BOOT ---------------- */
(async function boot(){
  if(token){
    try { await enterDashboard(); } catch(e){ signOut(); }
  }
})();
