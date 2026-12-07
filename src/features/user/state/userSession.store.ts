import { create } from 'zustand';
import type { User } from '../domain/User';

interface UserSession {
  user: User | null;
  restored: boolean;
  setUser: (user: User) => void;
  markRestored: () => void;
  signOut: () => void;
}

export const useUserSession = create<UserSession>((set) => ({
  user: null,
  restored: false,
  setUser: (user) =>
    set({
      restored: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        ...(user.phone ? { phone: user.phone } : {}),
      },
    }),
  markRestored: () => set({ restored: true }),
  signOut: () => set({ user: null }),
}));
