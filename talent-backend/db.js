// db.js — single SQLite connection + schema for the whole app.
// Uses Node's OWN built-in SQLite support (node:sqlite) instead of a
// third-party package — nothing to npm install for this part, and
// nothing that needs a C++ compiler / Visual Studio Build Tools.
// (You'll see a one-line "SQLite is an experimental feature" warning
// when the server starts — that's normal and harmless.)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

// Railway's local disk is EPHEMERAL — anything written to it is wiped
// every time this service redeploys or restarts. If a Volume is
// attached in the Railway dashboard, Railway sets
// RAILWAY_VOLUME_MOUNT_PATH automatically — use that so the database
// lives on it and survives deploys. Falls back to the old local-file
// path for local development (no volume there).
const dbPath = process.env.RAILWAY_VOLUME_MOUNT_PATH
  ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'brxdge.db')
  : path.join(__dirname, 'brxdge.db');

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;'); // so ON DELETE CASCADE actually cascades

db.exec(`
  CREATE TABLE IF NOT EXISTS talents (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    niche       TEXT,
    gender      TEXT,
    photo       TEXT,
    coverPhoto  TEXT,
    bio         TEXT,
    location      TEXT,
    availableFor  TEXT NOT NULL DEFAULT '[]',
    sortOrder   INTEGER NOT NULL DEFAULT 0,
    contentFormats      TEXT NOT NULL DEFAULT '[]',
    bookingOptions      TEXT NOT NULL DEFAULT '[]',
    audienceAgeRange    TEXT NOT NULL DEFAULT '',
    audienceGenderMale  TEXT NOT NULL DEFAULT '',
    audienceGenderFemale TEXT NOT NULL DEFAULT '',
    audienceAgeBreakdown TEXT NOT NULL DEFAULT '[]',
    audienceTopLocations TEXT NOT NULL DEFAULT '[]',
    audienceInterests    TEXT NOT NULL DEFAULT '[]',
    whyCards              TEXT NOT NULL DEFAULT '[]',
    hidden                INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS gallery_images (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    talent_id   TEXT NOT NULL REFERENCES talents(id) ON DELETE CASCADE,
    url         TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT '',
    mediaType   TEXT NOT NULL DEFAULT 'image',
    sortOrder   INTEGER NOT NULL DEFAULT 0
  );

  -- Optional "client feedback" quotes shown on a talent's media kit —
  -- entirely optional per talent (the section hides itself client-side
  -- when a talent has none), same pattern as gallery_images/socials.
  CREATE TABLE IF NOT EXISTS testimonials (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    talent_id   TEXT NOT NULL REFERENCES talents(id) ON DELETE CASCADE,
    quote       TEXT NOT NULL,
    author      TEXT,
    role        TEXT,
    logo        TEXT,
    sortOrder   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS socials (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    talent_id       TEXT NOT NULL REFERENCES talents(id) ON DELETE CASCADE,
    platform        TEXT NOT NULL,
    url             TEXT,
    followers       TEXT,
    avgViews        TEXT,
    avgLikes        TEXT,
    engagementRate  TEXT,
    growth          TEXT,
    sortOrder       INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS posts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    social_id   INTEGER NOT NULL REFERENCES socials(id) ON DELETE CASCADE,
    thumbnail   TEXT,
    title       TEXT,
    link        TEXT,
    sourceUrl   TEXT,
    sortOrder   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    message     TEXT NOT NULL,
    talent      TEXT,
    receivedAt  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS managers (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT UNIQUE NOT NULL,
    passwordHash  TEXT NOT NULL,
    notes         TEXT NOT NULL DEFAULT '',
    createdAt     TEXT NOT NULL
  );

  -- The PUBLIC-facing "Managers" section shown on the website itself
  -- (distinct from the managers table above, which is admin logins).
  CREATE TABLE IF NOT EXISTS content_managers (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    role      TEXT,
    bio       TEXT,
    photo     TEXT,
    sortOrder INTEGER NOT NULL DEFAULT 0
  );

  -- Public "Blog & Case Studies" section. postType is 'article' or
  -- 'case-study' — case studies additionally use the stat* columns, which
  -- script.js only renders when they're non-empty.
  CREATE TABLE IF NOT EXISTS blog_posts (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    slug                  TEXT UNIQUE NOT NULL,
    title                 TEXT NOT NULL,
    excerpt               TEXT,
    coverImage            TEXT,
    postType              TEXT NOT NULL DEFAULT 'article',
    talentName            TEXT,
    publishedAt           TEXT,
    author                TEXT,
    body                  TEXT,
    statFollowersBefore   TEXT,
    statFollowersAfter    TEXT,
    statEngagementBefore  TEXT,
    statEngagementAfter   TEXT,
    statBrandDeals        TEXT,
    statRevenue           TEXT,
    sortOrder             INTEGER NOT NULL DEFAULT 0
  );

  -- Public "Campaigns" section (brand x creator case studies). deliverables
  -- is stored as a JSON-encoded array of strings — it's just a handful of
  -- short tags, not worth a separate child table.
  CREATE TABLE IF NOT EXISTS campaigns (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    brandName     TEXT NOT NULL,
    creatorName   TEXT,
    brandLogo     TEXT,
    coverImage    TEXT,
    objective     TEXT,
    deliverables  TEXT NOT NULL DEFAULT '[]',
    reach         TEXT,
    engagement    TEXT,
    results       TEXT,
    sortOrder     INTEGER NOT NULL DEFAULT 0
  );

  -- PRIVATE brand-facing campaign reports — NOT the public "Campaigns"
  -- table above. A report is one link you hand to one brand so they can
  -- see every creator who posted for their campaign (profile + the
  -- specific posts made), without an account or logging into anything.
  -- shareToken is the unguessable id in that link
  -- (report.html?t=<shareToken>) — GET /api/campaign-reports/by-token/:t
  -- is intentionally the one unauthenticated read in this table's routes.
  -- creators is a JSON-encoded array of
  -- { id, name, photo, profiles: [{platform,url}], posts: [{platform,url,label}] }
  -- — not worth a set of child tables for what's fundamentally a small,
  -- rarely-queried-outside-its-own-report blob (same reasoning as
  -- campaigns.deliverables above).
  CREATE TABLE IF NOT EXISTS campaign_reports (
    id          TEXT PRIMARY KEY,
    shareToken  TEXT UNIQUE NOT NULL,
    title       TEXT NOT NULL,
    brandName   TEXT NOT NULL,
    brandLogo   TEXT,
    notes       TEXT,
    creators    TEXT NOT NULL DEFAULT '[]',
    createdAt   TEXT NOT NULL,
    updatedAt   TEXT NOT NULL,
    sortOrder   INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_gallery_talent ON gallery_images(talent_id);
  CREATE INDEX IF NOT EXISTS idx_socials_talent ON socials(talent_id);
  CREATE INDEX IF NOT EXISTS idx_posts_social ON posts(social_id);
  CREATE INDEX IF NOT EXISTS idx_testimonials_talent ON testimonials(talent_id);
`);

