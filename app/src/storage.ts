// localStorage wrapper that falls back to in-memory state when storage is blocked or throws
// (private mode, disabled cookies, sandboxed iframes).

const memory = new Map<string, string>();

function store(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__pawrunway_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

let cached: Storage | null | undefined;
function backend(): Storage | null {
  if (cached === undefined) cached = store();
  return cached;
}

export function storageAvailable(): boolean {
  return backend() !== null;
}

export function getItem(key: string): string | null {
  const s = backend();
  if (s) {
    try {
      return s.getItem(key);
    } catch {
      /* fall through to memory */
    }
  }
  return memory.get(key) ?? null;
}

export function setItem(key: string, value: string): void {
  memory.set(key, value);
  const s = backend();
  if (!s) return;
  try {
    s.setItem(key, value);
  } catch {
    /* quota or blocked: memory copy is kept */
  }
}

export function getJSON<T>(key: string, fallback: T): T {
  const raw = getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setJSON(key: string, value: unknown): void {
  setItem(key, JSON.stringify(value));
}
