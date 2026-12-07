import { useEffect, useRef, useState, type FC } from 'react';
import { useUserSession } from '../../user/state/userSession.store';
import { ordersApi } from '../data/ordersApi';
import { mergeCarts as merge } from '../utils/cartMerge.util';
import { salesStore } from '../state/sales.store';

const DEBOUNCE_MS = 500;

/** Keeps the cart of the signed-in customer on the server (BK-14, BK-16, BK-17). */
export const CartSync: FC = () => {
  const userId = useUserSession((session) => session.user?.id ?? null);
  const [failed, setFailed] = useState(false);
  const ready = useRef(false);

  useEffect(() => {
    ready.current = false;
    if (!userId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void ordersApi.saveCart(salesStore.getState().cart).then(
          () => active && setFailed(false),
          () => active && setFailed(true)
        );
      }, DEBOUNCE_MS);
    };
    void ordersApi
      .cart()
      .then(async (remote) => {
        if (!active) return;
        const merged = merge(salesStore.getState().cart, remote);
        salesStore.getState().replaceCart(merged);
        const saved = await ordersApi.saveCart(merged);
        if (!active) return;
        salesStore.getState().replaceCart(merge(saved, saved));
        ready.current = true;
        setFailed(false);
      })
      .catch(() => active && setFailed(true));
    const unsubscribe = salesStore.subscribe((state, previous) => {
      if (ready.current && state.cart !== previous.cart && state.submitStatus !== 'processing')
        save();
    });
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [userId]);

  return failed ? (
    <p role="status" className="bg-surface p-2 text-center text-sm text-text-muted">
      No pudimos guardar tu carrito en tu cuenta. Lo seguimos guardando en este dispositivo.
    </p>
  ) : null;
};
