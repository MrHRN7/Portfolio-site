import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Query,
} from 'firebase/firestore';
import {
  DEFAULT_EDUCATION,
  DEFAULT_EXPERIENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_SKILLS,
  DEFAULT_STATS,
} from '../data/defaultContent';
import type {
  EducationItem,
  ExperienceItem,
  GitHubStatsResponse,
  MessageItem,
  MessageStatus,
  ProfileData,
  ProjectItem,
  PublicStatsData,
  SkillItem,
} from '../types/portfolio';
import { OperationType, db, handleFirestoreError } from './firebase';

function formatTimestamp(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return undefined;
}

export function sanitizeUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) return '';
  if (trimmed.startsWith('/')) {
    // Allow strictly single-slash local asset paths without // or ..
    if (trimmed.startsWith('//') || trimmed.includes('..')) return '';
    return /^\/[a-zA-Z0-9][a-zA-Z0-9._/\-]*$/.test(trimmed) ? trimmed : '';
  }
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) return '';
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isValidEmailAddress(email?: string): boolean {
  const trimmed = (email || '').trim();
  if (trimmed.length < 3 || trimmed.length > 160 || /[\r\n\t]/.test(trimmed)) return false;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

export function sanitizeId(input: string, fallback = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || `${fallback}-${Date.now().toString(36)}`;
}

export interface LoadedPortfolioContent {
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  stats: PublicStatsData;
  seeded: boolean;
  hasStats: boolean;
  hadError: boolean;
  failedKeys: string[];
}

const PORTFOLIO_CACHE_KEY = 'hrn-portfolio-cache-v1';

export interface CachedPortfolioSnapshot {
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  stats: PublicStatsData;
  seeded: boolean;
  hasStats: boolean;
  cachedAt: number;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function readCachedPortfolioSnapshot(): CachedPortfolioSnapshot | null {
  try {
    const raw = localStorage.getItem(PORTFOLIO_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;

    const profile = parsed.profile;
    const stats = parsed.stats;
    if (
      !isPlainObject(profile) ||
      typeof profile.displayName !== 'string' ||
      !profile.displayName ||
      typeof profile.handle !== 'string' ||
      !profile.handle ||
      typeof profile.headline !== 'string' ||
      typeof profile.shortBio !== 'string' ||
      typeof profile.email !== 'string' ||
      !Array.isArray(profile.aboutParagraphs)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    if (
      !Array.isArray(parsed.projects) ||
      !Array.isArray(parsed.skills) ||
      !Array.isArray(parsed.experiences) ||
      !Array.isArray(parsed.education)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    if (
      !isPlainObject(stats) ||
      typeof stats.totalVisits !== 'number' ||
      !Number.isFinite(stats.totalVisits) ||
      typeof stats.profileLikes !== 'number' ||
      !Number.isFinite(stats.profileLikes) ||
      typeof stats.resumeDownloads !== 'number' ||
      !Number.isFinite(stats.resumeDownloads)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    return {
      profile: profile as unknown as ProfileData,
      projects: parsed.projects as ProjectItem[],
      skills: parsed.skills as SkillItem[],
      experiences: parsed.experiences as ExperienceItem[],
      education: parsed.education as EducationItem[],
      stats: stats as unknown as PublicStatsData,
      seeded: Boolean(parsed.seeded),
      hasStats: Boolean(parsed.hasStats),
      cachedAt: typeof parsed.cachedAt === 'number' ? parsed.cachedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writeCachedPortfolioSnapshot(data: LoadedPortfolioContent): void {
  try {
    const failed = new Set(data.failedKeys);
    const prev = readCachedPortfolioSnapshot();
    if (!prev && failed.size === 6) return;

    const snapshot: CachedPortfolioSnapshot = {
      profile: !failed.has('profile') ? data.profile : prev?.profile ?? data.profile,
      projects: !failed.has('projects') ? data.projects : prev?.projects ?? data.projects,
      skills: !failed.has('skills') ? data.skills : prev?.skills ?? data.skills,
      experiences: !failed.has('experiences')
        ? data.experiences
        : prev?.experiences ?? data.experiences,
      education: !failed.has('education') ? data.education : prev?.education ?? data.education,
      stats: !failed.has('stats') ? data.stats : prev?.stats ?? data.stats,
      seeded: !failed.has('profile') ? data.seeded : prev?.seeded ?? data.seeded,
      hasStats: !failed.has('stats') ? data.hasStats : prev?.hasStats ?? data.hasStats,
      cachedAt: Date.now(),
    };

    localStorage.setItem(PORTFOLIO_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

interface PortfolioApiResponse {
  ok?: boolean;
  hasProfile?: boolean;
  hasStats?: boolean;
  failedKeys?: string[];
  profile?: ProfileData | null;
  projects?: ProjectItem[] | null;
  skills?: SkillItem[] | null;
  experiences?: ExperienceItem[] | null;
  education?: EducationItem[] | null;
  stats?: PublicStatsData | null;
}

async function withWriteTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('write-timeout: firestore write did not receive server confirmation'));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchPortfolioFromServerProxy(): Promise<PortfolioApiResponse | null> {
  try {
    const resp = await fetch(`/api/portfolio?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as PortfolioApiResponse;
    return json?.ok ? json : null;
  } catch {
    return null;
  }
}

export async function loadPortfolioContent(options?: {
  forceServer?: boolean;
}): Promise<LoadedPortfolioContent> {
  const forceServer = Boolean(options?.forceServer);

  // 1) Primary path: same-origin Express/Vercel proxy (/api/portfolio).
  // Bypasses Opera/Brave tracker blockers, flaky WebChannel, and regional blocks on firestore.googleapis.com.
  const proxyData = await fetchPortfolioFromServerProxy();
  if (proxyData) {
    const proxyFailed = new Set(proxyData.failedKeys || []);
    const hasProfile = Boolean(proxyData.hasProfile && proxyData.profile);
    const hasStats = Boolean(proxyData.hasStats && proxyData.stats);
    const isFullySeeded = Boolean(hasProfile && hasStats);

    const profile: ProfileData = hasProfile
      ? {
          ...proxyData.profile!,
          aboutParagraphs:
            Array.isArray(proxyData.profile!.aboutParagraphs) &&
            proxyData.profile!.aboutParagraphs.length > 0
              ? proxyData.profile!.aboutParagraphs
              : DEFAULT_PROFILE.aboutParagraphs,
          updatedAt: formatTimestamp(proxyData.profile!.updatedAt),
        }
      : DEFAULT_PROFILE;

    const projects: ProjectItem[] = Array.isArray(proxyData.projects)
      ? proxyData.projects.length > 0
        ? proxyData.projects.map((p) => ({
            ...p,
            techStack: Array.isArray(p.techStack) ? p.techStack : ['Web'],
            updatedAt: formatTimestamp(p.updatedAt),
          }))
        : isFullySeeded
          ? []
          : DEFAULT_PROJECTS
      : DEFAULT_PROJECTS;

    const skills: SkillItem[] = Array.isArray(proxyData.skills)
      ? proxyData.skills.length > 0
        ? proxyData.skills
        : isFullySeeded
          ? []
          : DEFAULT_SKILLS
      : DEFAULT_SKILLS;

    const experiences: ExperienceItem[] = Array.isArray(proxyData.experiences)
      ? proxyData.experiences.length > 0
        ? proxyData.experiences
        : isFullySeeded
          ? []
          : DEFAULT_EXPERIENCES
      : DEFAULT_EXPERIENCES;

    const education: EducationItem[] = Array.isArray(proxyData.education)
      ? proxyData.education.length > 0
        ? proxyData.education
        : isFullySeeded
          ? []
          : DEFAULT_EDUCATION
      : DEFAULT_EDUCATION;

    const stats: PublicStatsData = hasStats
      ? {
          totalVisits: Number(proxyData.stats!.totalVisits || 0),
          profileLikes: Number(proxyData.stats!.profileLikes || 0),
          resumeDownloads: Number(proxyData.stats!.resumeDownloads || 0),
          updatedAt: formatTimestamp(proxyData.stats!.updatedAt),
        }
      : DEFAULT_STATS;

    if (proxyFailed.size === 0 || !forceServer) {
      return {
        profile,
        projects,
        skills,
        experiences,
        education,
        stats,
        seeded: hasProfile,
        hasStats,
        hadError: proxyFailed.size > 0,
        failedKeys: Array.from(proxyFailed),
      };
    }
  }

  // 2) Fallback path: direct Firebase Web SDK (used if proxy is unreachable or partially failed)
  const readDocSafe = async (ref: DocumentReference<DocumentData>) => {
    if (forceServer) {
      try {
        return await getDocFromServer(ref);
      } catch {
        // Fallback to standard read if momentarily offline
        return await getDoc(ref);
      }
    }
    return await getDoc(ref);
  };

  const readQuerySafe = async (q: Query<DocumentData>) => {
    if (forceServer) {
      try {
        return await getDocsFromServer(q);
      } catch {
        return await getDocs(q);
      }
    }
    return await getDocs(q);
  };

  const withRetry = async <T,>(fn: () => Promise<T>, label: string): Promise<{ ok: true; value: T } | { ok: false; label: string }> => {
    try {
      return { ok: true, value: await fn() };
    } catch {
      // Single retry with brief delay handles flaky mobile/proxy handshakes
      await new Promise((r) => setTimeout(r, 700));
      try {
        return { ok: true, value: await fn() };
      } catch (err) {
        console.warn(`Firestore load failed for ${label}:`, err);
        return { ok: false, label };
      }
    }
  };

  const [profileRes, projectsRes, skillsRes, expRes, eduRes, statsRes] = await Promise.all([
    withRetry(() => readDocSafe(doc(db, 'profile', 'main')), 'profile'),
    withRetry(() => readQuerySafe(query(collection(db, 'projects'), orderBy('sortOrder', 'asc'), limit(30))), 'projects'),
    withRetry(() => readQuerySafe(query(collection(db, 'skills'), orderBy('sortOrder', 'asc'), limit(60))), 'skills'),
    withRetry(() => readQuerySafe(query(collection(db, 'experiences'), orderBy('sortOrder', 'asc'), limit(20))), 'experiences'),
    withRetry(() => readQuerySafe(query(collection(db, 'education'), orderBy('sortOrder', 'asc'), limit(15))), 'education'),
    withRetry(() => readDocSafe(doc(db, 'stats', 'public')), 'stats'),
  ]);

  const failedKeys = [profileRes, projectsRes, skillsRes, expRes, eduRes, statsRes]
    .filter((r): r is { ok: false; label: string } => !r.ok)
    .map((r) => r.label);

  const profileSnap = profileRes.ok ? profileRes.value : null;
  const projectsSnap = projectsRes.ok ? projectsRes.value : null;
  const skillsSnap = skillsRes.ok ? skillsRes.value : null;
  const expSnap = expRes.ok ? expRes.value : null;
  const eduSnap = eduRes.ok ? eduRes.value : null;
  const statsSnap = statsRes.ok ? statsRes.value : null;

  const hasProfile = Boolean(profileSnap && profileSnap.exists());
  const isFullySeeded = Boolean(hasProfile && statsSnap && statsSnap.exists());

  const profile: ProfileData = hasProfile
    ? {
        ...(profileSnap!.data() as ProfileData),
        updatedAt: formatTimestamp(profileSnap!.data()?.updatedAt),
      }
    : DEFAULT_PROFILE;

  const projects: ProjectItem[] = projectsSnap
    ? !projectsSnap.empty
      ? projectsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProjectItem, 'id'>),
          updatedAt: formatTimestamp(d.data()?.updatedAt),
        }))
      : isFullySeeded
        ? []
        : DEFAULT_PROJECTS
    : DEFAULT_PROJECTS;

  const skills: SkillItem[] = skillsSnap
    ? !skillsSnap.empty
      ? skillsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SkillItem, 'id'>),
        }))
      : isFullySeeded
        ? []
        : DEFAULT_SKILLS
    : DEFAULT_SKILLS;

  const experiences: ExperienceItem[] = expSnap
    ? !expSnap.empty
      ? expSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExperienceItem, 'id'>),
        }))
      : isFullySeeded
        ? []
        : DEFAULT_EXPERIENCES
    : DEFAULT_EXPERIENCES;

  const education: EducationItem[] = eduSnap
    ? !eduSnap.empty
      ? eduSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EducationItem, 'id'>),
        }))
      : isFullySeeded
        ? []
        : DEFAULT_EDUCATION
    : DEFAULT_EDUCATION;

  const stats: PublicStatsData =
    statsSnap && statsSnap.exists()
      ? {
          totalVisits: Number(statsSnap.data()?.totalVisits || 0),
          profileLikes: Number(statsSnap.data()?.profileLikes || 0),
          resumeDownloads: Number(statsSnap.data()?.resumeDownloads || 0),
          updatedAt: formatTimestamp(statsSnap.data()?.updatedAt),
        }
      : DEFAULT_STATS;

  return {
    profile,
    projects,
    skills,
    experiences,
    education,
    stats,
    seeded: hasProfile,
    hasStats: Boolean(statsSnap && statsSnap.exists()),
    hadError: failedKeys.length > 0,
    failedKeys,
  };
}

export async function incrementPublicStat(
  field: 'totalVisits' | 'profileLikes' | 'resumeDownloads'
): Promise<boolean> {
  try {
    const ref = doc(db, 'stats', 'public');
    await updateDoc(ref, {
      [field]: increment(1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function saveProfile(profile: ProfileData): Promise<void> {
  const path = 'profile/main';
  try {
    const payload = {
      displayName: profile.displayName.trim().slice(0, 120),
      handle: profile.handle.trim().slice(0, 60),
      role: profile.role.trim().slice(0, 120),
      headline: profile.headline.trim().slice(0, 200),
      shortBio: profile.shortBio.trim().slice(0, 1200),
      aboutParagraphs: (() => {
        const cleaned = profile.aboutParagraphs
          .map((p) => p.trim().slice(0, 1500))
          .filter(Boolean)
          .slice(0, 10);
        return cleaned.length > 0 ? cleaned : [profile.shortBio.trim().slice(0, 1200)];
      })(),
      email: profile.email.trim().toLowerCase().slice(0, 160),
      location: (profile.location || '').trim().slice(0, 120),
      githubUsername: (profile.githubUsername || '')
        .trim()
        .replace(/[^a-zA-Z0-9-]/g, '')
        .slice(0, 39)
        .replace(/^-+|-+$/g, ''),
      linkedinUrl: sanitizeExternalUrl(profile.linkedinUrl).slice(0, 300),
      telegramUrl: sanitizeExternalUrl(profile.telegramUrl).slice(0, 300),
      resumeUrl: sanitizeExternalUrl(profile.resumeUrl).slice(0, 400),
      updatedAt: serverTimestamp(),
    };
    await withWriteTimeout(setDoc(doc(db, 'profile', 'main'), payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProject(project: ProjectItem): Promise<string> {
  const id = sanitizeId(project.id || project.slug, 'proj');
  const path = `projects/${id}`;
  try {
    const payload = {
      title: project.title.trim().slice(0, 120),
      slug: sanitizeId(project.slug || id, 'project').slice(0, 80),
      summary: project.summary.trim().slice(0, 300),
      description: project.description.trim().slice(0, 2500),
      category: project.category.trim().slice(0, 60),
      techStack: (() => {
        const cleaned = project.techStack.map((t) => t.trim().slice(0, 50)).filter(Boolean).slice(0, 12);
        return cleaned.length > 0 ? cleaned : ['Web'];
      })(),
      imageUrl: sanitizeUrl(project.imageUrl).slice(0, 500),
      liveUrl: sanitizeExternalUrl(project.liveUrl).slice(0, 400),
      repoUrl: sanitizeExternalUrl(project.repoUrl).slice(0, 400),
      year: project.year.trim().slice(0, 12),
      featured: Boolean(project.featured),
      sortOrder: Math.max(0, Math.min(10000, Number(project.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    };
    await withWriteTimeout(setDoc(doc(db, 'projects', id), payload));
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProject(id: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'projects', id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSkill(skill: SkillItem): Promise<string> {
  const id = sanitizeId(skill.id || skill.name, 'sk');
  const path = `skills/${id}`;
  try {
    await withWriteTimeout(
      setDoc(doc(db, 'skills', id), {
        name: skill.name.trim().slice(0, 80),
        category: skill.category,
        proficiency: Math.max(1, Math.min(100, Number(skill.proficiency) || 80)),
        note: (skill.note || '').trim().slice(0, 160),
        sortOrder: Math.max(0, Math.min(10000, Number(skill.sortOrder) || 0)),
      })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSkill(id: string): Promise<void> {
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'skills', id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `skills/${id}`);
  }
}

export async function saveExperience(item: ExperienceItem): Promise<string> {
  const id = sanitizeId(item.id || `${item.company}-${item.role}`, 'exp');
  try {
    await withWriteTimeout(
      setDoc(doc(db, 'experiences', id), {
        role: item.role.trim().slice(0, 120),
        company: item.company.trim().slice(0, 120),
        period: item.period.trim().slice(0, 80),
        location: (item.location || '').trim().slice(0, 120),
        description: item.description.trim().slice(0, 1200),
        highlights: item.highlights.map((h) => h.trim().slice(0, 300)).filter(Boolean).slice(0, 10),
        current: Boolean(item.current),
        sortOrder: Math.max(0, Math.min(10000, Number(item.sortOrder) || 0)),
      })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `experiences/${id}`);
  }
}

export async function deleteExperience(id: string): Promise<void> {
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'experiences', id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `experiences/${id}`);
  }
}

export async function saveEducation(item: EducationItem): Promise<string> {
  const id = sanitizeId(item.id || `${item.degree}-${item.institution}`, 'edu');
  try {
    await withWriteTimeout(
      setDoc(doc(db, 'education', id), {
        degree: item.degree.trim().slice(0, 140),
        institution: item.institution.trim().slice(0, 140),
        field: (item.field || '').trim().slice(0, 120),
        period: item.period.trim().slice(0, 80),
        description: (item.description || '').trim().slice(0, 800),
        sortOrder: Math.max(0, Math.min(10000, Number(item.sortOrder) || 0)),
      })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `education/${id}`);
  }
}

export async function deleteEducation(id: string): Promise<void> {
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'education', id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `education/${id}`);
  }
}

export async function submitContactMessage(input: {
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  website?: string;
}): Promise<string> {
  // Server-side validation & spam check first
  const resp = await fetch('/api/contact/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await resp.json()) as {
    ok?: boolean;
    error?: string;
    sanitized?: { senderName: string; senderEmail: string; subject: string; body: string };
  };

  if (!resp.ok || !data.ok || !data.sanitized) {
    throw new Error(data.error || 'خطا در اعتبارسنجی پیام.');
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 10);
  const id = `msg-${Date.now().toString(36)}-${randomPart}`;
  try {
    await withWriteTimeout(
      setDoc(doc(db, 'messages', id), {
        senderName: data.sanitized.senderName,
        senderEmail: data.sanitized.senderEmail,
        subject: data.sanitized.subject,
        body: data.sanitized.body,
        status: 'unread',
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
  }
}

export async function fetchAdminMessages(): Promise<MessageItem[]> {
  try {
    const q = query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MessageItem, 'id'>),
      createdAt: formatTimestamp(d.data()?.createdAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }
}

export async function updateMessageStatus(id: string, status: MessageStatus): Promise<void> {
  try {
    await withWriteTimeout(updateDoc(doc(db, 'messages', id), { status }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `messages/${id}`);
  }
}

export async function deleteMessage(id: string): Promise<void> {
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'messages', id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
  }
}

export async function seedDatabaseWithDefaults(): Promise<void> {
  try {
    const existingProfile = await getDoc(doc(db, 'profile', 'main')).catch(() => null);
    const batch = writeBatch(db);
    if (!existingProfile || !existingProfile.exists()) {
      batch.set(doc(db, 'profile', 'main'), {
        ...DEFAULT_PROFILE,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'stats', 'public'), {
      totalVisits: 1,
      profileLikes: 0,
      resumeDownloads: 0,
      updatedAt: serverTimestamp(),
    });
    for (const p of DEFAULT_PROJECTS) {
      const { id, ...rest } = p;
      batch.set(doc(db, 'projects', id), {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    }
    for (const s of DEFAULT_SKILLS) {
      const { id, ...rest } = s;
      batch.set(doc(db, 'skills', id), rest);
    }
    for (const exp of DEFAULT_EXPERIENCES) {
      const { id, ...rest } = exp;
      batch.set(doc(db, 'experiences', id), rest);
    }
    for (const ed of DEFAULT_EDUCATION) {
      const { id, ...rest } = ed;
      batch.set(doc(db, 'education', id), rest);
    }
    await withWriteTimeout(batch.commit());
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}

export async function fetchGitHubStats(username: string): Promise<GitHubStatsResponse> {
  const clean = username.trim().replace(/[^a-zA-Z0-9-]/g, '');
  if (!clean) {
    throw new Error('نام کاربری گیت‌هاب تنظیم نشده است.');
  }
  const resp = await fetch(`/api/github-stats?username=${encodeURIComponent(clean)}`);
  const json = (await resp.json()) as GitHubStatsResponse & { error?: string };
  if (!resp.ok) {
    throw new Error(json.error || 'خطا در دریافت آمار گیت‌هاب.');
  }
  return json;
}

export async function downloadResumeFromServer(payload: {
  profile: ProfileData;
  skills: SkillItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
}): Promise<void> {
  const resp = await fetch('/api/resume/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profile: {
        displayName: payload.profile.displayName,
        handle: payload.profile.handle,
        role: payload.profile.role,
        shortBio: payload.profile.shortBio,
        email: payload.profile.email,
        location: payload.profile.location || '',
        githubUsername: payload.profile.githubUsername || '',
        linkedinUrl: payload.profile.linkedinUrl || '',
      },
      skills: payload.skills.map((s) => ({
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
      })),
      experiences: payload.experiences.map((e) => ({
        role: e.role,
        company: e.company,
        period: e.period,
        description: e.description,
        highlights: e.highlights,
      })),
      education: payload.education.map((ed) => ({
        degree: ed.degree,
        institution: ed.institution,
        field: ed.field || '',
        period: ed.period,
      })),
      projects: payload.projects.map((p) => ({
        title: p.title,
        summary: p.summary,
        year: p.year,
        techStack: p.techStack,
        liveUrl: p.liveUrl || '',
      })),
    }),
  });

  if (!resp.ok) {
    throw new Error('ساخت فایل رزومه ناموفق بود.');
  }

  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `resume-${sanitizeId(payload.profile.handle, 'hrn')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
