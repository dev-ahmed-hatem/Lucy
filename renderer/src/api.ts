declare global {
  interface Window {
    lucy?: {
      backendUrl: string;
      pickFolder?: (opts?: { title?: string; defaultPath?: string }) => Promise<string | null>;
      window?: {
        minimize: () => Promise<void>;
        toggleMaximize: () => Promise<boolean>;
        close: () => Promise<void>;
        isMaximized: () => Promise<boolean>;
        onMaximizeChanged: (cb: (isMaximized: boolean) => void) => () => void;
      };
    };
  }
}

export const BACKEND_URL =
  (typeof window !== 'undefined' && window.lucy?.backendUrl) || 'http://127.0.0.1:8765';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(BACKEND_URL + path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw new Error(`${r.status} ${r.statusText}: ${body}`);
  }
  return r.json() as Promise<T>;
}
