// portal.js — sign-up / sign-in for the two OUTSIDE audiences:
//   • talent: open sign-up at /signup, then sign in at /signin/talent.
//     New accounts start 'pending' until staff approve them in the Campaign Workspace.
//   • brand:  sign in only, at /signin/brand. Staff create brand logins in
//     the Campaign Workspace (/staff → Brands) and choose which campaigns
//     each can see. The brand follows them, approves each one or asks for
//     changes, and opens the brand report linked to it.
// Staff keep the existing managers table + POST /api/login (see index.js);
// /signin/staff is a front door to that same endpoint, and lands on the
// admin site (admin.html), whose Campaign Workspace button opens staff.html,
// which reads GET /api/staff/workspace.
//
// Sessions here are bearer tokens like the admin ones, but persisted in
// portal_sessions (hashed) so a redeploy doesn't sign everyone out.

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days, sliding
const RESET_TTL_MS = 60 * 60 * 1000;               // reset links last 1 hour
const MIN_PASSWORD = 8;
const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Twitch', 'Facebook', 'X / Twitter', 'Snapchat', 'Other'];
const TALENT_STATUSES = ['pending', 'approved', 'declined'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Compared against when an email isn't found, so a wrong email and a wrong
// password take the same time (no "does this account exist" timing leak).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const nowIso = () => new Date().toISOString();
const clean = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const normEmail = (v) => clean(v, 254).toLowerCase();

// --- tiny in-memory rate limiter (per IP + bucket) ---
// Enough to blunt password guessing and sign-up spam on a single instance.
const hits = new Map();
function limited(req, bucket, max, windowMs) {
  const key = `${bucket}:${req.ip}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of hits) if (!list.some((t) => now - t < 60 * 60 * 1000)) hits.delete(k);
}, 10 * 60 * 1000).unref();

module.exports = function registerPortal(app, { db, requireAuth, sendEmail, getFullRoster, parseFollowers }) {
  const q = {
    talentByEmail: db.prepare(`SELECT * FROM talent_accounts WHERE email = ?`),
    talentById: db.prepare(`SELECT * FROM talent_accounts WHERE id = ?`),
    brandByEmail: db.prepare(`SELECT * FROM brand_accounts WHERE email = ?`),
    brandById: db.prepare(`SELECT * FROM brand_accounts WHERE id = ?`),
    insertSession: db.prepare(`INSERT INTO portal_sessions (tokenHash, kind, accountId, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?)`),
    getSession: db.prepare(`SELECT * FROM portal_sessions WHERE tokenHash = ?`),
    touchSession: db.prepare(`UPDATE portal_sessions SET expiresAt = ? WHERE tokenHash = ?`),
    deleteSession: db.prepare(`DELETE FROM portal_sessions WHERE tokenHash = ?`),
    deleteAccountSessions: db.prepare(`DELETE FROM portal_sessions WHERE kind = ? AND accountId = ?`),
    purgeSessions: db.prepare(`DELETE FROM portal_sessions WHERE expiresAt < ?`),
  };
  setInterval(() => {
    try {
      q.purgeSessions.run(Date.now());
      db.prepare(`DELETE FROM password_resets WHERE expiresAt < ?`).run(Date.now());
    } catch (e) { /* best effort */ }
  }, 60 * 60 * 1000).unref();

  const table = (kind) => (kind === 'brand' ? 'brand_accounts' : 'talent_accounts');
  const byEmail = (kind, email) => (kind === 'brand' ? q.brandByEmail : q.talentByEmail).get(email);
  const byId = (kind, id) => (kind === 'brand' ? q.brandById : q.talentById).get(id);

  function startSession(kind, accountId) {
    const token = crypto.randomBytes(32).toString('hex');
    q.insertSession.run(sha256(token), kind, accountId, Date.now() + SESSION_TTL_MS, nowIso());
    db.prepare(`UPDATE ${table(kind)} SET lastLoginAt = ? WHERE id = ?`).run(nowIso(), accountId);
    return token;
  }

  // requirePortal('talent') / requirePortal('brand') — like requireAuth,
  // but for portal tokens, and only for the matching kind of account.
  function requirePortal(kind) {
    return (req, res, next) => {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : '';
      const s = token ? q.getSession.get(sha256(token)) : null;
      if (!s || s.kind !== kind || s.expiresAt < Date.now()) {
        if (s && s.expiresAt < Date.now()) q.deleteSession.run(s.tokenHash);
        return res.status(401).json({ error: 'Not signed in' });
      }
      const account = byId(kind, s.accountId);
      if (!account || (kind === 'brand' && !account.active)) {
        q.deleteSession.run(s.tokenHash);
        return res.status(401).json({ error: 'Not signed in' });
      }
      q.touchSession.run(Date.now() + SESSION_TTL_MS, s.tokenHash);
      req.account = account;
      req.portalTokenHash = s.tokenHash;
      next();
    };
  }

  function checkPassword(pw) {
    if (typeof pw !== 'string' || pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
    if (pw.length > 200) return 'That password is too long.';
    return null;
  }

  function notifyStaff(subject, text) {
    if (!sendEmail) return;
    sendEmail({ subject, text }).catch((e) => console.error('portal staff email failed:', e.message));
  }

  // ---------- public shapes (never include passwordHash) ----------
  const jsonList = (raw) => { try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const LIVE_CAMPAIGN = ['active', 'review', 'wrapping'];
  // a campaign's brand logo: its linked report's, or this brand's latest report's
  function campaignLogo(c) {
    const rep = c.reportId ? db.prepare(`SELECT brandLogo FROM campaign_reports WHERE id = ?`).get(c.reportId) : null;
    if (rep && rep.brandLogo) return rep.brandLogo;
    const prev = db.prepare(`SELECT brandLogo FROM campaign_reports WHERE lower(brandName) = lower(?) AND brandLogo IS NOT NULL AND brandLogo != '' ORDER BY updatedAt DESC LIMIT 1`).get(c.brandName);
    return prev ? prev.brandLogo : '';
  }
  // The refs a talent login is known by on a campaign: their login
  // ('a:<id>') and, once linked, their roster profile ('r:<talents.id>').
  const talentRefs = (a) => new Set(['a:' + a.id, ...(a.talent_id ? ['r:' + a.talent_id] : [])]);

  // Workspace campaigns for a talent login: the ones staff put them on
  // (mine), and the live ones open to every creator that they could join
  // (open, approved accounts only). Only what a creator needs: the brief,
  // checklist, deadline and their own counts, never other creators' names.
  function talentWork(a) {
    const refs = talentRefs(a);
    const mine = [], open = [];
    db.prepare(`SELECT * FROM workspace_campaigns ORDER BY id DESC`).all().forEach((c) => {
      const creators = jsonList(c.creators);
      const me = creators.find((x) => refs.has(String(x.ref)));
      if (!me && !(c.openToAll && LIVE_CAMPAIGN.includes(c.status) && a.status === 'approved')) return;
      const item = {
        id: c.id, name: c.name, brandName: c.brandName, brandLogo: campaignLogo(c), deadline: c.deadline, status: c.status,
        platforms: jsonList(c.platforms), brief: c.brief, requirements: jsonList(c.requirements),
        deliverables: c.deliverables, creatorCount: creators.length, openToAll: !!c.openToAll,
      };
      if (me) {
        mine.push({
          ...item, submitted: me.submitted || 0, approved: me.approved || 0,
          joinedAt: me.joinedAt || null, addedAt: me.addedAt || null, progressAt: me.progressAt || null,
        });
      }
      else open.push(item);
    });
    return { mine, open };
  }

  function talentPublic(a) {
    let profile = null;
    if (a.talent_id) {
      const t = db.prepare(`SELECT id, name, niche, photo FROM talents WHERE id = ?`).get(a.talent_id);
      if (t) profile = { name: t.name, niche: t.niche, photo: t.photo, slug: slugify(t.name) };
    }
    // Brand Reports this talent appears in, matched by email (the same
    // email-matching rule the reports' Live Performance panel uses). Only
    // titles and brand names: the report data itself stays brand-only.
    const campaigns = db.prepare(`SELECT title, brandName, creators, updatedAt FROM campaign_reports ORDER BY sortOrder ASC`).all()
      .filter((r) => {
        try { return JSON.parse(r.creators || '[]').some((c) => (c.email || '').trim().toLowerCase() === a.email.toLowerCase()); }
        catch (e) { return false; }
      })
      .map((r) => ({ title: r.title, brandName: r.brandName, updatedAt: r.updatedAt }));
    return {
      kind: 'talent', id: a.id, email: a.email, name: a.name, platform: a.platform, handle: a.handle,
      niche: a.niche, status: a.status, createdAt: a.createdAt, reviewedAt: a.reviewedAt || null,
      passwordChangedAt: a.passwordChangedAt || null, profile, campaigns, work: talentWork(a),
    };
  }
  const campaignIdsOf = (a) => jsonList(a.campaignIds).map(Number).filter(Number.isInteger);
  const REVIEW_STATES = ['approved', 'changes'];

  // The campaigns staff shared with this brand login: what the brand sees on
  // its account page. Never the owner, the team's notes or creator contact
  // details: just the plan, the creators' names and their progress.
  function brandCampaigns(a) {
    const ids = campaignIdsOf(a);
    if (!ids.length) return [];
    const rows = db.prepare(`SELECT * FROM workspace_campaigns WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids);
    const rosterName = db.prepare(`SELECT name FROM talents WHERE id = ?`);
    const accountName = db.prepare(`SELECT name FROM talent_accounts WHERE id = ?`);
    const reportById = db.prepare(`SELECT id, slug, passcode, title, brandName, brandLogo FROM campaign_reports WHERE id = ?`);
    return rows.map((c) => {
      const creators = jsonList(c.creators).map((x) => {
        const ref = String(x.ref || '');
        const row = ref.startsWith('r:') ? rosterName.get(ref.slice(2)) : ref.startsWith('a:') ? accountName.get(Number(ref.slice(2))) : null;
        return { name: (row && row.name) || x.name || 'Creator', submitted: x.submitted || 0, approved: x.approved || 0 };
      });
      const rep = c.reportId ? reportById.get(c.reportId) : null;
      const logo = campaignLogo(c);
      const reviews = jsonList(c.brandReviews).filter((r) => REVIEW_STATES.includes(r.state))
        .map((r) => ({ state: r.state, note: r.note || '', by: r.by || '', mine: r.brandId === a.id, at: r.at }));
      return {
        id: c.id, name: c.name, brandName: c.brandName, brandLogo: logo, approver: c.approver, deadline: c.deadline,
        deliverables: c.deliverables, platforms: jsonList(c.platforms), brief: c.brief, requirements: jsonList(c.requirements),
        status: c.status, creators, reviews: reviews.slice(-10),
        report: rep && rep.slug ? { id: rep.id, slug: rep.slug, passcode: rep.passcode, title: rep.title || rep.brandName } : null,
        createdAt: c.createdAt, updatedAt: c.updatedAt,
      };
    });
  }
  function brandReports(a) {
    const ids = jsonList(a.reportIds);
    if (!ids.length) return [];
    const rows = db.prepare(`SELECT id, slug, passcode, title, brandName, brandLogo, creators, updatedAt FROM campaign_reports`).all();
    return rows.filter((r) => ids.includes(r.id)).map((r) => {
      let creators = [];
      try { creators = JSON.parse(r.creators || '[]'); } catch (e) { /* empty */ }
      return {
        id: r.id, slug: r.slug, passcode: r.passcode, title: r.title, brandName: r.brandName, brandLogo: r.brandLogo,
        creatorCount: creators.length,
        postCount: creators.reduce((n, c) => n + ((c.posts || []).filter((p) => p.url).length), 0),
        updatedAt: r.updatedAt,
      };
    });
  }
  function brandPublic(a) {
    const campaigns = brandCampaigns(a);
    // a report linked to one of their campaigns opens from the campaign
    const viaCampaign = new Set(campaigns.map((c) => c.report && c.report.id).filter(Boolean));
    return {
      kind: 'brand', id: a.id, email: a.email, contactName: a.contactName, brandName: a.brandName,
      campaigns, reports: brandReports(a).filter((r) => !viaCampaign.has(r.id)),
    };
  }
  function slugify(str) {
    return (str || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // ======================= TALENT =======================
  app.post('/api/talent/signup', (req, res) => {
    if (limited(req, 'signup', 8, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many sign-ups from this connection. Try again in an hour.' });
    const b = req.body || {};
    const name = clean(b.name, 120);
    const email = normEmail(b.email);
    const platform = PLATFORMS.includes(b.platform) ? b.platform : '';
    const handle = clean(b.handle, 200);
    const niche = clean(b.niche, 80);
    if (!name) return res.status(400).json({ error: 'Add your name.', field: 'name' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email doesn\'t look right.', field: 'email' });
    const pwErr = checkPassword(b.password);
    if (pwErr) return res.status(400).json({ error: pwErr, field: 'password' });
    if (!handle) return res.status(400).json({ error: 'Add your handle or a link to your profile.', field: 'handle' });
    if (!b.agree) return res.status(400).json({ error: 'Please accept the Terms and Privacy Policy.', field: 'agree' });
    if (q.talentByEmail.get(email)) return res.status(409).json({ error: 'There\'s already an account with this email. Sign in instead.', field: 'email' });

    const info = db.prepare(`
      INSERT INTO talent_accounts (email, passwordHash, name, platform, handle, niche, status, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(email, bcrypt.hashSync(b.password, 12), name, platform, handle, niche, nowIso());
    const id = Number(info.lastInsertRowid);
    notifyStaff(`New talent sign-up: ${name}`, `${name} just created a BRXDGE talent account and is waiting for review.\n\nEmail: ${email}\nPlatform: ${platform || '—'}\nHandle / link: ${handle}\nNiche: ${niche || '—'}\n\nApprove or decline it in the Campaign Workspace under Creators and pages: ${req.protocol}://${req.get('host')}/staff`);
    res.json({ ok: true, token: startSession('talent', id), account: talentPublic(q.talentById.get(id)) });
  });

  // ======================= SIGN IN (talent + brand) =======================
  app.post('/api/portal/login', (req, res) => {
    if (limited(req, 'login', 12, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many attempts. Wait a few minutes and try again.' });
    const kind = req.body && req.body.kind === 'brand' ? 'brand' : 'talent';
    const email = normEmail(req.body && req.body.email);
    const password = (req.body && typeof req.body.password === 'string') ? req.body.password : '';
    if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' });
    const account = byEmail(kind, email);
    const ok = bcrypt.compareSync(password, account ? account.passwordHash : DUMMY_HASH);
    if (!account || !ok) return res.status(401).json({ error: 'That email and password don\'t match.' });
    if (kind === 'brand' && !account.active) return res.status(403).json({ error: 'This brand login has been turned off. Contact your BRXDGE manager.' });
    const token = startSession(kind, account.id);
    res.json({ ok: true, token, account: kind === 'brand' ? brandPublic(byId(kind, account.id)) : talentPublic(byId(kind, account.id)) });
  });

  app.post('/api/portal/logout', (req, res) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (token) q.deleteSession.run(sha256(token));
    res.json({ ok: true });
  });

  // ======================= FORGOT / RESET PASSWORD =======================
  // Always answers the same way whether or not the email exists.
  app.post('/api/portal/forgot', async (req, res) => {
    if (limited(req, 'forgot', 5, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Try again in a few minutes.' });
    const kind = req.body && req.body.kind === 'brand' ? 'brand' : 'talent';
    const email = normEmail(req.body && req.body.email);
    const generic = { ok: true, message: 'If that email has an account, a reset link is on its way. It works for one hour.' };
    const account = email ? byEmail(kind, email) : null;
    if (!account || (kind === 'brand' && !account.active)) return res.json(generic);
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare(`DELETE FROM password_resets WHERE kind = ? AND accountId = ?`).run(kind, account.id);
    db.prepare(`INSERT INTO password_resets (tokenHash, kind, accountId, expiresAt) VALUES (?, ?, ?, ?)`).run(sha256(token), kind, account.id, Date.now() + RESET_TTL_MS);
    const link = `${req.protocol}://${req.get('host')}/reset-password?kind=${kind}&token=${token}`;
    if (sendEmail) {
      try {
        await sendEmail({
          to: account.email,
          subject: 'Reset your BRXDGE password',
          text: `Hi ${kind === 'brand' ? (account.contactName || account.brandName) : account.name},\n\nUse this link to choose a new password for your BRXDGE ${kind} account. It works for one hour:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
        });
      } catch (e) {
        console.error('password reset email failed:', e.message);
      }
    } else {
      console.warn(`Password reset requested for ${kind} ${account.email}, but email isn't configured. Link: ${link}`);
    }
    res.json(generic);
  });

  app.post('/api/portal/reset', (req, res) => {
    if (limited(req, 'reset', 10, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
    const token = clean(req.body && req.body.token, 200);
    const row = token ? db.prepare(`SELECT * FROM password_resets WHERE tokenHash = ?`).get(sha256(token)) : null;
    if (!row || row.expiresAt < Date.now()) return res.status(400).json({ error: 'This reset link has expired. Ask for a new one.' });
    const pwErr = checkPassword(req.body.password);
    if (pwErr) return res.status(400).json({ error: pwErr, field: 'password' });
    db.prepare(`UPDATE ${table(row.kind)} SET passwordHash = ?, passwordChangedAt = ? WHERE id = ?`).run(bcrypt.hashSync(req.body.password, 12), nowIso(), row.accountId);
    db.prepare(`DELETE FROM password_resets WHERE tokenHash = ?`).run(row.tokenHash);
    q.deleteAccountSessions.run(row.kind, row.accountId); // sign out everywhere
    res.json({ ok: true, kind: row.kind });
  });

  // ======================= SIGNED-IN: TALENT =======================
  app.get('/api/talent/me', requirePortal('talent'), (req, res) => res.json(talentPublic(req.account)));

  app.post('/api/talent/me', requirePortal('talent'), (req, res) => {
    const b = req.body || {};
    const name = clean(b.name, 120) || req.account.name;
    const platform = PLATFORMS.includes(b.platform) ? b.platform : req.account.platform;
    const handle = clean(b.handle, 200) || req.account.handle;
    const niche = typeof b.niche === 'string' ? clean(b.niche, 80) : req.account.niche;
    db.prepare(`UPDATE talent_accounts SET name = ?, platform = ?, handle = ?, niche = ? WHERE id = ?`).run(name, platform, handle, niche, req.account.id);
    res.json(talentPublic(q.talentById.get(req.account.id)));
  });

  // A creator joins a campaign that's open to all. Only approved accounts,
  // only while it's live. They're added like staff would add them (by
  // roster profile once linked, else by login), and the team gets an email.
  app.post('/api/talent/campaigns/:id/join', requirePortal('talent'), (req, res) => {
    if (limited(req, 'join', 30, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many tries in a row. Try again in a few minutes.' });
    const a = req.account;
    if (a.status !== 'approved') return res.status(403).json({ error: 'You can join campaigns once your account is approved.' });
    const c = db.prepare(`SELECT id, name, brandName, status, openToAll, creators FROM workspace_campaigns WHERE id = ?`).get(Number(req.params.id));
    if (!c || !c.openToAll || !LIVE_CAMPAIGN.includes(c.status)) return res.status(404).json({ error: 'This campaign isn\'t open to join anymore.' });
    const creators = jsonList(c.creators);
    const refs = talentRefs(a);
    if (!creators.some((x) => refs.has(String(x.ref)))) {
      const ros = a.talent_id ? db.prepare(`SELECT id, name FROM talents WHERE id = ?`).get(a.talent_id) : null;
      creators.push({ ref: ros ? 'r:' + ros.id : 'a:' + a.id, name: ros ? ros.name : a.name, submitted: 0, approved: 0, joinedAt: nowIso() });
      db.prepare(`UPDATE workspace_campaigns SET creators = ?, updatedAt = ? WHERE id = ?`).run(JSON.stringify(creators), nowIso(), c.id);
      notifyStaff(`${a.name} joined ${c.name}`, `${a.name} (${a.email}) joined the ${c.name} campaign for ${c.brandName}. It's open to all creators.\n\nSee who's on it in the Campaign Workspace under Campaigns: ${req.protocol}://${req.get('host')}/staff`);
    }
    res.json(talentPublic(q.talentById.get(a.id)));
  });

  // ======================= SIGNED-IN: BRAND =======================
  app.get('/api/brand/me', requirePortal('brand'), (req, res) => res.json(brandPublic(req.account)));

  // The brand approves a campaign, or asks for changes with a note. Each
  // answer is added to the campaign's brandReviews (the last one counts),
  // and the team gets an email.
  app.post('/api/brand/campaigns/:id/review', requirePortal('brand'), (req, res) => {
    if (limited(req, 'review', 30, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many answers in a row. Try again in a few minutes.' });
    const a = req.account;
    const id = Number(req.params.id);
    const c = campaignIdsOf(a).includes(id) ? db.prepare(`SELECT id, name, brandName, status, brandReviews FROM workspace_campaigns WHERE id = ?`).get(id) : null;
    if (!c) return res.status(404).json({ error: 'This campaign isn\'t shared with you anymore.' });
    if (c.status === 'completed') return res.status(400).json({ error: 'This campaign is finished, so there is nothing left to review.' });
    const b = req.body || {};
    if (!REVIEW_STATES.includes(b.state)) return res.status(400).json({ error: 'Choose Approve or Ask for changes.' });
    const note = clean(b.note, 1000);
    if (b.state === 'changes' && !note) return res.status(400).json({ error: 'Tell the team what to change.', field: 'note' });
    const by = a.contactName || a.brandName;
    const reviews = jsonList(c.brandReviews);
    reviews.push({ state: b.state, note, by, email: a.email, brandId: a.id, at: nowIso() });
    db.prepare(`UPDATE workspace_campaigns SET brandReviews = ? WHERE id = ?`).run(JSON.stringify(reviews.slice(-50)), c.id);
    notifyStaff(
      b.state === 'approved' ? `${a.brandName} approved ${c.name}` : `${a.brandName} asked for changes on ${c.name}`,
      `${by} (${a.email}) from ${a.brandName} ${b.state === 'approved' ? 'approved' : 'asked for changes on'} the ${c.name} campaign.${note ? `\n\nTheir note:\n${note}` : ''}\n\nOpen it in the Campaign Workspace under Campaigns: ${req.protocol}://${req.get('host')}/staff`,
    );
    res.json(brandPublic(q.brandById.get(a.id)));
  });

  // ======================= SIGNED-IN: BOTH =======================
  function changePassword(kind) {
    return (req, res) => {
      const { currentPassword, newPassword } = req.body || {};
      if (!bcrypt.compareSync(String(currentPassword || ''), req.account.passwordHash)) return res.status(401).json({ error: 'Your current password isn\'t right.', field: 'currentPassword' });
      const pwErr = checkPassword(newPassword);
      if (pwErr) return res.status(400).json({ error: pwErr, field: 'newPassword' });
      db.prepare(`UPDATE ${table(kind)} SET passwordHash = ?, passwordChangedAt = ? WHERE id = ?`).run(bcrypt.hashSync(newPassword, 12), nowIso(), req.account.id);
      // keep this device signed in, sign out every other one
      db.prepare(`DELETE FROM portal_sessions WHERE kind = ? AND accountId = ? AND tokenHash != ?`).run(kind, req.account.id, req.portalTokenHash);
      res.json({ ok: true });
    };
  }
  app.post('/api/talent/password', requirePortal('talent'), changePassword('talent'));
  app.post('/api/brand/password', requirePortal('brand'), changePassword('brand'));

  // ======================= ADMIN (staff only) =======================
  const tempPassword = () => crypto.randomBytes(9).toString('base64').replace(/[+/=]/g, '').slice(0, 12);

  // Everything the Campaign Workspace (staff.html) shows, in one request.
  app.get('/api/staff/workspace', requireAuth, (req, res) => {
    const talents = db.prepare(`SELECT id, email, name, platform, handle, niche, status, talent_id, createdAt, lastLoginAt FROM talent_accounts ORDER BY id DESC`).all();
    const brands = db.prepare(`SELECT id, email, contactName, brandName, reportIds, campaignIds, active, createdAt, lastLoginAt FROM brand_accounts ORDER BY brandName COLLATE NOCASE`).all()
      .map((b) => ({ ...b, reportIds: jsonList(b.reportIds), campaignIds: campaignIdsOf(b), active: !!b.active }));
    const reports = db.prepare(`SELECT id, slug, passcode, title, brandName, brandLogo, creators, createdAt, updatedAt FROM campaign_reports ORDER BY sortOrder ASC`).all()
      .map((r) => {
        let creators = [];
        try { creators = JSON.parse(r.creators || '[]'); } catch (e) { /* empty */ }
        return {
          id: r.id, slug: r.slug, passcode: r.passcode, title: r.title, brandName: r.brandName, brandLogo: r.brandLogo,
          creators: creators.map((c) => c.name || '').filter(Boolean),
          postCount: creators.reduce((n, c) => n + ((c.posts || []).filter((p) => p.url).length), 0),
          createdAt: r.createdAt, updatedAt: r.updatedAt,
        };
      });
    const roster = getFullRoster().map((t) => ({
      id: t.id, name: t.name, niche: t.niche || '', photo: t.photo || '', hidden: !!t.hidden, email: t.email || '', slug: slugify(t.name),
      socials: (t.socials || []).map((x) => ({ platform: x.platform || '', url: x.url || '', followers: x.followers || '', count: parseFollowers(x.followers) })),
    }));
    const team = db.prepare(`SELECT username, createdAt FROM managers ORDER BY createdAt ASC`).all();
    const messages = db.prepare(`SELECT id, name, email, message, talent, receivedAt FROM messages ORDER BY id DESC LIMIT 200`).all();
    res.json({ me: req.session.username, talents, brands, reports, roster, team, messages });
  });

  // A roster profile can be linked to one talent login at most.
  function checkRosterLink(talentId, exceptAccountId) {
    if (!talentId) return null;
    if (!db.prepare(`SELECT id FROM talents WHERE id = ?`).get(talentId)) return 'That roster profile no longer exists.';
    const other = db.prepare(`SELECT name FROM talent_accounts WHERE talent_id = ? AND id != ?`).get(talentId, exceptAccountId || 0);
    if (other) return `That media kit is already linked to ${other.name}'s login.`;
    return null;
  }

  // Staff add a creator by hand: the login works right away (or waits for
  // review if they choose), with a one-time password staff pass on.
  app.post('/api/admin/talent-accounts', requireAuth, (req, res) => {
    const b = req.body || {};
    const name = clean(b.name, 120);
    const email = normEmail(b.email);
    const platform = PLATFORMS.includes(b.platform) ? b.platform : '';
    const handle = clean(b.handle, 200);
    const niche = clean(b.niche, 80);
    const status = b.status === 'pending' ? 'pending' : 'approved';
    const talentId = b.talent_id ? String(b.talent_id) : null;
    if (!name) return res.status(400).json({ error: 'Add their name.', field: 'name' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email doesn\'t look right.', field: 'email' });
    if (q.talentByEmail.get(email)) return res.status(409).json({ error: 'There\'s already a talent login with this email.', field: 'email' });
    const linkErr = checkRosterLink(talentId);
    if (linkErr) return res.status(400).json({ error: linkErr, field: 'talent_id' });
    const password = tempPassword();
    const info = db.prepare(`
      INSERT INTO talent_accounts (email, passwordHash, name, platform, handle, niche, status, talent_id, createdAt, reviewedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(email, bcrypt.hashSync(password, 12), name, platform, handle, niche, status, talentId, nowIso(), status === 'approved' ? nowIso() : null);
    res.json({ ok: true, id: Number(info.lastInsertRowid), password });
  });

  app.post('/api/admin/talent-accounts/:id', requireAuth, (req, res) => {
    const a = q.talentById.get(req.params.id);
    if (!a) return res.status(404).json({ error: 'Account not found' });
    const b = req.body || {};
    const status = TALENT_STATUSES.includes(b.status) ? b.status : a.status;
    let talentId = a.talent_id;
    if ('talent_id' in b) {
      talentId = b.talent_id ? String(b.talent_id) : null;
      const linkErr = checkRosterLink(talentId, a.id);
      if (linkErr) return res.status(400).json({ error: linkErr, field: 'talent_id' });
    }
    const name = typeof b.name === 'string' ? (clean(b.name, 120) || a.name) : a.name;
    const platform = 'platform' in b ? (PLATFORMS.includes(b.platform) ? b.platform : '') : a.platform;
    const handle = typeof b.handle === 'string' ? clean(b.handle, 200) : a.handle;
    const niche = typeof b.niche === 'string' ? clean(b.niche, 80) : a.niche;
    let email = a.email;
    if (typeof b.email === 'string' && normEmail(b.email) !== a.email) {
      email = normEmail(b.email);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email doesn\'t look right.', field: 'email' });
      if (q.talentByEmail.get(email)) return res.status(409).json({ error: 'There\'s already a talent login with this email.', field: 'email' });
    }
    // reviewedAt: when the team approved or declined it (cleared if it's
    // put back to pending), for the creator's Activity page
    const reviewedAt = status === a.status ? (a.reviewedAt || null) : status === 'pending' ? null : nowIso();
    db.prepare(`UPDATE talent_accounts SET status = ?, reviewedAt = ?, talent_id = ?, name = ?, email = ?, platform = ?, handle = ?, niche = ? WHERE id = ?`)
      .run(status, reviewedAt, talentId, name, email, platform, handle, niche, a.id);
    let password;
    if (b.resetPassword) {
      password = tempPassword();
      db.prepare(`UPDATE talent_accounts SET passwordHash = ?, passwordChangedAt = ? WHERE id = ?`).run(bcrypt.hashSync(password, 12), nowIso(), a.id);
      q.deleteAccountSessions.run('talent', a.id);
    }
    if (status !== a.status && status === 'approved' && sendEmail) {
      sendEmail({
        to: email,
        subject: 'You\'re in: your BRXDGE talent account is approved',
        text: `Hi ${name},\n\nGood news: the BRXDGE team has approved your talent account. Sign in any time at ${req.protocol}://${req.get('host')}/signin/talent to see your account.\n\nThe BRXDGE team`,
      }).catch((e) => console.error('approval email failed:', e.message));
    }
    res.json({ ok: true, password });
  });

  app.delete('/api/admin/talent-accounts/:id', requireAuth, (req, res) => {
    q.deleteAccountSessions.run('talent', Number(req.params.id));
    db.prepare(`DELETE FROM talent_accounts WHERE id = ?`).run(req.params.id);
    res.json({ ok: true });
  });

  // campaignIds sent by staff, kept only if those campaigns exist (null when
  // none were sent, so an update keeps what the login already had)
  function pickCampaigns(raw) {
    if (!Array.isArray(raw)) return null;
    const ids = [...new Set(raw.map(Number).filter(Number.isInteger))];
    const known = db.prepare(`SELECT 1 FROM workspace_campaigns WHERE id = ?`);
    return ids.filter((id) => known.get(id));
  }

  app.post('/api/admin/brand-accounts', requireAuth, (req, res) => {
    const b = req.body || {};
    const email = normEmail(b.email);
    const brandName = clean(b.brandName, 120);
    const contactName = clean(b.contactName, 120);
    if (!brandName) return res.status(400).json({ error: 'Add the brand name.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email doesn\'t look right.' });
    if (q.brandByEmail.get(email)) return res.status(409).json({ error: 'A brand login with this email already exists.' });
    const password = b.password ? String(b.password) : tempPassword();
    const pwErr = checkPassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });
    const ids = Array.isArray(b.reportIds) ? b.reportIds.map(String) : [];
    const campaignIds = pickCampaigns(b.campaignIds) || [];
    db.prepare(`INSERT INTO brand_accounts (email, passwordHash, contactName, brandName, reportIds, campaignIds, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, 1, ?)`)
      .run(email, bcrypt.hashSync(password, 12), contactName, brandName, JSON.stringify(ids), JSON.stringify(campaignIds), nowIso());
    res.json({ ok: true, password });
  });

  app.post('/api/admin/brand-accounts/:id', requireAuth, (req, res) => {
    const a = q.brandById.get(req.params.id);
    if (!a) return res.status(404).json({ error: 'Brand login not found' });
    const b = req.body || {};
    const brandName = clean(b.brandName, 120) || a.brandName;
    const contactName = typeof b.contactName === 'string' ? clean(b.contactName, 120) : a.contactName;
    let email = a.email;
    if (b.email && normEmail(b.email) !== a.email) {
      email = normEmail(b.email);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email doesn\'t look right.' });
      if (q.brandByEmail.get(email)) return res.status(409).json({ error: 'A brand login with this email already exists.' });
    }
    const ids = Array.isArray(b.reportIds) ? b.reportIds.map(String) : jsonList(a.reportIds);
    const campaignIds = pickCampaigns(b.campaignIds) || campaignIdsOf(a);
    const active = 'active' in b ? (b.active ? 1 : 0) : a.active;
    db.prepare(`UPDATE brand_accounts SET email = ?, contactName = ?, brandName = ?, reportIds = ?, campaignIds = ?, active = ? WHERE id = ?`)
      .run(email, contactName, brandName, JSON.stringify(ids), JSON.stringify(campaignIds), active, a.id);
    if (!active) q.deleteAccountSessions.run('brand', a.id);
    let password;
    if (b.resetPassword) {
      password = tempPassword();
      db.prepare(`UPDATE brand_accounts SET passwordHash = ?, passwordChangedAt = ? WHERE id = ?`).run(bcrypt.hashSync(password, 12), nowIso(), a.id);
      q.deleteAccountSessions.run('brand', a.id);
    }
    res.json({ ok: true, password });
  });

  app.delete('/api/admin/brand-accounts/:id', requireAuth, (req, res) => {
    q.deleteAccountSessions.run('brand', Number(req.params.id));
    db.prepare(`DELETE FROM brand_accounts WHERE id = ?`).run(req.params.id);
    res.json({ ok: true });
  });
};
