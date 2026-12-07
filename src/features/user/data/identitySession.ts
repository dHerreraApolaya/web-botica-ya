import { z } from 'zod';
import type { AccessErrorCode, AccessResult, LoginInput, User } from '../domain/User';

/**
 * Identity-service session. The access token lives only in memory (never in storage);
 * the refresh token is an httpOnly SameSite=Strict cookie scoped to /v1/auth on this origin.
 */
const sessionSchema = z.object({
  accessToken: z.string().min(1).max(4096),
  user: z.object({
    id: z.uuid(),
    fullName: z.string(),
    email: z.email(),
    phone: z.string().nullable().optional(),
  }),
});
const errorSchema = z.object({
  code: z.enum([
    'invalid-input',
    'invalid-credentials',
    'account-blocked',
    'email-exists',
    'too-many-attempts',
    'unavailable',
  ]),
});

const BASE = '/v1/auth';
let accessToken: string | null = null;
let restoration: Promise<AccessResult> | null = null;

const toUser = (value: z.infer<typeof sessionSchema>['user']): User => ({
  id: value.id,
  fullName: value.fullName,
  email: value.email,
  ...(value.phone ? { phone: value.phone } : {}),
});

const authenticate = async (path: string, input?: unknown): Promise<AccessResult> => {
  try {
    const response = await fetch(`${BASE}/${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = errorSchema.safeParse(payload);
      const code: AccessErrorCode = error.success ? error.data.code : 'unavailable';
      if (response.status === 400) return { ok: false, code: 'invalid-input' };
      return { ok: false, code };
    }
    const session = sessionSchema.parse(payload);
    accessToken = session.accessToken;
    return { ok: true, user: toUser(session.user) };
  } catch {
    return { ok: false, code: 'unavailable' };
  }
};

export const identitySession = {
  login: (input: LoginInput) => authenticate('login', input),
  register: (input: { fullName: string; email: string; phone: string; password: string }) =>
    authenticate('register', input),
  /** Restores the session from the refresh cookie once per page load (shared promise). */
  restore(): Promise<AccessResult> {
    restoration ??= authenticate('refresh').then((result) => {
      if (!result.ok) restoration = null;
      return result;
    });
    return restoration;
  },
  async logout(): Promise<void> {
    accessToken = null;
    restoration = null;
    await fetch(`${BASE}/logout`, { method: 'POST', credentials: 'same-origin' }).catch(
      () => undefined
    );
  },
  hasAccessToken: (): boolean => accessToken !== null,
};

/** fetch with the Bearer token; on 401 it refreshes once and retries. */
export const authorizedFetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const send = (): Promise<Response> =>
    fetch(url, {
      ...init,
      credentials: 'same-origin',
      signal: init.signal ?? AbortSignal.timeout(15000),
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });
  if (!accessToken) await identitySession.restore();
  const response = await send();
  if (response.status !== 401) return response;
  restoration = null;
  const refreshed = await identitySession.restore();
  return refreshed.ok ? send() : response;
};
