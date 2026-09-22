import type { SettingsSection, SpeechAct } from '../types/api';

export type AppRoute = {
  view: 'chat' | 'settings' | 'admin';
  mode: 'learning' | 'assessment';
  sessionId: string | null;
  settingsSection: SettingsSection;
  isNewChat?: boolean;
};

export const SETTINGS_SLUG_MAP: Record<SettingsSection, string> = {
  profile: 'student-profile',
  ai: 'ai-engine',
  preferences: 'preferences-audio',
  research: 'research-datasets',
  system: 'system-diagnostics',
};

export const SLUG_TO_SETTINGS_MAP: Record<string, SettingsSection> = {
  'student-profile': 'profile',
  'profile': 'profile',
  'ai-engine': 'ai',
  'ai-pragmatics-engine': 'ai',
  'ai': 'ai',
  'preferences-audio': 'preferences',
  'preferences': 'preferences',
  'research-datasets': 'research',
  'research': 'research',
  'system-diagnostics': 'system',
  'system': 'system',
};

/**
 * Parses any URL pathname into an AppRoute state.
 */
export function parsePath(pathname: string): AppRoute {
  const normalized = pathname.trim().replace(/\/+$/, '') || '/';

  // 1. Admin Research Data paths: /admin, /admin/research-data, /admin/data
  if (
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized === '/research-data'
  ) {
    return {
      view: 'admin',
      mode: 'assessment',
      sessionId: null,
      settingsSection: 'research',
    };
  }

  // 2. Settings paths: /settings or /settings/:sectionSlug
  if (normalized === '/settings' || normalized.startsWith('/settings/')) {
    const parts = normalized.split('/').filter(Boolean);
    const slug = parts[1] || 'student-profile';
    const settingsSection = SLUG_TO_SETTINGS_MAP[slug] || 'profile';
    return {
      view: 'settings',
      mode: 'learning',
      sessionId: null,
      settingsSection,
    };
  }

  // 2. New chat paths: /new-chat, /chats/new, /chats/:mode/new
  if (
    normalized === '/new-chat' ||
    normalized === '/chats/new' ||
    normalized === '/chats/learning/new' ||
    normalized === '/chats/learnings/new'
  ) {
    return {
      view: 'chat',
      mode: 'learning',
      sessionId: null,
      settingsSection: 'profile',
      isNewChat: true,
    };
  }
  if (
    normalized === '/chats/assessment/new' ||
    normalized === '/chats/assessments/new'
  ) {
    return {
      view: 'chat',
      mode: 'assessment',
      sessionId: null,
      settingsSection: 'profile',
      isNewChat: true,
    };
  }

  // 3. Mode standalone paths: /learning or /assessment
  if (normalized === '/learning' || normalized === '/learnings') {
    return {
      view: 'chat',
      mode: 'learning',
      sessionId: null,
      settingsSection: 'profile',
    };
  }
  if (normalized === '/assessment' || normalized === '/assessments') {
    return {
      view: 'chat',
      mode: 'assessment',
      sessionId: null,
      settingsSection: 'profile',
    };
  }

  // 4. Chat paths: /chats/:modeSlug/:sessionId?
  if (normalized === '/chats' || normalized.startsWith('/chats/')) {
    const parts = normalized.split('/').filter(Boolean);
    // parts[0] is 'chats'
    const modeSlug = parts[1] || 'learning';
    const sessionId = parts[2] || null;

    const mode: 'learning' | 'assessment' =
      modeSlug === 'assessment' || modeSlug === 'assessments' ? 'assessment' : 'learning';

    return {
      view: 'chat',
      mode,
      sessionId,
      settingsSection: 'profile',
      isNewChat: !sessionId,
    };
  }

  // Default fallback (e.g. '/')
  return {
    view: 'chat',
    mode: 'learning',
    sessionId: null,
    settingsSection: 'profile',
  };
}

/**
 * Builds the canonical URL path for settings.
 */
export function getSettingsPath(section: SettingsSection = 'profile'): string {
  const slug = SETTINGS_SLUG_MAP[section] || 'student-profile';
  return `/settings/${slug}`;
}

/**
 * Builds the canonical URL path for the unified Admin Research Portal.
 */
export function getAdminResearchPath(): string {
  return '/admin/research-data';
}

/**
 * Builds the canonical URL path for chat conversations.
 */
export function getChatPath(
  mode: 'learning' | 'assessment',
  sessionId?: string | null
): string {
  if (sessionId) {
    const modeSegment = mode === 'assessment' ? 'assessment' : 'learnings';
    return `/chats/${modeSegment}/${sessionId}`;
  }
  return mode === 'assessment' ? '/chats/assessment' : '/chats/learnings';
}

/**
 * Builds the new chat path.
 */
export function getNewChatPath(mode: 'learning' | 'assessment' = 'learning'): string {
  return mode === 'assessment' ? '/chats/assessment/new' : '/new-chat';
}

type RouteListener = (route: AppRoute) => void;
const listeners = new Set<RouteListener>();

export function subscribeToRoute(listener: RouteListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Programmatically navigate to a path and update HTML5 history.
 */
export function navigateTo(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
  }
  const route = parsePath(window.location.pathname);
  listeners.forEach((fn) => fn(route));
}

/**
 * Helper to intercept standard link clicks for SPA pushState navigation.
 */
export function handleLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  path: string,
  onNavigate?: () => void
): void {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) {
    return; // Allow native behavior (open in new tab, etc.)
  }
  e.preventDefault();
  navigateTo(path);
  onNavigate?.();
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const route = parsePath(window.location.pathname);
    listeners.forEach((fn) => fn(route));
  });
}