// Lightweight "migration": if you already had a brxdge.db from before the
// `notes` column existed, add it now without touching any existing rows.
const managerColumns = db.prepare(`PRAGMA table_info(managers)`).all().map(c => c.name);
if (!managerColumns.includes('notes')) {
  db.exec(`ALTER TABLE managers ADD COLUMN notes TEXT NOT NULL DEFAULT ''`);
}

// Same pattern for contact messages: `source` (the "How did you hear about
// us?" pick — Word of mouth, Instagram, TikTok, …) and `sourceDetail` (the
// optional follow-up: who referred them / where exactly, for "Other").
// Messages saved before this existed just keep '' for both.
const messageColumns = db.prepare(`PRAGMA table_info(messages)`).all().map(c => c.name);
if (!messageColumns.includes('source')) {
  db.exec(`ALTER TABLE messages ADD COLUMN source TEXT NOT NULL DEFAULT ''`);
}
if (!messageColumns.includes('sourceDetail')) {
  db.exec(`ALTER TABLE messages ADD COLUMN sourceDetail TEXT NOT NULL DEFAULT ''`);
}
// `inquiryType`: which of the contact section's four options the message
// came through — Brand Partnerships, Talent Representation, Media Page
// Representation or General Inquiry (client revision, Nov 2026). Older
// messages keep '' (admin still reads the "[Inquiry type: …]" prefix the
// site used to put in the message text).
if (!messageColumns.includes('inquiryType')) {
  db.exec(`ALTER TABLE messages ADD COLUMN inquiryType TEXT NOT NULL DEFAULT ''`);
}

