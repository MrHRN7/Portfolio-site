import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { z } from 'zod';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    frameguard: false,
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(express.json({ limit: '64kb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.' },
});

const strictLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'درخواست‌های شما موقتاً محدود شده است. لطفاً چند دقیقه دیگر تلاش کنید.' },
});

const githubLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'سقف درخواست آمار گیت‌هاب موقتاً پر شده است. لطفاً کمی بعد تلاش کنید.' },
});

const musicLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست پخش موزیک موقتاً محدود شده است.' },
});

app.use('/api', apiLimiter);

// Enforce JSON Content-Type for mutating API routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    res.status(415).json({ error: 'فرمت درخواست باید JSON باشد.' });
    return;
  }
  next();
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

function safeExternalUrl(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.length > 400 || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return escapeHtml(parsed.toString());
  } catch {
    return '';
  }
}

function safeAllowedHttpsUrl(raw: string, allowedHosts: string[]): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return '';
    if (!allowedHosts.includes(parsed.hostname.toLowerCase())) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

// Bounded in-memory cache for GitHub stats to prevent memory exhaustion DoS
interface GitHubCacheEntry {
  timestamp: number;
  payload: Record<string, unknown>;
}
const githubCache = new Map<string, GitHubCacheEntry>();
const GITHUB_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_GITHUB_CACHE_ENTRIES = 50;

function setGitHubCache(key: string, payload: Record<string, unknown>) {
  const now = Date.now();
  for (const [k, entry] of githubCache.entries()) {
    if (now - entry.timestamp >= GITHUB_CACHE_TTL_MS) {
      githubCache.delete(k);
    }
  }
  if (githubCache.size >= MAX_GITHUB_CACHE_ENTRIES) {
    const oldestKey = githubCache.keys().next().value;
    if (oldestKey) githubCache.delete(oldestKey);
  }
  githubCache.set(key, { timestamp: now, payload });
}

// Single-track official cover artwork proxy (audio is served directly from local public/assets/aistudio/)
const FEATURED_ITUNES_TRACK_ID = '6838484084';
const FALLBACK_COVER_URL =
  'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/72/03/d1/7203d10d-8688-fa29-2b5b-7eab7b028f47/26UM1IM47481.rgb.jpg/300x300bb.jpg';
const ALLOWED_COVER_HOSTS = ['is1-ssl.mzstatic.com'];
const MUSIC_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_COVER_BYTES = 512 * 1024;

interface BinaryCacheEntry {
  timestamp: number;
  buffer: Buffer;
  contentType: string;
}

let cachedCover: BinaryCacheEntry | null = null;
let coverInFlight: Promise<BinaryCacheEntry> | null = null;

async function readResponseBufferBounded(resp: globalThis.Response, maxBytes: number): Promise<Buffer> {
  const declared = Number(resp.headers.get('content-length') || 0);
  if (declared > maxBytes) {
    throw new Error('Upstream media exceeds size cap');
  }
  const reader = resp.body?.getReader();
  if (!reader) {
    const arr = new Uint8Array(await resp.arrayBuffer());
    if (arr.byteLength > maxBytes) throw new Error('Upstream media exceeds size cap');
    return Buffer.from(arr);
  }
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Upstream media exceeds size cap');
      }
      chunks.push(Buffer.from(value));
    }
  }
  return Buffer.concat(chunks, total);
}

async function resolveOfficialCoverUrl(): Promise<string> {
  try {
    const lookupResp = await fetch(
      `https://itunes.apple.com/lookup?id=${FEATURED_ITUNES_TRACK_ID}&entity=song`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!lookupResp.ok) return FALLBACK_COVER_URL;
    const json = (await lookupResp.json()) as {
      results?: Array<{ artworkUrl100?: string }>;
    };
    const artRaw = json.results?.[0]?.artworkUrl100
      ? json.results[0].artworkUrl100.replace('100x100bb', '300x300bb')
      : '';
    const coverCandidate = artRaw ? safeAllowedHttpsUrl(artRaw, ALLOWED_COVER_HOSTS) : '';
    return coverCandidate || FALLBACK_COVER_URL;
  } catch {
    return FALLBACK_COVER_URL;
  }
}

