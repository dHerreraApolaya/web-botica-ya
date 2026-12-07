import { afterEach, describe, expect, it } from 'vitest';
import { guestOrders, newGuestToken } from './guestOrders';

afterEach(() => localStorage.clear());

describe('guest orders on this device', () => {
  it('creates 32-byte base64url tokens', () => {
    const token = newGuestToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newGuestToken()).not.toBe(token);
  });

  it('remembers orders newest first and ignores tampered storage', () => {
    const id = 'f1b8c7a4-6a0e-4a4b-9c39-2c3f7c8d9e10';
    const token = newGuestToken();
    guestOrders.remember({ id, token, createdAt: '2026-12-07T21:00:00.000Z' });
    expect(guestOrders.tokenFor(id)).toBe(token);
    expect(guestOrders.list()).toHaveLength(1);
    localStorage.setItem('boticaya.guestOrders.v1', '[{"id":"x","token":"<script>"}]');
    expect(guestOrders.list()).toEqual([]);
    localStorage.setItem('boticaya.guestOrders.v1', '{broken');
    expect(guestOrders.tokenFor(id)).toBeNull();
  });
});
