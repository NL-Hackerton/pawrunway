// HTTP helpers shared by the serverless functions (structural types, so they run on Vercel's Node runtime
// and in unit tests with plain objects).

export interface HttpRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
  [Symbol.asyncIterator]?: () => AsyncIterator<unknown>;
}

export interface HttpResponse {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(body?: string): unknown;
}

export function clientIp(req: HttpRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim();
  const real = req.headers['x-real-ip'];
  return first || (Array.isArray(real) ? real[0] : real) || req.socket?.remoteAddress || 'unknown';
}

export async function readBody(req: HttpRequest): Promise<unknown> {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (!req[Symbol.asyncIterator]) return undefined;
  let text = '';
  for await (const chunk of req as AsyncIterable<unknown>) {
    text += typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk as Uint8Array);
    if (text.length > 10_000) throw new Error('body too large');
  }
  return text ? JSON.parse(text) : undefined;
}

export function send(res: HttpResponse, status: number, payload: unknown, cacheControl = 'no-store'): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(payload));
}

export type Handler = (req: HttpRequest, res: HttpResponse) => Promise<void>;

/** Sliding one-window counter per key (in-memory, per function instance). */
export class WindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Records a hit; returns false when the key is over the limit within the window. */
  allow(key: string, now: number): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    list.push(now);
    this.hits.delete(key);
    this.hits.set(key, list);
    while (this.hits.size > this.maxKeys) this.hits.delete(this.hits.keys().next().value as string);
    return list.length <= this.limit;
  }
}
