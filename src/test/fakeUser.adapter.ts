import type { AccessResult, User, UserAccessAdapter } from '@/features/user/domain/User';
import { normalizeEmail } from '@/features/user/utils/accessValidation.util';

interface FakeUser extends User {
  readonly status: 'active' | 'blocked';
}

/** Test double for the Identity adapter. Never shipped in the bundle. */
export const createFakeUserAdapter = (
  fixture: readonly { id: string; fullName: string; email: string; status: string }[],
  { delayMs = 0 }: { delayMs?: number } = {}
): UserAccessAdapter => {
  const users = new Map<string, FakeUser>(
    fixture.map((user) => [
      user.email,
      { ...user, status: user.status === 'blocked' ? 'blocked' : 'active' },
    ])
  );
  let nextId = 1;
  const wait = (): Promise<void> =>
    delayMs > 0 ? new Promise((resolve) => setTimeout(resolve, delayMs)) : Promise.resolve();
  return {
    async login({ email }): Promise<AccessResult> {
      await wait();
      const user = users.get(normalizeEmail(email));
      if (!user || user.status === 'blocked') return { ok: false, code: 'invalid-credentials' };
      return { ok: true, user: { id: user.id, email: user.email, fullName: user.fullName } };
    },
    async register({ fullName, email, phone }): Promise<AccessResult> {
      await wait();
      const normalized = normalizeEmail(email);
      if (users.has(normalized)) return { ok: false, code: 'email-exists' };
      const user: FakeUser = {
        id: `registered-${nextId++}`,
        fullName,
        email: normalized,
        phone,
        status: 'active',
      };
      users.set(normalized, user);
      return { ok: true, user: { id: user.id, fullName, email: normalized, phone } };
    },
  };
};