async function getFeaturedCover(): Promise<BinaryCacheEntry> {
  if (cachedCover && Date.now() - cachedCover.timestamp < MUSIC_CACHE_TTL_MS) {
    return cachedCover;
  }
  if (coverInFlight) return coverInFlight;
  coverInFlight = (async () => {
    const coverUrl = await resolveOfficialCoverUrl();
    const safeUrl = safeAllowedHttpsUrl(coverUrl, ALLOWED_COVER_HOSTS);
    if (!safeUrl) throw new Error('Invalid cover source');
    const resp = await fetch(safeUrl, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) throw new Error('Upstream cover request failed');
    const buffer = await readResponseBufferBounded(resp, MAX_COVER_BYTES);
    const rawType = (resp.headers.get('content-type') || '').toLowerCase();
    const contentType = rawType.startsWith('image/png') ? 'image/png' : 'image/jpeg';
    const entry: BinaryCacheEntry = {
      timestamp: Date.now(),
      buffer,
      contentType,
    };
    cachedCover = entry;
    return entry;
  })().finally(() => {
    coverInFlight = null;
  });
  return coverInFlight;
}

app.get('/api/music/cover', musicLimiter, async (_req: Request, res: Response) => {
  try {
    const { buffer, contentType } = await getFeaturedCover();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.setHeader('Content-Length', String(buffer.byteLength));
    res.end(buffer);
  } catch {
    res.status(502).end();
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'portfolio-api',
    timestamp: new Date().toISOString(),
  });
});

// Public Firestore REST proxy so all browsers (including Opera with tracker blockers or flaky WebChannel)
// reliably receive the latest published portfolio content from the same origin without stale caching.
interface FirestoreRestConfig {
  projectId: string;
  databaseId: string;
}

let cachedFirestoreConfig: FirestoreRestConfig | null = null;

function getPublicFirestoreConfig(): FirestoreRestConfig | null {
  if (cachedFirestoreConfig) return cachedFirestoreConfig;
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID || '').trim();
  if (envProjectId && envDatabaseId) {
    cachedFirestoreConfig = { projectId: envProjectId, databaseId: envDatabaseId };
    return cachedFirestoreConfig;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    if (parsed.projectId && parsed.firestoreDatabaseId) {
      cachedFirestoreConfig = {
        projectId: parsed.projectId,
        databaseId: parsed.firestoreDatabaseId,
      };
      return cachedFirestoreConfig;
    }
  } catch {
    // ignore missing config
  }
  return null;
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string | number;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function decodeFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue ?? '';
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('integerValue' in value) return Number(value.integerValue ?? 0);
  if ('doubleValue' in value) return Number(value.doubleValue ?? 0);
  if ('timestampValue' in value) return value.timestampValue ?? undefined;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) {
    return (value.arrayValue?.values || []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in value) {
    return decodeFirestoreFields(value.mapValue?.fields);
  }
  return undefined;
}

function decodeFirestoreFields(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [key, val] of Object.entries(fields)) {
    const decoded = decodeFirestoreValue(val);
    if (decoded !== undefined) {
      out[key] = decoded;
    }
  }
  return out;
}

function extractDocId(name?: string): string {
  if (!name) return '';
  const idx = name.lastIndexOf('/');
  return idx >= 0 ? name.slice(idx + 1) : name;
}

async function fetchPublicFirestoreDoc(
  baseUrl: string,
  docPath: string
): Promise<{ ok: true; exists: boolean; data: Record<string, unknown> | null } | { ok: false }> {
  try {
    const resp = await fetch(`${baseUrl}/documents/${docPath}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    if (resp.status === 404) {
      return { ok: true, exists: false, data: null };
    }
    if (!resp.ok) {
      return { ok: false };
    }
    const doc = (await resp.json()) as FirestoreRestDoc;
    return {
      ok: true,
      exists: true,
      data: decodeFirestoreFields(doc.fields),
    };
  } catch {
    return { ok: false };
  }
}

async function fetchPublicFirestoreCollection(
  baseUrl: string,
  collectionId: string,
  maxDocs: number
): Promise<{ ok: true; items: Array<Record<string, unknown>> } | { ok: false }> {
  try {
    const resp = await fetch(`${baseUrl}/documents:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          limit: maxDocs,
        },
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) {
      return { ok: false };
    }
    const rows = (await resp.json()) as Array<{ document?: FirestoreRestDoc }>;
    const items: Array<Record<string, unknown>> = rows
      .filter((row): row is { document: FirestoreRestDoc } => Boolean(row.document?.fields))
      .map((row) => ({
        id: extractDocId(row.document.name),
        ...decodeFirestoreFields(row.document.fields),
      }));
    items.sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
    return { ok: true, items };
  } catch {
    return { ok: false };
  }
}

