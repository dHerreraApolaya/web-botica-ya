import { useEffect, type FC } from 'react';
import { identitySession } from '../data/identitySession';
import { useUserSession } from '../state/userSession.store';

/** Restores the signed-in customer from the refresh cookie when the app loads. */
export const SessionBootstrap: FC = () => {
  useEffect(() => {
    let active = true;
    void identitySession.restore().then((result) => {
      if (!active) return;
      if (result.ok) useUserSession.getState().setUser(result.user);
      useUserSession.getState().markRestored();
    });
    return () => {
      active = false;
    };
  }, []);
  return null;
};
