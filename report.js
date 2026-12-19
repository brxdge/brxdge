/* ============================================================
   report.js — powers report.html, the private brand-facing
   campaign PORTAL. Reads ?t=<shareToken> from the URL, fetches
   GET /api/campaign-reports/by-token/:token (the one unauthenticated
   read the backend exposes for this feature — see talent-backend/
   index.js), and renders the creators + their profile/post links. 
   No admin auth, no login — the token in the URL IS the access
   control, so treat this file as public-readable (it is).
   ============================================================ */

/* ---------------- THEME TOGGLE ----------------
   Same localStorage key + class as script.js's toggleTheme(), applied
   before first paint by the inline <script> in report.html's <head>. */
(function initThemeToggle(){
  const STORAGE_KEY = 'brxdge-theme';
  const btn = document.getElementById('themeToggle');
  if(!btn) return;
  btn.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark-mode');
    try { localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light'); } catch(e) {}
  });
})();

/* ---------------- COLORED PLATFORM ICONS ----------------
   Same icon paths as platformIconColor() in script.js/admin.js —
   copied rather than shared via a <script> include, since this page
   intentionally has no dependency on the rest of the site's (much
   heavier) script.js. Full-color reads more like a real product
   surface than the flat monochrome set, which is why the portal uses
   this version everywhere instead. */