app.get('/api/portfolio', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const cfg = getPublicFirestoreConfig();
  if (!cfg) {
    res.status(500).json({ ok: false, error: 'پیکربندی دیتابیس یافت نشد.' });
    return;
  }

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.databaseId)}`;

  const [profileRes, projectsRes, skillsRes, expRes, eduRes, statsRes] = await Promise.all([
    fetchPublicFirestoreDoc(baseUrl, 'profile/main'),
    fetchPublicFirestoreCollection(baseUrl, 'projects', 30),
    fetchPublicFirestoreCollection(baseUrl, 'skills', 60),
    fetchPublicFirestoreCollection(baseUrl, 'experiences', 20),
    fetchPublicFirestoreCollection(baseUrl, 'education', 15),
    fetchPublicFirestoreDoc(baseUrl, 'stats/public'),
  ]);

  const failedKeys: string[] = [];
  if (!profileRes.ok) failedKeys.push('profile');
  if (!projectsRes.ok) failedKeys.push('projects');
  if (!skillsRes.ok) failedKeys.push('skills');
  if (!expRes.ok) failedKeys.push('experiences');
  if (!eduRes.ok) failedKeys.push('education');
  if (!statsRes.ok) failedKeys.push('stats');

  if (failedKeys.length === 6) {
    res.status(502).json({ ok: false, error: 'دریافت اطلاعات از دیتابیس ناموفق بود.' });
    return;
  }

  res.json({
    ok: true,
    hasProfile: profileRes.ok ? profileRes.exists : false,
    hasStats: statsRes.ok ? statsRes.exists : false,
    failedKeys,
    profile: profileRes.ok && profileRes.exists ? profileRes.data : null,
    projects: projectsRes.ok ? projectsRes.items : null,
    skills: skillsRes.ok ? skillsRes.items : null,
    experiences: expRes.ok ? expRes.items : null,
    education: eduRes.ok ? eduRes.items : null,
    stats: statsRes.ok && statsRes.exists ? statsRes.data : null,
    fetchedAt: new Date().toISOString(),
  });
});

app.get('/api/time', (_req: Request, res: Response) => {
  const now = new Date();
  const timeStr = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const dateStr = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  res.json({
    iso: now.toISOString(),
    timezone: 'Asia/Tehran',
    time: timeStr,
    date: dateStr,
  });
});

app.get('/api/github-stats', githubLimiter, async (req: Request, res: Response) => {
  const rawUsername = typeof req.query.username === 'string' ? req.query.username.trim() : '';
  const usernameSchema = z
    .string()
    .min(1)
    .max(39)
    .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/);

  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success || parsed.data.includes('--')) {
    res.status(400).json({ error: 'نام کاربری گیت‌هاب نامعتبر است.' });
    return;
  }

  const username = parsed.data.toLowerCase();
  const cached = githubCache.get(username);
  if (cached && Date.now() - cached.timestamp < GITHUB_CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    res.json({ ...cached.payload, cached: true });
    return;
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'HRN-Portfolio-Backend',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const userUrl = `https://api.github.com/users/${encodeURIComponent(username)}`;
    const reposUrl = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`;

    const [userResp, reposResp] = await Promise.all([
      fetch(userUrl, { headers, signal: AbortSignal.timeout(7000) }),
      fetch(reposUrl, { headers, signal: AbortSignal.timeout(7000) }),
    ]);

    if (userResp.status === 404) {
      res.status(404).json({ error: 'کاربر گیت‌هاب پیدا نشد.' });
      return;
    }

    if (!userResp.ok) {
      res.status(502).json({ error: 'دریافت اطلاعات از گیت‌هاب با خطا مواجه شد.' });
      return;
    }

    const userJson = (await userResp.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
      html_url: string;
      bio: string | null;
      public_repos: number;
      followers: number;
      following: number;
      created_at: string;
    };

    let totalStars = 0;
    let totalForks = 0;
    const langCounts = new Map<string, number>();
    let topRepos: Array<{
      name: string;
      description: string | null;
      html_url: string;
      stargazers_count: number;
      forks_count: number;
      language: string | null;
      updated_at: string;
    }> = [];

    if (reposResp.ok) {
      const repos = (await reposResp.json()) as Array<{
        name: string;
        description: string | null;
        html_url: string;
        stargazers_count: number;
        forks_count: number;
        language: string | null;
        updated_at: string;
        fork: boolean;
      }>;
      const nonForks = repos.filter((r) => !r.fork);
      for (const repo of nonForks) {
        totalStars += repo.stargazers_count || 0;
        totalForks += repo.forks_count || 0;
        if (repo.language) {
          langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
        }
      }
      topRepos = [...nonForks]
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 6)
        .map((r) => ({
          name: r.name,
          description: r.description,
          html_url: safeAllowedHttpsUrl(r.html_url, ['github.com']),
          stargazers_count: Math.max(0, Number(r.stargazers_count) || 0),
          forks_count: Math.max(0, Number(r.forks_count) || 0),
          language: r.language ? String(r.language).slice(0, 40) : null,
          updated_at: String(r.updated_at || ''),
        }));
    }

    const languages = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name: name.slice(0, 40), count }));

    const payload = {
      login: String(userJson.login || username),
      name: String(userJson.name || userJson.login || username).slice(0, 120),
      avatarUrl: safeAllowedHttpsUrl(userJson.avatar_url, ['avatars.githubusercontent.com']),
      profileUrl: safeAllowedHttpsUrl(userJson.html_url, ['github.com']),
      bio: userJson.bio ? String(userJson.bio).slice(0, 300) : null,
      publicRepos: Math.max(0, Number(userJson.public_repos) || 0),
      followers: Math.max(0, Number(userJson.followers) || 0),
      following: Math.max(0, Number(userJson.following) || 0),
      totalStars,
      totalForks,
      languages,
      topRepos,
      createdAt: String(userJson.created_at || ''),
      fetchedAt: new Date().toISOString(),
    };

    setGitHubCache(username, payload);
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    res.json({ ...payload, cached: false });
  } catch {
    res.status(502).json({ error: 'اتصال به سرور گیت‌هاب برقرار نشد.' });
  }
});

const contactValidationSchema = z.object({
  senderName: z.string().trim().min(2, 'نام باید حداقل ۲ کاراکتر باشد.').max(120),
  senderEmail: z.string().trim().email('ایمیل واردشده معتبر نیست.').max(160),
  subject: z.string().trim().min(2, 'موضوع پیام باید حداقل ۲ کاراکتر باشد.').max(180),
  body: z.string().trim().min(5, 'متن پیام باید حداقل ۵ کاراکتر باشد.').max(3000),
  website: z.string().max(200).optional(), // honeypot
});

app.post('/api/contact/validate', strictLimiter, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const parsed = contactValidationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'اطلاعات فرم نامعتبر است.',
    });
    return;
  }

  // Honeypot check: reject automated bot submissions
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    res.status(400).json({ ok: false, error: 'درخواست نامعتبر است.' });
    return;
  }

  // Strip control characters except newlines in message body
  const stripCtl = (s: string, keepNewline = false) =>
    keepNewline
      ? s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim()
      : s.replace(/[\x00-\x1F\x7F]/g, '').trim();

  res.json({
    ok: true,
    sanitized: {
      senderName: stripCtl(parsed.data.senderName),
      senderEmail: stripCtl(parsed.data.senderEmail).toLowerCase(),
      subject: stripCtl(parsed.data.subject),
      body: stripCtl(parsed.data.body, true),
    },
  });
});

const resumePayloadSchema = z.object({
  profile: z.object({
    displayName: z.string().max(120),
    handle: z.string().max(60),
    role: z.string().max(120),
    shortBio: z.string().max(1200),
    email: z.string().max(160),
    location: z.string().max(120).optional(),
    githubUsername: z.string().max(60).optional(),
    linkedinUrl: z.string().max(300).optional(),
  }),
  skills: z
    .array(
      z.object({
        name: z.string().max(80),
        category: z.string().max(40),
        proficiency: z.number().min(1).max(100),
      })
    )
    .max(60),
  experiences: z
    .array(
      z.object({
        role: z.string().max(120),
        company: z.string().max(120),
        period: z.string().max(80),
        description: z.string().max(1200),
        highlights: z.array(z.string().max(300)).max(10),
      })
    )
    .max(20),
  education: z
    .array(
      z.object({
        degree: z.string().max(140),
        institution: z.string().max(140),
        field: z.string().max(120).optional(),
        period: z.string().max(80),
      })
    )
    .max(15),
  projects: z
    .array(
      z.object({
        title: z.string().max(120),
        summary: z.string().max(300),
        year: z.string().max(12),
        techStack: z.array(z.string().max(50)).max(12),
        liveUrl: z.string().max(400).optional(),
      })
    )
    .max(20),
});

app.post('/api/resume/download', strictLimiter, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const parsed = resumePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'اطلاعات رزومه نامعتبر است.' });
    return;
  }

  const { profile, skills, experiences, education, projects } = parsed.data;
  const safeHandle = profile.handle.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'hrn';

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none';" />
<title>رزومه - ${escapeHtml(profile.displayName)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700&display=swap');
  body { font-family: 'Vazirmatn', system-ui, sans-serif; color: #18181b; background: #ffffff; max-width: 820px; margin: 0 auto; padding: 40px 28px; line-height: 1.75; }
  header { border-bottom: 2px solid #18181b; padding-bottom: 18px; margin-bottom: 28px; }
  h1 { margin: 0; font-size: 28px; }
  .role { color: #6d28d9; font-weight: 600; margin-top: 4px; }
  .meta { color: #52525b; font-size: 13px; margin-top: 10px; }
  h2 { font-size: 16px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; margin-top: 28px; margin-bottom: 14px; color: #09090b; }
  .item { margin-bottom: 16px; }
  .item-title { font-weight: 700; font-size: 15px; }
  .item-sub { color: #52525b; font-size: 13px; }
  ul { margin: 6px 0 0; padding-right: 18px; }
  .skills { font-size: 13px; color: #27272a; }
  @media print { body { padding: 16px; } }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(profile.displayName)}</h1>
    <div class="role">${escapeHtml(profile.role)}</div>
    <div class="meta">
      ${escapeHtml(profile.email)}
      ${profile.location ? ` · ${escapeHtml(profile.location)}` : ''}
      ${profile.githubUsername ? ` · github.com/${escapeHtml(profile.githubUsername)}` : ''}
    </div>
  </header>
  <section>
    <h2>درباره من</h2>
    <p>${escapeHtml(profile.shortBio)}</p>
  </section>
  <section>
    <h2>سوابق کاری</h2>
    ${experiences
      .map(
        (exp) => `<div class="item">
      <div class="item-title">${escapeHtml(exp.role)} — ${escapeHtml(exp.company)}</div>
      <div class="item-sub">${escapeHtml(exp.period)}</div>
      <p>${escapeHtml(exp.description)}</p>
      ${exp.highlights.length ? `<ul>${exp.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
    </div>`
      )
      .join('')}
  </section>
  <section>
    <h2>پروژه‌های منتخب</h2>
    ${projects
      .map(
        (p) => `<div class="item">
      <div class="item-title">${escapeHtml(p.title)} (${escapeHtml(p.year)})</div>
      <div class="item-sub">${escapeHtml(p.techStack.join(' · '))}</div>
      <p>${escapeHtml(p.summary)}${safeExternalUrl(p.liveUrl || '') ? ` — <a href="${safeExternalUrl(p.liveUrl || '')}" target="_blank" rel="noopener noreferrer">مشاهده</a>` : ''}</p>
    </div>`
      )
      .join('')}
  </section>
  <section>
    <h2>مهارت‌ها و ابزارها</h2>
    <p class="skills">${escapeHtml(skills.map((s) => s.name).join(' · '))}</p>
  </section>
  <section>
    <h2>تحصیلات</h2>
    ${education
      .map(
        (ed) => `<div class="item">
      <div class="item-title">${escapeHtml(ed.degree)}${ed.field ? ` — ${escapeHtml(ed.field)}` : ''}</div>
      <div class="item-sub">${escapeHtml(ed.institution)} · ${escapeHtml(ed.period)}</div>
    </div>`
      )
      .join('')}
  </section>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="resume-${safeHandle}.html"`);
  res.send(html);
});

// Unknown API route JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'مسیر API یافت نشد.' });
});

// Safe Express error handler (prevents leaking stack traces or internal errors)
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'بدنه JSON ارسالی نامعتبر است.' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'حجم داده‌ی ارسالی بیش از حد مجاز است.' });
    return;
  }
  res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
    error: 'خطای داخلی سرور رخ داد.',
  });
});

export default app;
