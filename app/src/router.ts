// Hash routing so static hosting works and URLs carry state (#/route?query).

import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'home'; query: URLSearchParams }
  | { name: 'pet'; id: string }
  | { name: 'add' }
  | { name: 'campaign'; data: string }
  | { name: 'ledger' }
  | { name: 'costs'; query: URLSearchParams }
  | { name: 'model' }
  | { name: 'notFound' };

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?', 2);
  const query = new URLSearchParams(qs);
  const parts = path.split('/').filter(Boolean);
  const [head, arg] = parts;
  if (!head) return { name: 'home', query };
  if (head === 'pet' && arg && parts.length === 2) {
    try {
      return { name: 'pet', id: decodeURIComponent(arg) };
    } catch {
      return { name: 'notFound' }; // malformed percent-encoding
    }
  }
  if (head === 'c' && arg && parts.length === 2) return { name: 'campaign', data: arg };
  if (parts.length === 1) {
    if (head === 'add') return { name: 'add' };
    if (head === 'ledger') return { name: 'ledger' };
    if (head === 'costs') return { name: 'costs', query };
    if (head === 'model') return { name: 'model' };
  }
  return { name: 'notFound' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Update the query part of the current hash without adding a history entry. */
export function replaceQuery(path: string, query: URLSearchParams): void {
  const qs = query.toString();
  history.replaceState(null, '', `#${path}${qs ? `?${qs}` : ''}`);
}
