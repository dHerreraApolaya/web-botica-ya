import type { StoreApi } from 'zustand/vanilla';
import { NOOP_LOGGER, type TechnicalLogger } from '@/shared/observability/observability.service';
import { SALES_LOGS } from '../constants/salesLogs.constants';
import type { PlacedOrder } from '../domain/Sales';
import { OrdersApiError, ordersApi } from '../data/ordersApi';
import type { SalesState } from '../state/sales.store';
import { hasPrescriptionItems } from '../utils/checkout.util';

type OrdersApi = Pick<typeof ordersApi, 'saveCart' | 'placeOrder' | 'placeGuestOrder'>;
interface GuestOrderMemory {
  remember: (entry: { id: string; token: string; createdAt: string }) => void;
}

export const createCheckoutFacade = (
  store: StoreApi<SalesState>,
  api: OrdersApi = ordersApi,
  logger: TechnicalLogger = NOOP_LOGGER,
  newKey: () => string = () => crypto.randomUUID(),
  options: {
    isSignedIn?: () => boolean;
    newGuestToken?: () => string;
    guestMemory?: GuestOrderMemory;
  } = {}
) => ({
  async confirmOrder(): Promise<PlacedOrder | null> {
    const state = store.getState();
    if (
      state.submitStatus === 'processing' ||
      !state.cart.length ||
      !state.contact ||
      !state.fulfillment ||
      (hasPrescriptionItems(state.cart) && !state.prescription)
    )
      return null;
    const prescription = hasPrescriptionItems(state.cart) ? state.prescription : null;
    const signedIn = options.isSignedIn?.() ?? true;
    const idempotencyKey = state.idempotencyKey ?? newKey();
    const guestToken = signedIn ? null : (state.guestToken ?? options.newGuestToken?.() ?? null);
    if (!signedIn && !guestToken) return null;
    store.setState({ submitStatus: 'processing', submitError: null, idempotencyKey, guestToken });
    try {
      let order: PlacedOrder;
      if (signedIn) {
        await api.saveCart(state.cart);
        order = await api.placeOrder(
          { contact: state.contact, fulfillment: state.fulfillment, prescription },
          idempotencyKey
        );
      } else {
        order = await api.placeGuestOrder(
          {
            cart: state.cart,
            contact: state.contact,
            fulfillment: state.fulfillment,
            prescription,
          },
          idempotencyKey,
          guestToken!
        );
        options.guestMemory?.remember({
          id: order.id,
          token: guestToken!,
          createdAt: order.createdAt,
        });
      }
      store.setState({
        cart: [],
        contact: state.contact,
        fulfillment: state.fulfillment,
        submitStatus: 'idle',
        submitError: null,
        idempotencyKey: null,
        guestToken: null,
        prescription: null,
      });
      return order;
    } catch (error) {
      logger.log(SALES_LOGS.ADAPTER_FAILED);
      const message =
        error instanceof OrdersApiError
          ? error.message
          : 'No pudimos confirmar tu pedido. Inténtalo nuevamente.';
      const retryable = !(error instanceof OrdersApiError) || error.code === 'unavailable';
      store.setState({
        submitStatus: 'error',
        submitError: message,
        idempotencyKey: retryable ? idempotencyKey : null,
        guestToken: retryable ? guestToken : null,
        ...(error instanceof OrdersApiError && error.code === 'prescription_invalid'
          ? { prescription: null }
          : {}),
      });
      return null;
    }
  },
});
export type CheckoutFacade = ReturnType<typeof createCheckoutFacade>;