// Same pattern for talents: `location` (the talent's own base location —
// distinct from the audience-demographics fields) and `availableFor` (a
// JSON-encoded array of booking types, e.g. ["Brand Deals","Appearances"])
// were added after the talents table already existed in production —
// add them without touching existing rows.
const talentColumns = db.prepare(`PRAGMA table_info(talents)`).all().map(c => c.name);
if (!talentColumns.includes('location')) {
  db.exec(`ALTER TABLE talents ADD COLUMN location TEXT`);
}
if (!talentColumns.includes('availableFor')) {
  db.exec(`ALTER TABLE talents ADD COLUMN availableFor TEXT NOT NULL DEFAULT '[]'`);
}

// Media kit revamp: Creator Snapshot / Audience Analytics / "Why [Name]" /
// Booking Options fields, added after `talents` already existed in
// production — same "add the column if it's missing" migration as above,
// so existing talents just get sensible empty defaults until edited.
const talentRevampColumns = {
  contentFormats:       `TEXT NOT NULL DEFAULT '[]'`,
  bookingOptions:        `TEXT NOT NULL DEFAULT '[]'`,
  audienceAgeRange:      `TEXT NOT NULL DEFAULT ''`,
  audienceGenderMale:    `TEXT NOT NULL DEFAULT ''`,
  audienceGenderFemale:  `TEXT NOT NULL DEFAULT ''`,
  audienceAgeBreakdown:  `TEXT NOT NULL DEFAULT '[]'`,
  audienceTopLocations:  `TEXT NOT NULL DEFAULT '[]'`,
  audienceInterests:     `TEXT NOT NULL DEFAULT '[]'`,
  whyCards:              `TEXT NOT NULL DEFAULT '[]'`,
};
for (const [col, def] of Object.entries(talentRevampColumns)) {
  if (!talentColumns.includes(col)) {
    db.exec(`ALTER TABLE talents ADD COLUMN ${col} ${def}`);
  }
}

// Brand Reports revision, part 2: each talent can now have an email on
// file, and a Brand Report's creator entries can carry one too (inside the
// existing `creators` JSON blob — no schema change needed there). Matching
// a report creator to their real roster analytics now prefers this email
// match over the old name-based one, since two people can share a display
// name but not an email. Nullable — a talent with no email on file just
// can't be matched this way (falls back gracefully, see index.js).
// IMPORTANT: `email` is treated as PRIVATE contact info, not public roster
// data — GET /api/roster strips it from the response for anyone who isn't
// a signed-in admin (see index.js). Never add it to getFullRoster()'s
// public-facing fields without re-checking that stripping logic.
if (!talentColumns.includes('email')) {
  db.exec(`ALTER TABLE talents ADD COLUMN email TEXT`);
}

// Client revision ("Major revisions"): a Hide/Show toggle in admin lets a
// talent be pulled from public view (roster grid + full roster overlay)
// without deleting their record — same "add the column if it's missing"
// migration as above, so existing talents just default to visible
// (hidden = 0) until an admin hides one.
if (!talentColumns.includes('hidden')) {
  db.exec(`ALTER TABLE talents ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`);
}

// Same idea for gallery_images: `category` (e.g. "Lifestyle", "UGC") and
// `mediaType` ('image' | 'video') power the new filterable Content
// Portfolio grid. Existing photos already in the database just become
// uncategorized images (category:'', mediaType:'image') until re-tagged —
// they still show up fine under the "ALL" tab.
const galleryColumns = db.prepare(`PRAGMA table_info(gallery_images)`).all().map(c => c.name);
if (!galleryColumns.includes('category')) {
  db.exec(`ALTER TABLE gallery_images ADD COLUMN category TEXT NOT NULL DEFAULT ''`);
}
if (!galleryColumns.includes('mediaType')) {
  db.exec(`ALTER TABLE gallery_images ADD COLUMN mediaType TEXT NOT NULL DEFAULT 'image'`);
}