function platformIconColor(p){
  const uid = Math.random().toString(36).slice(2, 9);
  const icons = {
    'Instagram': `
      <defs><linearGradient id="igGrad-${uid}" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFDD55"/><stop offset="26%" stop-color="#FF543E"/>
        <stop offset="60%" stop-color="#C837AB"/><stop offset="100%" stop-color="#5B51D8"/>
      </linearGradient></defs>
      <rect width="34" height="34" rx="9" fill="url(#igGrad-${uid})"/>
      <rect x="9" y="9" width="16" height="16" rx="5" stroke="#fff" stroke-width="1.8" fill="none"/>
      <circle cx="17" cy="17" r="4.2" stroke="#fff" stroke-width="1.8" fill="none"/>
      <circle cx="22.3" cy="11.7" r="1.1" fill="#fff"/>`,
    'TikTok': `
      <rect width="34" height="34" rx="9" fill="#000"/>
      <path d="M21 8.2c.5 3 2.6 4.9 5 5.2" stroke="#25F4EE" stroke-width="1.9" fill="none" stroke-linecap="round" transform="translate(-1.3,0)"/>
      <path d="M19.7 8c.5 3 2.6 4.9 5 5.2" stroke="#FE2C55" stroke-width="1.9" fill="none" stroke-linecap="round" transform="translate(1.3,0)"/>
      <path d="M20 8v12.3a3.9 3.9 0 1 1-3-3.8" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round"/>`,
    'YouTube': `
      <rect width="34" height="34" rx="9" fill="#FF0000"/>
      <path d="M14.5 12.3l8 4.7-8 4.7z" fill="#fff"/>`,
    'Twitter / X': `
      <rect width="34" height="34" rx="9" fill="#000"/>
      <path d="M9 9l16 16M25 9L9 25" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
    'Facebook': `
      <rect width="34" height="34" rx="9" fill="#1877F2"/>
      <path d="M19.6 12.1h2.1V8.8h-2.8c-2.4 0-4 1.6-4 4.3V15H12v3.4h2.9V27h3.6v-8.6h2.7l.4-3.4h-3.1v-1.4c0-.9.4-1.5 1.1-1.5z" fill="#fff"/>`,
    'Snapchat': `
      <rect width="34" height="34" rx="9" fill="#FFFC00"/>
      <path d="M17 8.6c2.9 0 4.9 2.1 4.9 5.2 0 1.2 0 2.3.3 3.1.4.8 1.1 1.1 1.9 1.5.5.2.5.9 0 1.1-.6.4-1.4.6-1.4 1.1 0 .3.3.9.9 1.5-.2.6-1.1.9-1.9 1-.1.6-.3 1.2-1.1 1.2-.8 0-1.2-.3-2.2-.3-1 0-1.6.7-2.4.7s-1.5-.7-2.4-.7c-1 0-1.4.3-2.2.3-.8 0-1-.6-1.1-1.2-.8-.1-1.7-.4-1.9-1 .6-.6.9-1.2.9-1.5 0-.5-.8-.7-1.4-1.1-.5-.2-.5-.9 0-1.1.8-.4 1.5-.7 1.9-1.5.3-.8.3-1.9.3-3.1 0-3.1 2-5.2 4.9-5.2z" fill="#000" fill-opacity="0.82"/>`,
    'Twitch': `
      <rect width="34" height="34" rx="9" fill="#9146FF"/>
      <path d="M11.2 8.5h13v9.6l-3.2 3.2h-3l-2.4 2.4h-2.1v-2.4h-2.3V8.5z" stroke="#fff" stroke-width="1.4" fill="none"/>
      <path d="M18 12v4M21.6 12v4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`,
    'LinkedIn': `
      <rect width="34" height="34" rx="9" fill="#0A66C2"/>
      <circle cx="11.6" cy="11.2" r="1.6" fill="#fff"/>
      <rect x="10.3" y="14.7" width="2.6" height="10.1" fill="#fff"/>
      <path d="M16.4 14.7h2.5v1.4c.6-1 1.7-1.7 3.2-1.7 2.5 0 4 1.6 4 4.9v6.3h-2.6v-5.9c0-1.6-.6-2.6-2-2.6-1.1 0-1.8.8-2.1 1.6-.1.2-.1.6-.1 1v5.9h-2.6V14.7z" fill="#fff"/>`,
    'Pinterest': `
      <rect width="34" height="34" rx="9" fill="#E60023"/>
      <path d="M17 8.4c-4.7 0-7.2 3.3-7.2 6.7 0 1.6.9 3.6 2.3 4.3.2.1.4 0 .4-.2l.3-1.2c.1-.3 0-.4-.1-.6-.6-.7-1-1.7-1-2.9 0-3.7 2.8-6.3 6.4-6.3 3.1 0 4.9 1.9 4.9 4.5 0 3.4-1.5 6.2-3.6 6.2-1.2 0-2.1-1-1.8-2.2.3-1.4.9-2.9.9-4 0-.9-.5-1.6-1.5-1.6-1.2 0-2.2 1.2-2.2 2.9 0 1 .4 1.7.4 1.7s-1.3 5.1-1.5 6c-.4 1.7-.1 3.7 0 3.9.1.1.1.1.2 0 .1-.1 1.3-1.6 1.7-3.1.1-.5.7-2.7.7-2.7.3.6 1.4 1.2 2.5 1.2 3.3 0 5.8-3 5.8-6.9.1-3.7-3-6.6-7.4-6.6z" fill="#fff"/>`,
    'Threads': `
      <rect width="34" height="34" rx="9" fill="#000"/>
      <path d="M12.4 11.3c2.3-1.3 5.7-.8 6.3 2.2.5 2.5-.7 5.4-3.8 5.4-2 0-3.2-1.1-3.2-2.6 0-1.7 1.9-2.5 4-2.5 1.8 0 2.9.5 3.5 1.2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    'Other': `
      <rect width="34" height="34" rx="9" fill="#6b6b6b"/>
      <path d="M13.5 17a3.5 3.5 0 0 1 3.5-3.5H19a3.5 3.5 0 1 1 0 7h-1.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M20.5 17a3.5 3.5 0 0 1-3.5 3.5H15a3.5 3.5 0 1 1 0-7h1.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg width="100%" height="100%" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg">${icons[p] || icons['Other']}</svg>`;
}
function platformBadge(p, size){
  return `<span class="platform-badge" style="width:${size}px; height:${size}px;">${platformIconColor(p)}</span>`;
}

function escapeHtml(str){
  return (str || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Same slug rule as script.js's slugify()/shareUrlFor() — copied rather
// than shared, same reasoning as the icon set above. talent.html reads a
// ?talent=<slug> URL param and auto-opens the matching roster entry's
// media kit on load (matched by slugify(name), not by id — see the
// "Deep link" block in script.js's init()), which is exactly what lets
// this page link out to "the real media kit" without needing a talent id
// of its own (a campaign report only ever stores name/photo/profiles).
function slugify(str){
  return (str || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function mediaKitUrlFor(name){
  // Root-absolute, not relative — this page is also reached at
  // /<slug>-report/ now (see the comment on report.html's <head> asset
  // links), and a relative "talent.html" would try to resolve under that
  // fake path and 404.
  return `/talent.html?talent=${encodeURIComponent(slugify(name))}`;
}

// Same fallback avatar generator used across the rest of the site
// (admin.js's photoOrFallback / script.js's talent placeholder) — kept
// visually consistent even though this file doesn't share code with them.
function creatorPhotoOrFallback(c){
  const p = c && c.photo ? String(c.photo).trim() : '';
  if(p) return p;
  const seed = (c && c.name) || 'C';
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=c8302c,f0c239,fff8e9`;
}

function formatUpdatedDate(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  if(isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/* ---------------- PUBLIC ROSTER LOOKUP (for the overview popup) ----------------
   GET /api/roster is the same public, unauthenticated endpoint talent.html
   itself uses to render every media kit — it already returns cover photo,
   niche, socials, and audience stats for every non-hidden talent, no
   token required (see the isSignedIn() branch in talent-backend/index.js).
   A campaign report's own creator objects never store that data, so the
   overview popup fetches this once, matches by the same slugify(name)
   rule the ?talent= deep link uses, and treats it as a purely optional
   enhancement — no match just means the popup stays lightweight. */
let publicRosterPromise = null;
function loadPublicRosterOnce(){
  if(!publicRosterPromise){
    publicRosterPromise = fetch(`${API}/api/roster`).then(r => r.ok ? r.json() : []).catch(() => []);
  }
  return publicRosterPromise;
}
function findRosterMatch(roster, name){
  const slug = slugify(name);
  if(!slug) return null;
  return (Array.isArray(roster) ? roster : []).find(t => slugify(t.name) === slug) || null;
}
function rosterCoverUrl(t){
  if(t.coverPhoto && String(t.coverPhoto).trim()) return String(t.coverPhoto).trim();
  return creatorPhotoOrFallback(t);
}

// Compact version of script.js's Creator Snapshot ("at a glance") card —
// same fields, same grouping, just re-authored small enough for a popup.
const SNAPSHOT_ICONS = {
  niche: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12.59 2.59a2 2 0 0 0-1.42-.59H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l9 9a2 2 0 0 0 2.82 0l7.17-7.17a2 2 0 0 0 0-2.82l-9-9Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor"/></svg>',
  platforms: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/></svg>',
  audience: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="8" r="3.2" stroke="currentColor" stroke-width="1.8"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16 8.5a3 3 0 1 1 0-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M15 14c2.8.3 5 2.8 5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  content: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 9.5h5M2.5 14.5h5M16 9.5h5M16 14.5h5" stroke="currentColor" stroke-width="1.8"/></svg>',
};
function snapshotNiches(t){
  return (t.niche || '').split(/[/,&]/).map(s => s.trim()).filter(Boolean);
}
function renderModalSnapshot(t){
  const niches = snapshotNiches(t);
  const platforms = [...new Set((t.socials || []).map(s => s.platform).filter(Boolean))];
  const audienceChips = [t.audienceAgeRange, t.location, t.gender].filter(Boolean);
  const contentChips = Array.isArray(t.contentFormats) ? t.contentFormats.filter(Boolean) : [];
  const rows = [
    { label: 'Niche', icon: SNAPSHOT_ICONS.niche, items: niches },
    { label: 'Platforms', icon: SNAPSHOT_ICONS.platforms, items: platforms },
    { label: 'Audience', icon: SNAPSHOT_ICONS.audience, items: audienceChips },
    { label: 'Content', icon: SNAPSHOT_ICONS.content, items: contentChips },
  ].filter(r => r.items.length);
  if(!rows.length) return '';
  return rows.map(r => `
    <div class="creator-modal-snap-row">
      <span class="creator-modal-snap-label">${r.icon}${escapeHtml(r.label)}</span>
      <div class="creator-modal-snap-chips">${r.items.map(i => `<span class="creator-modal-snap-chip">${escapeHtml(i)}</span>`).join('')}</div>
    </div>
  `).join('');
}
// "Toronto, Ontario" when both are filled in, otherwise whichever one is.
function placeLabel(c){
  return [c.city, c.province].map(v => String(v || '').trim()).filter(Boolean).join(', ');
}
// Modal version of creatorMetaLine() — just province now; see the comment
// on creatorMetaLine() above for why followers moved to per-profile badges
// instead of one combined chip here (the modal's own profile list below
// shows each platform's count right next to it).
function renderModalMeta(c){
  const chips = [];
  const place = placeLabel(c);
  if(place) chips.push(escapeHtml(place));
  if(!chips.length) return '';
  return `<div class="creator-modal-meta-chips">${chips.map(ch => `<span class="creator-modal-snap-chip">${ch}</span>`).join('')}</div>`;
}

// The team enters each platform's audience size as a Rates row
// ("Instagram followers" -> 4,900,000, "YouTube subscribers" -> 91,000)
// right next to the real prices. Those rows are the source of truth for the
// count shown on each platform badge on the card, so nothing has to be
// re-entered or migrated: this reads them straight off c.rates.
//   - `counts`: { Instagram: '4,900,000', ... } for the badges
//   - `prices`: the real rates only (follower rows removed) — used for the
//     rate badge so "4,900,000" never shows up as a "From $..." price
// An explicit per-profile Followers value (profile.followers) always wins
// over a Rates-derived one — see creatorBadges().
const FOLLOWER_PLATFORMS = ['Instagram','TikTok','YouTube','Twitter / X','Facebook','Snapchat','Twitch','LinkedIn','Pinterest','Threads'];
function followerRowPlatform(rate){
  const label = String((rate && rate.deliverable) || '').toLowerCase();
  if(!label.includes('follower') && !label.includes('subscriber')) return null;
  return FOLLOWER_PLATFORMS.find(p => label.includes(p.toLowerCase())) || null;
}
// Placeholder text people type when a number isn't known ("Not provided",
// "N/A", "-", "TBD"...). It must never show on a card as if it were a count
// or a rate — a platform with only a placeholder and no link is hidden.
const PLACEHOLDER_RE = /^(n\/?a|none|null|nil|no|not\s*(provided|available|given|applicable|listed|set)|unknown|unavailable|tbd|tba|pending|private|hidden|\?+|-+|–+|—+|\.+)$/i;
function isPlaceholder(value){
  return PLACEHOLDER_RE.test(String(value == null ? '' : value).trim());
}
// A usable audience count: non-empty, not a placeholder, and contains a digit
// (so "4,900,000", "91K" and "1.2M" pass; "Not provided" doesn't).
function cleanCount(value){
  const v = String(value == null ? '' : value).trim();
  if(!v || isPlaceholder(v) || !/\d/.test(v)) return '';
  return v;
}
function splitRates(c){
  const rates = Array.isArray(c.rates) ? c.rates : [];
  const counts = {}, prices = [];
  rates.forEach(r => {
    const platform = followerRowPlatform(r);
    if(platform){
      // Follower/subscriber row: never a price. Keep it as a count only
      // when it holds a real number; placeholders are dropped entirely.
      const value = cleanCount(r && r.price);
      if(value && !counts[platform]) counts[platform] = value;
      return;
    }
    prices.push(r);
  });
  return { counts, prices };
}

// Every platform badge a card should show, in order: each profile row that has
// a URL and/or a follower count, then any platform that only has a count in
// Rates (no profile row at all). A badge with no URL is shown as a plain,
// non-clickable chip — the link can be added whenever it's ready, but the
// count shouldn't have to wait for it. Rates-derived counts attach to the
// first profile of that platform only, so two Instagram rows can't both
// claim the same number.
function creatorBadges(c){
  const { counts } = splitRates(c);
  const profiles = Array.isArray(c.profiles) ? c.profiles : [];
  const ratesUsed = new Set();
  const badges = [];
  profiles.forEach(p => {
    const platform = p.platform || 'Other';
    const url = String(p.url || '').trim();
    let followers = cleanCount(p.followers);
    if(!followers && counts[platform] && !ratesUsed.has(platform)){
      followers = counts[platform];
      ratesUsed.add(platform);
    }
    if(url || followers) badges.push({ platform, url, followers, profile: p });
  });
  const seen = new Set(profiles.map(p => p.platform || 'Other'));
  Object.keys(counts).forEach(platform => {
    if(!seen.has(platform)) badges.push({ platform, url: '', followers: counts[platform], profile: null });
  });
  return badges;
}

// Deliverables a creator is scheduled to produce for this campaign —
// c.deliverables = [{ type: 'Feed post', count: 4 }, { type: 'Story', count: 2 }].
// Shown on the card as "4 Feed posts" / "2 Stories" chips so a brand sees the
// scope of work without asking. Same type entered twice is summed (case-
// insensitive); blank types and zero/invalid counts are dropped.
function pluralizeDeliverable(type, count){
  if(count === 1) return type;
  if(/[^aeiou]y$/i.test(type)) return type.replace(/y$/i, 'ies');
  if(/s$/i.test(type)) return type;
  return type + 's';
}
function creatorDeliverables(c){
  const list = Array.isArray(c && c.deliverables) ? c.deliverables : [];
  const order = [], totals = {};
  list.forEach(d => {
    const type = String((d && d.type) || '').trim();
    const count = Math.floor(Number(d && d.count));
    if(!type || !Number.isFinite(count) || count < 1) return;
    const key = type.toLowerCase();
    if(!(key in totals)){ totals[key] = { type, count: 0 }; order.push(key); }
    totals[key].count += count;
  });
  return order.map(k => totals[k]);
}

function buildMarqueeGroup(name){
  const upper = escapeHtml((name || '').toUpperCase());
  const sep = `<span class="creator-modal-marquee-sep">•</span>`;
  return `<span>${upper}</span>${sep}<span>${upper}</span>${sep}<span>${upper}</span>${sep}`;
}

function showState(which){
  document.getElementById('loadingState').style.display = which === 'loading' ? 'flex' : 'none';
  document.getElementById('errorState').style.display = which === 'error' ? 'flex' : 'none';
  document.getElementById('gateState').style.display = which === 'gate' ? 'flex' : 'none';
  document.getElementById('reportRoot').style.display = which === 'report' ? 'block' : 'none';
}

let currentCreators = []; // full list, so search can filter without re-fetching
let currentReport = null; // the loaded report — the Message Us form tags its submission with this

// Which type the Creators/Pages stat tiles are currently filtering the grid
// to — 'all' | 'creator' | 'page'. Reset whenever a report loads (see
// renderReport below) so it never carries over if this ever runs twice.
let currentCreatorTypeFilter = 'all';

// The stat strip at the top doubles as a type filter: the Creators and
// Pages tiles are real buttons (clicking one filters the grid below to
// just that type, same tile again clears it back to "All"), while Posts/
// Platforms/Last Updated stay plain, non-interactive tiles since there's
// nothing to filter by for those.
function renderStats(report, creators){
  const creatorCount = creators.filter(c => c.type !== 'page').length;
  const pageCount = creators.filter(c => c.type === 'page').length;
  const postsCount = creators.reduce((sum, c) => sum + (Array.isArray(c.posts) ? c.posts.filter(p => p.url).length : 0), 0);
  const platforms = new Set();
  creators.forEach(c => {
    (c.profiles || []).forEach(p => { if(p.url) platforms.add(p.platform || 'Other'); });
    (c.posts || []).forEach(p => { if(p.url) platforms.add(p.platform || 'Other'); });
  });

  const stats = [
    { val: creatorCount, lbl: creatorCount === 1 ? 'Creator' : 'Creators', filterType: 'creator' },
    { val: pageCount, lbl: pageCount === 1 ? 'Page' : 'Pages', filterType: 'page' },
    // Skipped entirely when there are no posts yet, rather than showing
    // "0 Posts" — a lot of reports are just a roster (page/creator list
    // for a brand to review) with nothing posted yet, so that tile would
    // read as a missing feature more than a real stat.
    postsCount > 0 ? { val: postsCount, lbl: postsCount === 1 ? 'Post' : 'Posts' } : null,
    { val: platforms.size, lbl: platforms.size === 1 ? 'Platform' : 'Platforms' },
    { val: formatUpdatedDate(report.updatedAt), lbl: 'Last Updated' },
  ].filter(Boolean);

  document.getElementById('reportStats').innerHTML = stats.map(s => {
    if(!s.filterType){
      return `
        <div class="report-stat">
          <div class="rs-val">${s.val}</div>
          <div class="rs-lbl">${s.lbl}</div>
        </div>
      `;
    }
    const active = currentCreatorTypeFilter === s.filterType;
    return `
      <button type="button" class="report-stat report-stat-btn${active ? ' report-stat-active' : ''}" data-filter-type="${s.filterType}" aria-pressed="${active}">
        <div class="rs-val">${s.val}</div>
        <div class="rs-lbl">${s.lbl}</div>
      </button>
    `;
  }).join('');
}

/* ---------------- LIVE PERFORMANCE PANEL ----------------
   A compact donut chart in the header's top-right, showing either real
   reach (summed from the roster's follower counts) or, failing that, a
   posts-by-platform breakdown. All the actual computation — including
   matching each report creator to their real roster entry — happens on
   the SERVER now (see computeLiveMetrics() in talent-backend/index.js):
   report.js just draws whatever `report.liveMetrics` it was handed.

   This used to match by name against the PUBLIC roster endpoint and
   render a rotating 3D bar chart client-side. Two things changed it:
   matching by name was fragile (two creators can share a display name),
   and doing the match here at all meant every talent's follower data had
   to be public just so this page could read it. Matching by email is far
   more reliable, but email is private contact info — it must never sit in
   an unauthenticated JSON response (see GET /api/roster's stripping in
   index.js) just so a client-side script could compare it. Moving the
   whole computation server-side solves both: the match happens with
   direct database access, and only the aggregated numbers (never any
   email) come back down to the browser.

   "Live" still means "as current as the roster," not a pushed feed — see
   scheduleLiveRefresh() below, which silently re-unlocks the report every
   45s (skipped while the tab is hidden) so the panel picks up a follower
   update a manager makes while a brand happens to have this page open. */

// Solid, single-hex stand-ins for platformIconColor()'s full-color badges
// above — a stroke segment needs one flat fill, not a multi-stop gradient.
// Picked to stay recognizably "that platform" while working on both the
// light and dark panel surface; every segment is also paired with the
// real colored badge + platform name + value in the legend below, so
// nothing here is read by hue alone.
const RING_COLORS = {
  'Instagram': '#D6249F',
  'TikTok': '#1478A8',
  'YouTube': '#FF0000',
  'Twitter / X': '#1D9BF0',
  'Facebook': '#3B5FE0',
  'Snapchat': '#C9A100',
  'Twitch': '#9146FF',
  'LinkedIn': '#0A66C2',
  'Pinterest': '#E0447A',
  'Threads': '#4B4B4B',
  'Other': '#767E8C',
};
function ringColorFor(platform){
  return RING_COLORS[platform] || RING_COLORS['Other'];
}

function renderLivePanel(metrics){
  const panel = document.getElementById('reportLivePanel');
  if(!panel) return;
  if(!metrics || !Array.isArray(metrics.bars) || !metrics.bars.length){
    panel.style.display = 'none';
    return;
  }
  panel.style.display = 'flex';
  document.getElementById('rlpLabel').textContent = metrics.label;
  document.getElementById('rlpTotal').textContent = metrics.totalLabel;
  panel.classList.toggle('rlp-is-live', !!metrics.live);

  const total = metrics.bars.reduce((sum, b) => sum + b.value, 0) || 1;
  const R = 27, SW = 12, C = 2 * Math.PI * R, GAP = 2.4; // GAP: px of circumference left as a surface gap between segments
  let cumulative = 0;
  const segments = metrics.bars.map(b => {
    const segLen = (b.value / total) * C;
    const visible = Math.max(segLen - GAP, 0.001);
    const dashoffset = -cumulative;
    cumulative += segLen;
    return `<circle class="rlp-seg" cx="36" cy="36" r="${R}" stroke="${ringColorFor(b.label)}" stroke-width="${SW}" fill="none" stroke-linecap="round" stroke-dasharray="${visible} ${C}" stroke-dashoffset="${dashoffset}"><title>${escapeHtml(b.label)}: ${escapeHtml(b.valueLabel)}</title></circle>`;
  }).join('');

  document.getElementById('rlpCanvasWrap').innerHTML = `
    <svg class="rlp-ring" viewBox="0 0 72 72" role="img" aria-label="${escapeHtml(metrics.label)}">
      <circle class="rlp-ring-track" cx="36" cy="36" r="${R}" stroke-width="${SW}"></circle>
      <g transform="rotate(-90 36 36)">${segments}</g>
    </svg>
    <div class="rlp-legend">
      ${metrics.bars.map(b => `
        <div class="rlp-legend-row">
          <span class="rlp-swatch" style="background:${ringColorFor(b.label)}"></span>
          ${platformBadge(b.label, 15)}
          <span class="rlp-legend-name">${escapeHtml(b.label)}</span>
          <span class="rlp-legend-val">${escapeHtml(b.valueLabel)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

// Re-unlocks the report (cheap — same passcode round trip the gate already
// does) every 45s so liveMetrics stays current, skipped while the tab is
// hidden. Guarded so a second renderReport() call (there isn't one today,
// but future-proofing costs nothing) can't stack a duplicate interval.
let liveRefreshTimer = null;
function scheduleLiveRefresh(identifier, passcode){
  if(liveRefreshTimer || !identifier || !passcode) return;
  liveRefreshTimer = setInterval(() => {
    if(document.hidden) return;
    unlockReport(identifier, passcode).then(report => { if(report) renderLivePanel(report.liveMetrics); }).catch(() => {});
  }, 45000);
}

// Follower count + province, shown as a clean line under the name instead
// of being typed into the name field itself (e.g. "6ixBuzz TV, 2.6 million
// followers, Ontario" all crammed into one string) — only renders the
// parts that are actually filled in on this creator. Follower Count stays
// Page-only (see renderModalMeta() above for why); Province is editable
// for both Page and Creator entries in the admin editor, so it's shown
// here for either type.
function creatorMetaLine(c){
  const parts = [];
  // Follower/subscriber counts now live per-profile (see
  // renderProfileLinksBlock in admin.js) and show right on each platform
  // badge below instead of one combined number here — a creator can be at
  // 4.9M on Instagram and 91K on YouTube at once, and a single line here
  // couldn't represent both. This line is just province now.
  const place = placeLabel(c);
  if(place) parts.push(escapeHtml(place));
  return parts.join(' &middot; ');
}

// Rate shown right beside the creator/page's name on their card — a brand
// scanning the roster shouldn't have to open the overview popup just to
// see what someone charges. Rates is a list of {deliverable, price}; with
// more than one, this shows the lowest priced one ("From $X") rather than
// cramming every deliverable into a one-line badge. Follower/subscriber rows
// are excluded (see splitRates() above) — they're audience sizes, not prices.
function creatorRateBadge(c){
  const rates = splitRates(c).prices.filter(r => (r.price || '').trim() && !isPlaceholder(r.price));
  if(!rates.length) return '';
  if(rates.length === 1) return escapeHtml(rates[0].price.trim());
  const parsed = rates.map(r => {
    const n = parseFloat(String(r.price).replace(/[^0-9.]/g, ''));
    return { price: r.price.trim(), n: Number.isFinite(n) ? n : null };
  });
  const numeric = parsed.filter(p => p.n !== null);
  if(numeric.length){
    const lowest = numeric.reduce((a, b) => (b.n < a.n ? b : a));
    return `From ${escapeHtml(lowest.price)}`;
  }
  return escapeHtml(parsed[0].price);
}

function renderCreatorCards(creators){
  const grid = document.getElementById('creatorsGrid');
  grid.innerHTML = creators.map((c, idx) => {
    const profiles = creatorBadges(c);
    const posts = Array.isArray(c.posts) ? c.posts.filter(p => p.url) : [];
    const metaLine = creatorMetaLine(c);
    const rateBadge = creatorRateBadge(c);
    const deliverables = creatorDeliverables(c);
    return `
      <div class="creator-card" data-name="${escapeHtml((c.name || '').toLowerCase())}" data-type="${c.type === 'page' ? 'page' : 'creator'}">
        <div class="creator-card-head">
          <button type="button" class="creator-photo-link" data-creator-idx="${idx}" aria-label="View ${escapeHtml(c.name)} overview">
            <img class="creator-photo" src="${creatorPhotoOrFallback(c)}" alt="" onerror="this.style.visibility='hidden'">
          </button>
          <div>
            <div class="creator-card-name-row">
              <button type="button" class="creator-name creator-name-link" data-creator-idx="${idx}">${escapeHtml(c.name)}</button>
              ${rateBadge ? `<span class="creator-card-rate">${rateBadge}</span>` : ''}
            </div>
            ${metaLine ? `<div class="creator-card-meta">${metaLine}</div>` : ''}
          </div>
        </div>
        ${profiles.length ? `
          <div class="creator-profiles">
            ${profiles.map(p => {
              const label = `${platformBadge(p.platform, 16)}<span>${escapeHtml(p.platform || 'Profile')}${p.followers ? ` · ${escapeHtml(p.followers)}` : ''}</span>`;
              // No URL yet (only a follower count entered): a plain chip,
              // not a link — it becomes a link as soon as a URL is added.
              if(!p.url){
                return `<span class="creator-profile-link creator-profile-static">${label}</span>`;
              }
              // TikTok and YouTube are the only platforms with a real
              // preview to show (see openPlatformModal below) — their badge
              // is a button that opens it. Every other platform's badge is
              // a plain link straight out to the actual profile, same as
              // before the preview-modal feature existed: no real preview
              // exists for them, so the badge's whole job is "go to their
              // url," not "show our own overview popup instead."
              return (p.platform === 'TikTok' || p.platform === 'YouTube') ? `
                <button type="button" class="creator-profile-link" data-creator-idx="${idx}" data-profile-url="${escapeHtml(p.url)}">
                  ${label}
                </button>
              ` : `
                <a class="creator-profile-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
                  ${label}
                </a>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${deliverables.length ? `
          <div class="creator-deliverables">
            <div class="creator-posts-label">Deliverables</div>
            <div class="creator-deliverable-chips">
              ${deliverables.map(d => `<span class="creator-deliverable-chip"><strong>${d.count}</strong> ${escapeHtml(pluralizeDeliverable(d.type, d.count))}</span>`).join('')}
            </div>
          </div>
        ` : ''}
        ${posts.length ? `
          <div class="creator-posts">
            <div class="creator-posts-label">Posts (${posts.length})</div>
            <div class="creator-posts-grid">
              ${posts.map(p => {
                // Real per-post numbers — YouTube only (see
                // /api/youtube-video-stats in talent-backend/index.js for
                // why: it's the one platform that hands out view/like/
                // comment counts for any public video with no login).
                // p.stats is only ever present when an admin has clicked
                // "Fetch real stats" for this post — it's a snapshot from
                // that moment, not continuously live, same as the roster's
                // avgViews/avgLikes fields elsewhere in this app.
                const statsLine = p.stats ? `👁 ${p.stats.viewsLabel} · ❤ ${p.stats.likesLabel}` : '';
                const tooltipParts = [p.label, p.stats ? `${p.stats.viewsLabel} views, ${p.stats.likesLabel} likes, ${p.stats.commentsLabel} comments` : ''].filter(Boolean);
                // A button, not a link that jumps straight out to the
                // platform — clicking opens the Post Overview modal below
                // instead (openPostModal()), which shows whatever real
                // data brxdge has on this post and puts the actual outbound
                // link at the bottom as its own explicit action. Keyed by
                // creator index + this post's URL (unique within one
                // creator's posts) rather than a post array index, since
                // `posts` here is filtered (only url-having posts) and
                // wouldn't line up with currentCreators[idx].posts by index.
                return `
                <button type="button" class="post-thumb" data-creator-idx="${idx}" data-post-url="${escapeHtml(p.url)}" title="${escapeHtml(tooltipParts.join(' — ')) || escapeHtml(p.platform) || 'View post'}">
                  <div class="post-thumb-fallback">${platformBadge(p.platform, 30)}</div>
                  ${p.thumbnail ? `<img src="${escapeHtml(p.thumbnail)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
                  <span class="post-thumb-platform">${platformBadge(p.platform, 22)}</span>
                  ${(p.label || statsLine) ? `
                    <span class="post-thumb-caption">
                      ${p.label ? `<span class="post-thumb-label">${escapeHtml(p.label)}</span>` : ''}
                      ${statsLine ? `<span class="post-thumb-stats">${escapeHtml(statsLine)}</span>` : ''}
                    </span>
                  ` : ''}
                </button>
              `;
              }).join('')}
            </div>
          </div>
        ` : `<p class="creator-none">No posts linked yet.</p>`}
      </div>
    `;
  }).join('');
}

// Combines the search box with the Creators/Pages stat-tile filter (see
// renderStats above) into the one pass over the grid — a card has to match
// both to stay visible. Re-run on every keystroke in the search box AND
// every click on a stat tile, so either control alone keeps the other's
// current state intact (searching while filtered to Pages only searches
// within Pages, etc).
function applyFilters(){
  const query = document.getElementById('creatorSearch').value.trim().toLowerCase();
  const cards = Array.from(document.querySelectorAll('.creator-card'));
  let visibleCount = 0;
  cards.forEach(card => {
    const matchesSearch = !query || card.dataset.name.includes(query);
    const matchesType = currentCreatorTypeFilter === 'all' || card.dataset.type === currentCreatorTypeFilter;
    const match = matchesSearch && matchesType;
    card.style.display = match ? '' : 'none';
    if(match) visibleCount++;
  });

  const grid = document.getElementById('creatorsGrid');
  const searchEmpty = document.getElementById('searchEmpty');
  const searchEmptyText = document.getElementById('searchEmptyText');
  const typeNoun = currentCreatorTypeFilter === 'page' ? 'pages' : currentCreatorTypeFilter === 'creator' ? 'creators' : 'creators or pages';

  if(currentCreators.length && visibleCount === 0){
    grid.style.display = 'none';
    searchEmpty.style.display = 'block';
    searchEmptyText.textContent = query ? `No ${typeNoun} match "${query}".` : `No ${typeNoun} in this report yet.`;
  } else {
    grid.style.display = currentCreators.length ? 'grid' : 'none';
    searchEmpty.style.display = 'none';
  }

  const countLabel = document.getElementById('toolbarCount');
  if(currentCreators.length){
    const totalForFilter = currentCreatorTypeFilter === 'all' ? currentCreators.length : currentCreators.filter(c => (c.type === 'page' ? 'page' : 'creator') === currentCreatorTypeFilter).length;
    const singularNoun = currentCreatorTypeFilter === 'page' ? 'page' : 'creator';
    countLabel.textContent = query
      ? `${visibleCount} of ${totalForFilter} ${singularNoun}${totalForFilter === 1 ? '' : 's'}`
      : `${totalForFilter} ${singularNoun}${totalForFilter === 1 ? '' : 's'}`;
  } else {
    countLabel.textContent = '';
  }

  // Search placeholder reflects whatever type is currently filtered to —
  // "Search pages…" while the Pages tile is active, "Search creators…"
  // otherwise (covers both "All" and the Creators filter itself).
  const searchInputEl = document.getElementById('creatorSearch');
  searchInputEl.placeholder = currentCreatorTypeFilter === 'page' ? 'Search pages…' : 'Search creators…';

  // "Show all" only needs to appear once there's actually something to
  // clear — a type filter active, a search typed in, or both.
  const showAllBtn = document.getElementById('showAllBtn');
  if(showAllBtn) showAllBtn.style.display = (currentCreatorTypeFilter !== 'all' || query) ? 'inline-flex' : 'none';
}

/* ---------------- CREATOR OVERVIEW MODAL ---------------- */
// Bumped on every open/close so a slow roster fetch from a previous click
// can't clobber the modal after the visitor already moved on to another
// creator (or closed it) — see the guard at the bottom of openCreatorModal.
let creatorModalOpenToken = 0;

function setCreatorModalCover(url, name){
  const modal = document.querySelector('.creator-modal');
  const cover = document.getElementById('creatorModalCover');
  if(!url){
    modal.classList.remove('has-cover');
    cover.style.display = 'none';
    return;
  }
  document.getElementById('creatorModalCoverImg').src = url;
  const group = buildMarqueeGroup(name);
  document.getElementById('creatorModalMarqueeTrack').innerHTML = `
    <div class="creator-modal-marquee-group">${group}</div>
    <div class="creator-modal-marquee-group">${group}</div>
  `;
  cover.style.display = 'block';
  modal.classList.add('has-cover');
}

function openCreatorModal(c){
  const myToken = ++creatorModalOpenToken;

  // This popup is just a media-kit teaser (cover, snapshot, link to the full
  // kit) — rates and follower counts live on the card itself, so they're
  // intentionally not repeated here.
  const photo = document.getElementById('creatorModalPhoto');
  photo.style.visibility = '';
  photo.src = creatorPhotoOrFallback(c);
  document.getElementById('creatorModalName').textContent = c.name || '';
  document.getElementById('creatorModalMeta').innerHTML = renderModalMeta(c);
  document.getElementById('creatorModalRates').innerHTML = '';
  document.getElementById('creatorModalProfiles').innerHTML = '';

  // "View Full Media Kit" only appears once the roster lookup below confirms
  // this creator actually has a media kit — a manually-typed name with no
  // roster match has nothing to link to.
  const mkLink = document.getElementById('creatorModalMkLink');
  mkLink.href = mediaKitUrlFor(c.name);
  mkLink.style.display = 'none';

  // Reset the "roster-only" sections until (if) the lookup below resolves,
  // so reopening the popup for a creator with no cover doesn't briefly
  // flash the previous creator's cover/snapshot.
  setCreatorModalCover(null);
  document.getElementById('creatorModalSnapshot').innerHTML = '';
  document.getElementById('creatorModalSnapshot').style.display = 'none';

  document.getElementById('creatorModalOverlay').classList.add('show');
  document.body.style.overflow = 'hidden';

  // Progressive enhancement — cover photo + marquee + Creator Snapshot,
  // sourced from the public live roster (see loadPublicRosterOnce()).
  // Silently does nothing if this creator isn't found there (e.g. a
  // manually-typed name that doesn't match anyone on the roster).
  loadPublicRosterOnce().then(roster => {
    if(myToken !== creatorModalOpenToken) return; // popup moved on since this fetch started
    const t = findRosterMatch(roster, c.name);
    if(!t) return;

    mkLink.style.display = '';
    setCreatorModalCover(rosterCoverUrl(t), t.name);

    const snapshotHtml = renderModalSnapshot(t);
    const snapshotEl = document.getElementById('creatorModalSnapshot');
    if(snapshotHtml){
      snapshotEl.innerHTML = snapshotHtml;
      snapshotEl.style.display = 'flex';
    }
  });
}
function closeCreatorModal(){
  creatorModalOpenToken++; // invalidate any in-flight roster lookup for the creator that was open
  document.getElementById('creatorModalOverlay').classList.remove('show');
  document.body.style.overflow = '';
}
function wireCreatorModal(){
  // Delegated on the (always-present) grid container rather than bound
  // per-card, so it keeps working with no extra wiring after every
  // renderCreatorCards() re-render.
  document.getElementById('creatorsGrid').addEventListener('click', (e) => {
    // Both the name and the photo/placeholder open the same overview —
    // whichever one the click landed in, it's keyed by the same
    // data-creator-idx so there's just one lookup to keep in sync.
    const nameBtn = e.target.closest('.creator-name-link, .creator-photo-link');
    if(nameBtn){
      const c = currentCreators[Number(nameBtn.dataset.creatorIdx)];
      if(c) openCreatorModal(c);
      return;
    }
    const postBtn = e.target.closest('.post-thumb');
    if(postBtn){
      const c = currentCreators[Number(postBtn.dataset.creatorIdx)];
      const p = c && Array.isArray(c.posts) ? c.posts.find(x => x.url === postBtn.dataset.postUrl) : null;
      if(c && p) openPostModal(c, p);
      return;
    }
    const profileBtn = e.target.closest('.creator-profile-link');
    if(profileBtn && profileBtn.dataset.profileUrl){
      const c = currentCreators[Number(profileBtn.dataset.creatorIdx)];
      const p = c && Array.isArray(c.profiles) ? c.profiles.find(x => x.url === profileBtn.dataset.profileUrl) : null;
      if(c && p) openPlatformModal(c, p);
    }
  });
  document.getElementById('creatorModalClose').addEventListener('click', closeCreatorModal);
  document.getElementById('creatorModalOverlay').addEventListener('click', (e) => {
    if(e.target.id === 'creatorModalOverlay') closeCreatorModal();
  });
  document.getElementById('postModalClose').addEventListener('click', closePostModal);
  document.getElementById('postModalOverlay').addEventListener('click', (e) => {
    if(e.target.id === 'postModalOverlay') closePostModal();
  });
  document.getElementById('platformModalClose').addEventListener('click', closePlatformModal);
  document.getElementById('platformModalOverlay').addEventListener('click', (e) => {
    if(e.target.id === 'platformModalOverlay') closePlatformModal();
  });
  document.addEventListener('keydown', (e) => {
    if(e.key !== 'Escape') return;
    closeCreatorModal();
    closePostModal();
    closePlatformModal();
  });
}
wireCreatorModal();

/* ---------------- POST OVERVIEW MODAL ----------------
   Opens when a post thumbnail is clicked (see the .post-thumb button in
   renderCreatorCards() above) instead of navigating straight to the
   platform. Tries to show the REAL post via the platform's own official
   embed (see loadPlatformEmbed() below); falls back to brxdge's own plain
   card (thumbnail + label + whatever real stats are on file) when that
   isn't possible. Either way, nothing here is ever fabricated — no made-up
   caption, comment, or count — and the actual outbound link is always its
   own explicit button at the bottom, never just what the click itself does. */
function postStatItems(stats){
  if(!stats) return [];
  // No "Shares" here on purpose — no platform's public API exposes a
  // share count, YouTube included, so there's nothing real to show for it.
  return [
    { val: stats.viewsLabel, lbl: 'Views' },
    { val: stats.likesLabel, lbl: 'Likes' },
    { val: stats.commentsLabel, lbl: 'Comments' },
  ].filter(s => s.val != null);
}

// Same rule as extractYouTubeVideoId() in talent-backend/index.js — kept
// in sync there rather than shared, same reasoning as every other tiny
// helper duplicated between this file and the backend/admin.js.
function extractYouTubeVideoId(url){
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Instagram's documented integration: load embed.js once, then call
// window.instgrm.Embeds.process() every time new .instagram-media
// blockquotes are added to the page (it doesn't auto-watch the DOM).
let instagramEmbedScriptPromise = null;
function loadInstagramEmbedScript(){
  if(window.instgrm) return Promise.resolve();
  if(!instagramEmbedScriptPromise){
    instagramEmbedScriptPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://www.instagram.com/embed.js';
      s.async = true;
      // Resolve either way — a failed/blocked script load just means
      // Embeds.process() below silently does nothing, which openPostModal()
      // treats the same as "no live embed available" and falls back.
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.body.appendChild(s);
    });
  }
  return instagramEmbedScriptPromise;
}

// TikTok's embed.js scans the page for .tiktok-embed blockquotes on load
// and replaces each with the real player — it doesn't expose a public
// "reprocess" function the way Instagram's does, so the documented way to
// make it notice a blockquote added AFTER the first load is to append a
// fresh script tag (the browser serves the repeat request from cache).
function loadTikTokEmbedScript(){
  const s = document.createElement('script');
  s.src = 'https://www.tiktok.com/embed.js';
  s.async = true;
  document.body.appendChild(s);
}

// Tries to get the platform's own real embed for this post. Resolves to
// an HTML string to render, or null if there isn't one — a platform with
// no such widget (Facebook, Snapchat, etc.), a request that fails (the
// post is private/deleted, or the platform's embed service hiccups — see
// the comments on the two proxy routes in talent-backend/index.js), or a
// URL brxdge can't make sense of. Never throws.
async function loadPlatformEmbed(post){
  try {
    if(post.platform === 'YouTube'){
      const videoId = extractYouTubeVideoId(post.url);
      if(!videoId) return null;
      return `<iframe src="https://www.youtube-nocookie.com/embed/${videoId}" title="YouTube video" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    }
    if(post.platform === 'TikTok'){
      const res = await fetch(`${API}/api/tiktok-oembed?url=${encodeURIComponent(post.url)}`);
      if(!res.ok) return null;
      const data = await res.json();
      return data.html || null;
    }
    if(post.platform === 'Instagram'){
      const res = await fetch(`${API}/api/instagram-oembed?url=${encodeURIComponent(post.url)}`);
      if(!res.ok) return null;
      const data = await res.json();
      return data.html || null;
    }
  } catch(err){ /* fall through to null below */ }
  return null;
}

let postModalOpenToken = 0; // bumped on every open/close, same guard pattern as creatorModalOpenToken
function renderPostModalFallback(post){
  const img = document.getElementById('postModalMediaImg');
  const fallback = document.getElementById('postModalMediaFallback');
  if(post.thumbnail){
    img.src = post.thumbnail;
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else {
    img.style.display = 'none';
    img.removeAttribute('src');
    fallback.style.display = 'flex';
    fallback.innerHTML = platformBadge(post.platform, 44);
  }
  document.getElementById('postModalPlatformBadge').innerHTML = platformBadge(post.platform, 26);
  document.getElementById('postModalMedia').style.display = 'block';
  document.getElementById('postModalEmbedWrap').style.display = 'none';
}
function openPostModal(creator, post){
  const myToken = ++postModalOpenToken;
  document.getElementById('postModalCreatorName').textContent = creator.name || '';

  const labelEl = document.getElementById('postModalLabel');
  if(post.label && post.label.trim()){
    labelEl.textContent = post.label;
    labelEl.style.display = 'block';
  } else {
    labelEl.style.display = 'none';
  }

  const stats = postStatItems(post.stats);
  const statsEl = document.getElementById('postModalStats');
  if(stats.length){
    statsEl.innerHTML = stats.map(s => `
      <div class="post-modal-stat">
        <div class="pm-val">${escapeHtml(s.val)}</div>
        <div class="pm-lbl">${escapeHtml(s.lbl)}</div>
      </div>
    `).join('');
    statsEl.style.display = 'flex';
  } else {
    statsEl.style.display = 'none';
  }

  const linkEl = document.getElementById('postModalLink');
  linkEl.href = post.url;
  document.getElementById('postModalLinkText').textContent = `View Post on ${post.platform || 'Platform'}`;

  // Start on the plain card (instant) — the real embed, if one loads,
  // swaps in on top of it. A brief "Loading post…" note only shows for
  // platforms that need a network round trip (Instagram/TikTok); YouTube
  // resolves synchronously so it never flashes at all.
  renderPostModalFallback(post);
  const needsFetch = post.platform === 'Instagram' || post.platform === 'TikTok';
  document.getElementById('postModalLoading').style.display = needsFetch ? 'flex' : 'none';

  document.getElementById('postModalOverlay').classList.add('show');
  document.body.style.overflow = 'hidden';

  loadPlatformEmbed(post).then(async (html) => {
    if(myToken !== postModalOpenToken) return; // modal moved on since this fetch started
    document.getElementById('postModalLoading').style.display = 'none';
    if(!html) return; // stays on the fallback card already showing

    document.getElementById('postModalEmbedWrap').innerHTML = html;
    document.getElementById('postModalMedia').style.display = 'none';
    document.getElementById('postModalEmbedWrap').style.display = 'block';

    if(post.platform === 'Instagram'){
      await loadInstagramEmbedScript();
      if(myToken !== postModalOpenToken) return;
      if(window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
    } else if(post.platform === 'TikTok'){
      loadTikTokEmbedScript();
    }
  });
}
function closePostModal(){
  postModalOpenToken++; // invalidate any in-flight embed fetch for the post that was open
  document.getElementById('postModalOverlay').classList.remove('show');
  document.getElementById('postModalEmbedWrap').innerHTML = ''; // don't let a stale embed flash on the next open
  document.body.style.overflow = '';
}

/* ---------------- PLATFORM PREVIEW MODAL ----------------
   Opens when a creator's platform badge is clicked (the pill under their
   name on the card, e.g. "Instagram" or "TikTok" — see the
   .creator-profile-link button in renderCreatorCards() above) instead of
   navigating straight out to that platform.

   Only TikTok and YouTube get a REAL preview here, because those are the
   only two with something legitimate to show:
     - TikTok has an official "Creator Profile Embed" widget (same embed.js
       TikTok post embeds already use, just with data-embed-type="creator"
       — see developers.tiktok.com/docs/en/embed-creator-profiles).
     - YouTube has no official channel-embed widget, but brxdge already has
       real API access to channel data (see /api/youtube-latest in
       talent-backend/index.js, extended to also return avatar/name/
       subscriber count) — so this shows that real data instead of a
       fabricated-looking "preview" with nothing behind it.
   Every other platform — Instagram included — has no official way to
   preview a profile short of scraping (which this app deliberately
   doesn't do — see /api/instagram-oembed's comment in index.js for why
   even Instagram's own oEmbed API explicitly excludes profiles, posts/
   reels only). For those, this just opens the existing Creator Overview
   modal instead: brxdge's own real, stored info for that creator, rather
   than a preview that pretends to be something it isn't. */
let platformModalOpenToken = 0;
function closePlatformModal(){
  platformModalOpenToken++; // invalidate any in-flight fetch for the profile that was open
  document.getElementById('platformModalOverlay').classList.remove('show');
  document.getElementById('platformModalEmbedWrap').innerHTML = ''; // don't let a stale embed flash on the next open
  document.body.style.overflow = '';
}

// The plain fallback card — this creator's own photo plus the platform's
// badge — shown instantly on open and left showing if the real embed/data
// never arrives (blocked script, API hiccup, etc.), same pattern as
// renderPostModalFallback() above.
function renderPlatformModalFallback(creator, profile){
  const img = document.getElementById('platformModalMediaImg');
  const fallback = document.getElementById('platformModalMediaFallback');
  const photo = creatorPhotoOrFallback(creator);
  if(photo){
    img.src = photo;
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else {
    img.style.display = 'none';
    img.removeAttribute('src');
    fallback.style.display = 'flex';
    fallback.innerHTML = platformBadge(profile.platform, 44);
  }
  document.getElementById('platformModalPlatformBadge').innerHTML = platformBadge(profile.platform, 26);
  document.getElementById('platformModalMedia').style.display = 'block';
  document.getElementById('platformModalEmbedWrap').style.display = 'none';
}

function tiktokUsernameFromUrl(url){
  const m = String(url || '').match(/tiktok\.com\/@([^/?#]+)/i);
  return m ? m[1] : null;
}

// Reuses the Creator Overview modal's own "snapshot chip" and "rates
// panel" markup/classes (see renderModalSnapshot()
// above) for a channel avatar + subscriber count + recent-videos list, so
// this doesn't need a near-duplicate set of CSS just for this one case.
function renderYouTubeChannelPreview(channel, posts){
  const chips = [];
  if(channel.subscriberCountLabel) chips.push(`${escapeHtml(channel.subscriberCountLabel)} subscribers`);
  return `
    <div class="creator-modal-body">
      <div class="creator-modal-head">
        ${channel.thumbnail ? `<img class="creator-modal-photo" src="${escapeHtml(channel.thumbnail)}" alt="">` : ''}
        <div>
          <div class="creator-modal-eyebrow">Channel Overview</div>
          <h3 class="creator-modal-name">${escapeHtml(channel.title || '')}</h3>
        </div>
      </div>
      ${chips.length ? `<div class="creator-modal-meta-chips">${chips.map(ch => `<span class="creator-modal-snap-chip">${ch}</span>`).join('')}</div>` : ''}
      ${posts.length ? `
        <div class="creator-modal-rates-panel">
          <div class="creator-modal-snap-label">Recent Videos</div>
          ${posts.map(p => `
            <a class="creator-modal-rate-row" href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none; color:inherit;">
              <span class="creator-modal-rate-deliverable">${escapeHtml(p.title)}</span>
            </a>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

// Only ever called for TikTok/YouTube now — every other platform's badge
// in renderCreatorCards() below is a plain <a href target="_blank"> straight
// out to the profile, not a button wired to this (client's call: no real
// preview exists for those platforms anyway, so clicking the badge should
// just go to the actual profile, same as clicking any other link).
function openPlatformModal(creator, profile){
  const myToken = ++platformModalOpenToken;
  document.getElementById('platformModalCreatorName').textContent = creator.name || '';
  document.getElementById('platformModalLink').href = profile.url;
  document.getElementById('platformModalLinkText').textContent = `View Profile on ${profile.platform}`;

  renderPlatformModalFallback(creator, profile);
  document.getElementById('platformModalLoading').style.display = 'flex';

  document.getElementById('platformModalOverlay').classList.add('show');
  document.body.style.overflow = 'hidden';

  if(profile.platform === 'TikTok'){
    const username = tiktokUsernameFromUrl(profile.url);
    document.getElementById('platformModalLoading').style.display = 'none';
    if(!username) return; // stays on the fallback card — not a parseable TikTok profile URL
    const wrap = document.getElementById('platformModalEmbedWrap');
    wrap.innerHTML = `
      <blockquote class="tiktok-embed" cite="${escapeHtml(profile.url)}" data-unique-id="${escapeHtml(username)}" data-embed-type="creator" style="max-width:720px; min-width:288px;">
        <section><a target="_blank" rel="noopener noreferrer" href="${escapeHtml(profile.url)}?refer=creator_embed">@${escapeHtml(username)}</a></section>
      </blockquote>
    `;
    document.getElementById('platformModalMedia').style.display = 'none';
    wrap.style.display = 'block';
    loadTikTokEmbedScript();
    return;
  }

  // YouTube — real channel data, fetched fresh every open (not cached on
  // the creator object) since a subscriber count is exactly the kind of
  // thing that's stale the moment it's stored.
  fetch(`${API}/api/youtube-latest?channelUrl=${encodeURIComponent(profile.url)}&count=4`)
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if(myToken !== platformModalOpenToken) return; // modal moved on since this fetch started
      document.getElementById('platformModalLoading').style.display = 'none';
      if(!data || !data.channel) return; // stays on the fallback card already showing
      const wrap = document.getElementById('platformModalEmbedWrap');
      wrap.innerHTML = renderYouTubeChannelPreview(data.channel, data.posts || []);
      document.getElementById('platformModalMedia').style.display = 'none';
      wrap.style.display = 'block';
    })
    .catch(() => {
      if(myToken === platformModalOpenToken) document.getElementById('platformModalLoading').style.display = 'none';
    });
}

function renderReport(report){
  currentReport = report;
  document.title = `${report.brandName || 'Campaign'} Portal | BRXDGE`;

  // Kick off the public roster fetch now rather than waiting for the
  // first creator-name click — by the time anyone actually opens the
  // overview popup, it's almost always already in hand (loadPublicRosterOnce()
  // caches the one in-flight/resolved promise).
  loadPublicRosterOnce();

  // Sticky top bar — brand identity, visible the whole time you scroll.
  document.getElementById('topbarBrandName').textContent = report.brandName || '';
  if(report.brandLogo){
    const topbarLogo = document.getElementById('topbarLogo');
    topbarLogo.src = report.brandLogo;
    topbarLogo.alt = report.brandName || '';
    topbarLogo.style.display = 'block';
  }

  document.getElementById('reportBrandHeading').textContent = report.brandName || 'Campaign Portal';
  document.getElementById('reportTitle').textContent = report.title || '';

  const logoEl = document.getElementById('brandLogo');
  const logoWrap = document.getElementById('brandLogoWrap');
  if(report.brandLogo){
    logoEl.src = report.brandLogo;
    logoEl.alt = report.brandName || '';
    logoWrap.style.display = 'flex';
  }

  const notesEl = document.getElementById('reportNotes');
  if(report.notes && report.notes.trim()){
    notesEl.textContent = report.notes;
    notesEl.style.display = 'block';
  }

  currentCreators = Array.isArray(report.creators) ? report.creators : [];
  currentCreatorTypeFilter = 'all';
  renderStats(report, currentCreators);
  renderLivePanel(report.liveMetrics);

  // Delegated on the stat strip itself (not the individual tiles) so it
  // keeps working across every renderStats() re-render below — clicking an
  // active tile again clears the filter back to "All".
  document.getElementById('reportStats').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-type]');
    if(!btn) return;
    currentCreatorTypeFilter = currentCreatorTypeFilter === btn.dataset.filterType ? 'all' : btn.dataset.filterType;
    renderStats(report, currentCreators);
    applyFilters();
  });

  const grid = document.getElementById('creatorsGrid');
  const empty = document.getElementById('creatorsEmpty');
  const toolbar = document.querySelector('.report-toolbar');

  if(!currentCreators.length){
    grid.style.display = 'none';
    empty.style.display = 'block';
    toolbar.style.display = 'none';
    return;
  }

  renderCreatorCards(currentCreators);
  grid.style.display = 'grid';
  applyFilters();

  const searchInput = document.getElementById('creatorSearch');
  searchInput.addEventListener('input', () => applyFilters());

  const showAllBtn = document.getElementById('showAllBtn');
  showAllBtn?.addEventListener('click', () => {
    currentCreatorTypeFilter = 'all';
    searchInput.value = '';
    renderStats(report, currentCreators);
    applyFilters();
  });
}

/* ---------------- HELP WIDGET (floating FAQ + Message Us) ----------------
   Scoped to what a brand actually needs while looking at THIS portal —
   not the main site's booking-focused FAQ (pricing, contracts, etc.),
   which doesn't apply here since there's nothing to book from this page. */
const HELP_FAQS = [
  {
    q: 'What is this page?',
    a: 'This is your private BRXDGE Campaign Portal — a live view of every creator working on this campaign, their profiles, and the content they’ve posted. Bookmark this link to come back to it any time.',
  },
  {
    q: 'Is this link private? Can I share it with my team?',
    a: 'Yes to both. This page isn’t listed anywhere public or indexed by search engines — only people you share this exact link with can view it, so feel free to forward it internally.',
  },
  {
    q: 'Will this page update automatically as the campaign progresses?',
    a: 'Yes. Whenever your BRXDGE manager adds a new creator or post to this campaign, it appears here the next time you load the page — no need to ask for a refreshed link.',
  },
  {
    q: 'How do I see more about a specific creator?',
    a: 'Click their name on any card to open a quick overview — their photo, niche, audience, and a link through to their full media kit.',
  },
  {
    q: 'What happens when I click a post thumbnail?',
    a: 'It opens that exact post on the platform it was published to (Instagram, TikTok, YouTube, etc.) in a new tab.',
  },
  {
    q: 'Can I get this report as a downloadable file?',
    a: 'Not as a one-click export today — everything here is yours to screenshot or share as-is. If you need a formal export, send us a message below and we’ll put one together.',
  },
  {
    q: 'A link or thumbnail isn’t loading — what do I do?',
    a: 'Occasionally a platform takes a post down or changes its thumbnail. Send us a message below and we’ll get it fixed.',
  },
  {
    q: 'Can I request more creators or start a new campaign?',
    a: 'Absolutely — message us below with what you’re looking for and your BRXDGE contact will follow up.',
  },
];

function renderHelpFaq(){
  const list = document.getElementById('helpFaqList');
  list.innerHTML = HELP_FAQS.map((item, i) => `
    <div class="help-faq-item">
      <button type="button" class="help-faq-question" id="helpFaqQ${i}" aria-expanded="false" aria-controls="helpFaqA${i}">
        <span>${escapeHtml(item.q)}</span>
        <svg class="help-faq-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <div class="help-faq-answer" id="helpFaqA${i}"><p>${escapeHtml(item.a)}</p></div>
    </div>
  `).join('');
  list.querySelectorAll('.help-faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.setAttribute('aria-expanded', btn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
    });
  });
}

function switchHelpTab(tab){
  const isFaq = tab === 'faq';
  document.getElementById('helpTabFaq').classList.toggle('active', isFaq);
  document.getElementById('helpTabFaq').setAttribute('aria-selected', String(isFaq));
  document.getElementById('helpTabMessage').classList.toggle('active', !isFaq);
  document.getElementById('helpTabMessage').setAttribute('aria-selected', String(!isFaq));
  document.getElementById('helpPaneFaq').style.display = isFaq ? 'block' : 'none';
  document.getElementById('helpPaneMessage').style.display = isFaq ? 'none' : 'block';
}

function openHelpWidget(){
  document.getElementById('helpWidget').classList.add('open');
  document.getElementById('helpFab').setAttribute('aria-expanded', 'true');
}
function closeHelpWidget(){
  document.getElementById('helpWidget').classList.remove('open');
  document.getElementById('helpFab').setAttribute('aria-expanded', 'false');
}

async function submitHelpMessage(e){
  e.preventDefault();
  const btn = document.getElementById('helpSubmitBtn');
  const note = document.getElementById('helpFormNote');
  const name = document.getElementById('helpName').value.trim();
  const email = document.getElementById('helpEmail').value.trim();
  const message = document.getElementById('helpMessageInput').value.trim();

  const report = currentReport || {};
  const talentTag = `Campaign Portal — ${report.brandName || 'Unknown Brand'}${report.title ? ` (${report.title})` : ''}`;

  btn.disabled = true;
  note.textContent = 'Sending…';
  note.classList.remove('is-error');
  try {
    const res = await fetch(`${API}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, message, talent: talentTag }),
    });
    if(!res.ok) throw new Error('Failed to send');

    document.getElementById('helpMessageForm').style.display = 'none';
    document.getElementById('helpMessageSuccess').style.display = 'block';
  } catch(err){
    note.textContent = 'Something went wrong — please try again.';
    note.classList.add('is-error');
  } finally {
    btn.disabled = false;
  }
}

function resetHelpMessageForm(){
  document.getElementById('helpMessageForm').reset();
  document.getElementById('helpMessageForm').style.display = 'flex';
  document.getElementById('helpMessageSuccess').style.display = 'none';
  const note = document.getElementById('helpFormNote');
  note.textContent = 'Real humans read every message. Expect a reply within 1 business day.';
  note.classList.remove('is-error');
}

function wireHelpWidget(){
  renderHelpFaq();

  document.getElementById('helpFab').addEventListener('click', () => {
    const widget = document.getElementById('helpWidget');
    if(widget.classList.contains('open')) closeHelpWidget(); else openHelpWidget();
  });
  document.getElementById('helpTabFaq').addEventListener('click', () => switchHelpTab('faq'));
  document.getElementById('helpTabMessage').addEventListener('click', () => switchHelpTab('message'));
  document.getElementById('helpMessageForm').addEventListener('submit', submitHelpMessage);
  document.getElementById('helpSendAnother').addEventListener('click', resetHelpMessageForm);

  document.addEventListener('click', (e) => {
    if(!document.getElementById('helpWidget').classList.contains('open')) return;
    if(e.target.closest('#helpWidget')) return;
    closeHelpWidget();
  });
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Escape') closeHelpWidget();
  });
}
wireHelpWidget();

/* ---------------- ACCESS: identify the report from the URL, then gate it
   behind a passcode ----------------
   Two link shapes now resolve to a report: the pretty brxdge.ca/<slug>-
   report/ URL (the last path segment, stripped of its "-report" suffix —
   the server only ever serves this file at that path for a slug that's
   actually assigned, see the /:slugParam route in talent-backend/index.js)
   and the older report.html?t=<shareToken> form, kept working for any
   link shared before this revision. Either way, report.js never gets the
   real data in one call anymore — it fetches non-secret meta (brand name/
   logo, to render the gate) by whichever identifier it found, then POSTs
   the passcode to /api/campaign-reports/unlock, which is the only place
   creators/posts data actually comes back from. */
let pendingIdentifier = null; // { slug: '...' } or { token: '...' }

function identifierFromUrl(){
  const token = new URLSearchParams(location.search).get('t');
  if(token) return { token };
  const lastSegment = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
  if(lastSegment.endsWith('-report')){
    const slug = lastSegment.slice(0, -'-report'.length);
    if(slug) return { slug };
  }
  return null;
}

function rememberKey(identifier){
  return `brxdge-report-passcode:${identifier.slug ? 'slug:' + identifier.slug : 'token:' + identifier.token}`;
}

async function unlockReport(identifier, passcode){
  const res = await fetch(`${API}/api/campaign-reports/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...identifier, passcode }),
  });
  if(!res.ok) return null;
  return res.json();
}

function wireGate(){
  document.getElementById('gateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('gateSubmitBtn');
    const input = document.getElementById('gatePasscodeInput');
    const errorNote = document.getElementById('gateError');
    const passcode = input.value.trim();
    if(!passcode || !pendingIdentifier) return;
    errorNote.style.display = 'none';
    submitBtn.disabled = true;
    try {
      const report = await unlockReport(pendingIdentifier, passcode);
      if(!report){
        errorNote.textContent = "That passcode didn't match. Try again.";
        errorNote.style.display = 'block';
        input.select();
        return;
      }
      try { sessionStorage.setItem(rememberKey(pendingIdentifier), passcode); } catch(err) { /* private browsing etc. — fine without it */ }
      renderReport(report);
      showState('report');
      scheduleLiveRefresh(pendingIdentifier, passcode);
    } catch(err){
      errorNote.textContent = "Couldn't reach the server. Please try again.";
      errorNote.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
    }
  });
}
wireGate();

async function init(){
  pendingIdentifier = identifierFromUrl();
  if(!pendingIdentifier){
    showState('error');
    return;
  }

  // Already unlocked this report earlier in the same browser tab session
  // (sessionStorage — cleared when the tab closes, unlike localStorage) —
  // skip straight past the gate instead of asking again on every reload.
  let remembered = null;
  try { remembered = sessionStorage.getItem(rememberKey(pendingIdentifier)); } catch(err) { /* ignore */ }
  if(remembered){
    const report = await unlockReport(pendingIdentifier, remembered).catch(() => null);
    if(report){
      renderReport(report);
      showState('report');
      scheduleLiveRefresh(pendingIdentifier, remembered);
      return;
    }
    // Stale/rotated passcode — fall through to the normal gate below.
  }

  try {
    const metaUrl = pendingIdentifier.token
      ? `${API}/api/campaign-reports/meta/by-token/${encodeURIComponent(pendingIdentifier.token)}`
      : `${API}/api/campaign-reports/meta/by-slug/${encodeURIComponent(pendingIdentifier.slug)}`;
    const res = await fetch(metaUrl);
    if(!res.ok) throw new Error('Not found');
    const meta = await res.json();

    document.getElementById('gateBrandHeading').textContent = meta.brandName ? `${meta.brandName} Report` : 'This report is private';
    if(meta.brandLogo){
      const gateLogo = document.getElementById('gateLogo');
      gateLogo.src = meta.brandLogo;
      gateLogo.alt = meta.brandName || '';
      document.getElementById('gateLogoWrap').style.display = 'flex';
    }
    document.title = `${meta.brandName || 'Campaign'} Portal | BRXDGE`;
    showState('gate');
    document.getElementById('gatePasscodeInput').focus();
  } catch(err){
    showState('error');
  }
}

init();
