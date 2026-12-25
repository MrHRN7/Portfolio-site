import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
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
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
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

export async function loadPortfolioContent(): Promise<{
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  stats: PublicStatsData;
  seeded: boolean;
}> {
  const [profileSnap, projectsSnap, skillsSnap, expSnap, eduSnap, statsSnap] = await Promise.all([
    getDoc(doc(db, 'profile', 'main')).catch(() => null),
    getDocs(query(collection(db, 'projects'), orderBy('sortOrder', 'asc'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'skills'), orderBy('sortOrder', 'asc'), limit(60))).catch(() => null),
    getDocs(query(collection(db, 'experiences'), orderBy('sortOrder', 'asc'), limit(20))).catch(() => null),
    getDocs(query(collection(db, 'education'), orderBy('sortOrder', 'asc'), limit(15))).catch(() => null),
    getDoc(doc(db, 'stats', 'public')).catch(() => null),
  ]);

  const hasProfile = Boolean(profileSnap && profileSnap.exists());

  const profile: ProfileData = hasProfile
    ? {
        ...(profileSnap!.data() as ProfileData),
        updatedAt: formatTimestamp(profileSnap!.data()?.updatedAt),
      }
    : DEFAULT_PROFILE;

  const projects: ProjectItem[] =
    projectsSnap && !projectsSnap.empty
      ? projectsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProjectItem, 'id'>),
          updatedAt: formatTimestamp(d.data()?.updatedAt),
        }))
      : DEFAULT_PROJECTS;

  const skills: SkillItem[] =
    skillsSnap && !skillsSnap.empty
      ? skillsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SkillItem, 'id'>),
        }))
      : DEFAULT_SKILLS;

  const experiences: ExperienceItem[] =
    expSnap && !expSnap.empty
      ? expSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExperienceItem, 'id'>),
        }))
      : DEFAULT_EXPERIENCES;

  const education: EducationItem[] =
    eduSnap && !eduSnap.empty
      ? eduSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EducationItem, 'id'>),
        }))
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
      githubUsername: (profile.githubUsername || '').trim().replace(/[^a-zA-Z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 39),
      linkedinUrl: sanitizeExternalUrl(profile.linkedinUrl).slice(0, 300),
      telegramUrl: sanitizeExternalUrl(profile.telegramUrl).slice(0, 300),
      resumeUrl: sanitizeExternalUrl(profile.resumeUrl).slice(0, 400),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'profile', 'main'), payload);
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
    await setDoc(doc(db, 'projects', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProject(id: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSkill(skill: SkillItem): Promise<string> {
  const id = sanitizeId(skill.id || skill.name, 'sk');
  const path = `skills/${id}`;
  try {
    await setDoc(doc(db, 'skills', id), {
      name: skill.name.trim().slice(0, 80),
      category: skill.category,
      proficiency: Math.max(1, Math.min(100, Number(skill.proficiency) || 80)),
      note: (skill.note || '').trim().slice(0, 160),
      sortOrder: Math.max(0, Math.min(10000, Number(skill.sortOrder) || 0)),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSkill(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'skills', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `skills/${id}`);
  }
}

export async function saveExperience(item: ExperienceItem): Promise<string> {
  const id = sanitizeId(item.id || `${item.company}-${item.role}`, 'exp');
  try {
    await setDoc(doc(db, 'experiences', id), {
      role: item.role.trim().slice(0, 120),
      company: item.company.trim().slice(0, 120),
      period: item.period.trim().slice(0, 80),
      location: (item.location || '').trim().slice(0, 120),
      description: item.description.trim().slice(0, 1200),
      highlights: item.highlights.map((h) => h.trim().slice(0, 300)).filter(Boolean).slice(0, 10),
      current: Boolean(item.current),
      sortOrder: Math.max(0, Math.min(10000, Number(item.sortOrder) || 0)),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `experiences/${id}`);
  }
}

export async function deleteExperience(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'experiences', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `experiences/${id}`);
  }
}

export async function saveEducation(item: EducationItem): Promise<string> {
  const id = sanitizeId(item.id || `${item.degree}-${item.institution}`, 'edu');
  try {
    await setDoc(doc(db, 'education', id), {
      degree: item.degree.trim().slice(0, 140),
      institution: item.institution.trim().slice(0, 140),
      field: (item.field || '').trim().slice(0, 120),
      period: item.period.trim().slice(0, 80),
      description: (item.description || '').trim().slice(0, 800),
      sortOrder: Math.max(0, Math.min(10000, Number(item.sortOrder) || 0)),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `education/${id}`);
  }
}

export async function deleteEducation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'education', id));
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
    await setDoc(doc(db, 'messages', id), {
      senderName: data.sanitized.senderName,
      senderEmail: data.sanitized.senderEmail,
      subject: data.sanitized.subject,
      body: data.sanitized.body,
      status: 'unread',
      createdAt: serverTimestamp(),
    });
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
    await updateDoc(doc(db, 'messages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `messages/${id}`);
  }
}

export async function deleteMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
  }
}

export async function seedDatabaseWithDefaults(): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'profile', 'main'), {
      ...DEFAULT_PROFILE,
      updatedAt: serverTimestamp(),
    });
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
    await batch.commit();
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
