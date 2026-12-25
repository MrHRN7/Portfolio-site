export type PageId =
  | 'home'
  | 'about'
  | 'projects'
  | 'skills'
  | 'experience'
  | 'education'
  | 'contact'
  | 'stats'
  | 'admin';

export interface ProfileData {
  displayName: string;
  handle: string;
  role: string;
  headline: string;
  shortBio: string;
  aboutParagraphs: string[];
  email: string;
  location?: string;
  githubUsername?: string;
  linkedinUrl?: string;
  telegramUrl?: string;
  resumeUrl?: string;
  updatedAt?: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  techStack: string[];
  imageUrl?: string;
  liveUrl?: string;
  repoUrl?: string;
  year: string;
  featured: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export type SkillCategory = 'frontend' | 'backend' | 'database' | 'devops' | 'tools';

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: number;
  note?: string;
  sortOrder: number;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  location?: string;
  description: string;
  highlights: string[];
  current: boolean;
  sortOrder: number;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  field?: string;
  period: string;
  description?: string;
  sortOrder: number;
}

export type MessageStatus = 'unread' | 'read' | 'archived';

export interface MessageItem {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  status: MessageStatus;
  createdAt?: string;
}

export interface PublicStatsData {
  totalVisits: number;
  profileLikes: number;
  resumeDownloads: number;
  updatedAt?: string;
}

export interface GitHubStatsResponse {
  login: string;
  name: string;
  avatarUrl: string;
  profileUrl: string;
  bio: string | null;
  publicRepos: number;
  followers: number;
  following: number;
  totalStars: number;
  totalForks: number;
  languages: Array<{ name: string; count: number }>;
  topRepos: Array<{
    name: string;
    description: string | null;
    html_url: string;
    stargazers_count: number;
    forks_count: number;
    language: string | null;
    updated_at: string;
  }>;
  createdAt: string;
  fetchedAt: string;
  cached?: boolean;
}
