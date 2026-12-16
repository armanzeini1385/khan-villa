import { createContext, useContext } from 'react';

export type Me = {
  user: any;
  role_meta: { label: string; short: string; color: string };
  permissions: string[];
  menu: Array<{ key: string; label: string }>;
  environment: any;
};

export type Route = {
  page: string;
  id: string | null;
  query: URLSearchParams;
  raw: string;
};

export type AppContextValue = {
  me: Me;
  can: (perm: string) => boolean;
  navigate: (href: string) => void;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
};

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext missing');
  return ctx;
}

export function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return {
    page: parts[0] || 'dashboard',
    id: parts[1] || null,
    query: new URLSearchParams(queryPart || ''),
    raw,
  };
}

export function navigate(href: string) {
  if (href.startsWith('#')) window.location.hash = href.slice(1);
  else window.location.hash = href.startsWith('/') ? href : `/${href}`;
}
