import { z } from 'zod';

const STORAGE_ITEM = 'boticaya.guestOrders.v1';
const MAX_ORDERS = 20;
const entrySchema = z.object({
  id: z.uuid(),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  createdAt: z.string().max(40),
});
export type GuestOrderEntry = z.infer<typeof entrySchema>;

/** 32 random bytes, base64url: the only proof a guest has to reopen their order. */
export const newGuestToken = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

const read = (): GuestOrderEntry[] => {
  try {
    const parsed = z
      .array(entrySchema)
      .safeParse(JSON.parse(localStorage.getItem(STORAGE_ITEM) ?? '[]'));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

/** Guest orders placed on this device (no personal data is stored, only id and token). */
export const guestOrders = {
  list: read,
  tokenFor: (id: string): string | null => read().find((entry) => entry.id === id)?.token ?? null,
  remember(entry: GuestOrderEntry): void {
    try {
      const entries = [entry, ...read().filter((item) => item.id !== entry.id)].slice(
        0,
        MAX_ORDERS
      );
      localStorage.setItem(STORAGE_ITEM, JSON.stringify(entries));
    } catch {
      // Storage blocked: the order still exists; the confirmation page is shown right away.
    }
  },
};