// Brand Reports revision: every report now gets a human-readable public
// URL (brxdge.ca/<slug>-report/, replacing the bare ?t=<shareToken> link)
// and a passcode that gates viewing it — a guessable slug is no longer
// enough of a secret on its own, the passcode is what actually stands in
// for a login now (see GET/POST /api/campaign-reports/... in index.js).
// Same "add the column if it's missing" migration as everywhere else in
// this file. `slug` can't get a UNIQUE column constraint retrofitted onto
// an existing SQLite table via ALTER TABLE, so it's a plain nullable
// column backed by a separate partial unique index instead (below).
const campaignReportColumns = db.prepare(`PRAGMA table_info(campaign_reports)`).all().map(c => c.name);
if (!campaignReportColumns.includes('slug')) {
  db.exec(`ALTER TABLE campaign_reports ADD COLUMN slug TEXT`);
}
if (!campaignReportColumns.includes('passcode')) {
  db.exec(`ALTER TABLE campaign_reports ADD COLUMN passcode TEXT`);
}
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_campaign_reports_slug ON campaign_reports(slug) WHERE slug IS NOT NULL`);

// Backfill: any report saved before this revision existed has slug/passcode
// still NULL (the ALTER TABLE above only adds the column — it can't invent
// values for rows that already existed). Without this, an already-live
// report like an existing "Nike CA" portal would stay unreachable at its
// new pretty URL until someone happened to re-save it from the admin
// dashboard. Generate both right now instead, once, so every report that
// already exists gets a working slug + passcode the moment this file next
// runs (deploy or restart) — same one-time-catch-up spirit as the other
// migrations above, just generating values instead of defaulting them.
const crypto = require('crypto');
function slugifyBrandName(name) {
  return String(name || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'brand';
}
// Excludes visually-ambiguous characters (0/O, 1/I/L) — this gets read
// aloud or typed off a screen by a brand contact, not pasted.
const PASSCODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generatePasscode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += PASSCODE_CHARS[crypto.randomInt(PASSCODE_CHARS.length)];
  return code;
}
const reportsNeedingBackfill = db.prepare(`SELECT id, brandName FROM campaign_reports WHERE slug IS NULL OR passcode IS NULL`).all();
if (reportsNeedingBackfill.length) {
  const existingSlugs = new Set(db.prepare(`SELECT slug FROM campaign_reports WHERE slug IS NOT NULL`).all().map(r => r.slug));
  const updateStmt = db.prepare(`UPDATE campaign_reports SET slug = ?, passcode = ? WHERE id = ?`);
  reportsNeedingBackfill.forEach((r) => {
    const base = slugifyBrandName(r.brandName);
    let slug = base;
    let suffix = 2;
    while (existingSlugs.has(slug)) { slug = `${base}-${suffix}`; suffix++; }
    existingSlugs.add(slug);
    updateStmt.run(slug, generatePasscode(), r.id);
  });
}

// --- SIGN-IN PORTALS (talent sign-up/sign-in, brand sign-in) ---
// Staff keep using the `managers` table above. These are the two OUTSIDE
// audiences, kept in their own tables on purpose so a talent or brand
// login can never be mistaken for an admin one.
//
// talent_accounts: anyone can sign up from /signup. A new account starts
// as 'pending' until a staff member approves it in the Campaign Workspace (/staff, Creators and pages)
// and, optionally, links it to the talent's public roster profile
// (talent_id → talents.id). 'declined' keeps the record so the same email
// can't just sign up again unnoticed.
//
// brand_accounts: created by staff only (no public brand sign-up).
// campaignIds is a JSON array of workspace_campaigns.id values the brand
// can see and review (added below); a campaign's linked brand report opens
// from there. reportIds is a JSON array of campaign_reports.id values shared
// with the brand directly.
//
// portal_sessions: persisted (unlike the in-memory admin sessions), so a
// redeploy doesn't sign every talent and brand out. Only a SHA-256 hash of
// each token is stored, never the token itself.
db.exec(`
  CREATE TABLE IF NOT EXISTS talent_accounts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    passwordHash  TEXT NOT NULL,
    name          TEXT NOT NULL,
    platform      TEXT NOT NULL DEFAULT '',
    handle        TEXT NOT NULL DEFAULT '',
    niche         TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'pending',
    -- Plain TEXT, deliberately NOT a foreign key: POST /api/roster saves by
    -- deleting and re-inserting every talent, so ON DELETE SET NULL would
    -- silently unlink every account on each roster save. A stale id (the
    -- talent was really removed) just reads as "not linked".
    talent_id     TEXT,
    createdAt     TEXT NOT NULL,
    lastLoginAt   TEXT
  );

  CREATE TABLE IF NOT EXISTS brand_accounts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    passwordHash  TEXT NOT NULL,
    contactName   TEXT NOT NULL DEFAULT '',
    brandName     TEXT NOT NULL,
    reportIds     TEXT NOT NULL DEFAULT '[]',
    active        INTEGER NOT NULL DEFAULT 1,
    createdAt     TEXT NOT NULL,
    lastLoginAt   TEXT
  );

  CREATE TABLE IF NOT EXISTS portal_sessions (
    tokenHash   TEXT PRIMARY KEY,
    kind        TEXT NOT NULL,
    accountId   INTEGER NOT NULL,
    expiresAt   INTEGER NOT NULL,
    createdAt   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    tokenHash   TEXT PRIMARY KEY,
    kind        TEXT NOT NULL,
    accountId   INTEGER NOT NULL,
    expiresAt   INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_portal_sessions_account ON portal_sessions(kind, accountId);
`);

// --- CAMPAIGN WORKSPACE CAMPAIGNS (staff only, /staff → Campaigns) ---
// The team's own campaign tracker: brief, checklist, deadline, owner and the
// creators on it. NOT the public site's `campaigns` table (the case studies
// on brxdge.ca) and NOT `campaign_reports` (the passcode-protected brand
// reports); a campaign can point at one brand report through reportId.
//
// status: draft | active | review | wrapping | completed.
// creators: JSON array of { ref, name, submitted, approved } (plus addedAt,
// joinedAt and progressAt dates where known), where ref is
// 'r:<talents.id>' for a roster profile or 'a:<talent_accounts.id>' for a
// talent login with no roster profile. Plain text on purpose, like
// talent_accounts.talent_id (roster saves delete and re-insert rows).
db.exec(`
  CREATE TABLE IF NOT EXISTS workspace_campaigns (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    brandName     TEXT NOT NULL,
    approver      TEXT NOT NULL DEFAULT '',
    deadline      TEXT NOT NULL DEFAULT '',
    deliverables  INTEGER NOT NULL DEFAULT 0,
    owner         TEXT NOT NULL DEFAULT '',
    platforms     TEXT NOT NULL DEFAULT '[]',
    brief         TEXT NOT NULL DEFAULT '',
    requirements  TEXT NOT NULL DEFAULT '[]',
    status        TEXT NOT NULL DEFAULT 'draft',
    creators      TEXT NOT NULL DEFAULT '[]',
    reportId      TEXT,
    createdBy     TEXT NOT NULL DEFAULT '',
    createdAt     TEXT NOT NULL,
    updatedAt     TEXT NOT NULL
  );
`);

// Brand review: staff share a campaign with brand logins
// (brand_accounts.campaignIds) and the brand approves it or asks for
// changes from their account page. brandReviews is a JSON array of
// { state: 'approved' | 'changes', note, by, email, brandId, at }, oldest
// first; the last one is where things stand.
const brandAccountColumns = db.prepare(`PRAGMA table_info(brand_accounts)`).all().map(c => c.name);
if (!brandAccountColumns.includes('campaignIds')) {
  db.exec(`ALTER TABLE brand_accounts ADD COLUMN campaignIds TEXT NOT NULL DEFAULT '[]'`);
}
const workspaceCampaignColumns = db.prepare(`PRAGMA table_info(workspace_campaigns)`).all().map(c => c.name);
if (!workspaceCampaignColumns.includes('brandReviews')) {
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN brandReviews TEXT NOT NULL DEFAULT '[]'`);
}
// openToAll: every approved talent login sees the campaign while it's live
// (not a draft, not completed) and can join it from their account; a
// creator who joins that way is added to `creators` with a joinedAt time.
if (!workspaceCampaignColumns.includes('openToAll')) {
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN openToAll INTEGER NOT NULL DEFAULT 0`);
}

// Dates for a creator's Activity page (account.js): when the team approved
// or declined the account, and when a login's password last changed.
// Campaign creators carry their own dates too: addedAt (staff put them on
// it), joinedAt (they joined an open campaign), progressAt (staff changed
// their counts). Older rows simply have none.
const talentAccountColumns = db.prepare(`PRAGMA table_info(talent_accounts)`).all().map(c => c.name);
if (!talentAccountColumns.includes('reviewedAt')) {
  db.exec(`ALTER TABLE talent_accounts ADD COLUMN reviewedAt TEXT`);
}
if (!talentAccountColumns.includes('passwordChangedAt')) {
  db.exec(`ALTER TABLE talent_accounts ADD COLUMN passwordChangedAt TEXT`);
}
if (!brandAccountColumns.includes('passwordChangedAt')) {
  db.exec(`ALTER TABLE brand_accounts ADD COLUMN passwordChangedAt TEXT`);
}

// Pay and submissions (campaigns.js, portal.js, drive.js):
//   payCents      what a creator earns per approved post, in cents (CAD);
//                 creators see it, brands never do
//   driveFolderId / driveFolderUrl / driveError
//                 the campaign's Google Drive folder for submissions, or why
//                 it couldn't be made
//   submissions   JSON array of { id, ref, by, name, size, mime, fileId,
//                 link, at, state: 'submitted' | 'approved' | 'changes' |
//                 'replaced', note, reviewedBy, reviewedAt }, oldest first
// A creator's own Drive folder is kept on their entry in `creators`
// (folderId). talent_accounts.mediaKitRequestedAt: when a creator without a
// media kit asked the team to make one.
if (!workspaceCampaignColumns.includes('payCents')) {
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN payCents INTEGER NOT NULL DEFAULT 0`);
}
if (!workspaceCampaignColumns.includes('driveFolderId')) {
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN driveFolderId TEXT`);
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN driveFolderUrl TEXT`);
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN driveError TEXT`);
}
if (!workspaceCampaignColumns.includes('submissions')) {
  db.exec(`ALTER TABLE workspace_campaigns ADD COLUMN submissions TEXT NOT NULL DEFAULT '[]'`);
}
if (!talentAccountColumns.includes('mediaKitRequestedAt')) {
  db.exec(`ALTER TABLE talent_accounts ADD COLUMN mediaKitRequestedAt TEXT`);
}
// An upload in progress: Google's resumable session for it, and how many
// bytes have reached Drive. Deleted when it finishes, or after a week.
db.exec(`
  CREATE TABLE IF NOT EXISTS drive_uploads (
    id          TEXT PRIMARY KEY,
    accountId   INTEGER NOT NULL,
    campaignId  INTEGER NOT NULL,
    ref         TEXT NOT NULL,
    session     TEXT NOT NULL,
    name        TEXT NOT NULL,
    size        INTEGER NOT NULL,
    mime        TEXT NOT NULL DEFAULT '',
    replaces    TEXT,
    received    INTEGER NOT NULL DEFAULT 0,
    createdAt   TEXT NOT NULL
  );
`);

// A small helper matching the shape better-sqlite3's db.transaction() gave
// us, since node:sqlite's DatabaseSync doesn't have that convenience
// built in — this just wraps a function in BEGIN/COMMIT/ROLLBACK.
function transaction(fn) {
  return (...args) => {
    db.exec('BEGIN');
    try {
      const result = fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };
}

module.exports = db;
module.exports.transaction = transaction;
