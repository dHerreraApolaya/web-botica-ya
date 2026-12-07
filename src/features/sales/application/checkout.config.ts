import { useUserSession } from '../../user/state/userSession.store';
import { guestOrders, newGuestToken } from '../data/guestOrders';
import { ordersApi } from '../data/ordersApi';
import { salesStore } from '../state/sales.store';
import { createCheckoutFacade } from './checkout.facade';

export const checkoutFacade = createCheckoutFacade(salesStore, ordersApi, undefined, undefined, {
  isSignedIn: () => useUserSession.getState().user !== null,
  newGuestToken,
  guestMemory: guestOrders,
});
