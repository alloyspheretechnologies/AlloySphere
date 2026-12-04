/**
 * Shared helpers for API route handlers: safe JSON parsing with a size cap,
 * same-origin (CSRF) checks, client IP extraction and generic error replies
 * that never leak internals.
 */
import type { z } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly publicMessage: string,
  ) {
    super(publicMessage);
  }
}

/** Generic JSON error. Only `message` reaches the client. */
export function jsonError(status: number, message: string, headers?: Record<string, string>) {
  return Response.json({ error: message }, { status, headers });
}

/**
 * Log a server-side error with a short reference id and return a generic 500.
 * Stack traces and database messages stay in the server logs (and Sentry).
 */
export function internalError(context: string, err: unknown): Response {
  const ref = crypto.randomUUID().slice(0, 8);
  console.error(`[${context}] ref=${ref}`, err);
  return jsonError(500, `Something went wrong. Please try again. (ref ${ref})`);
}

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the platform. */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return (req.headers.get('x-real-ip') || 'unknown').slice(0, 64);
}

/**
 * Reject cross-site state-changing requests. Browsers always send Origin on
 * POST/PUT/PATCH/DELETE from fetch/forms; requests without it (server-to-server)
 * are allowed only when `allowMissing` is set.
 */
export function isSameOrigin(req: Request, allowMissing = false): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return allowMissing;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (host && originHost === host) return true;

  const configured = [process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXT_PUBLIC_APP_URL]
    .filter(Boolean)
    .map((u) => {
      try {
        return new URL(u as string).host;
      } catch {
        return null;
      }
    });
  return configured.includes(originHost);
}

/**
 * Read and validate a JSON body. Throws HttpError(400/413/415) on bad input.
 */
export async function parseJsonBody<T extends z.ZodType>(
  req: Request,
  schema: T,
  maxBytes = 64 * 1024,
): Promise<z.infer<T>> {
  const contentType = req.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'Content-Type must be application/json.');
  }
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > maxBytes) throw new HttpError(413, 'Request body is too large.');

  const text = await req.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new HttpError(413, 'Request body is too large.');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpError(400, 'Request body is invalid.');
  }
  return parsed.data;
}

/** Convert a thrown HttpError into a response; anything else becomes a generic 500. */
export function handleRouteError(context: string, err: unknown): Response {
  if (err instanceof HttpError) return jsonError(err.status, err.publicMessage);
  return internalError(context, err);
}

/** Constant-time string comparison for secrets. */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}
