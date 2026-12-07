import type { StoreApi } from 'zustand/vanilla';
import { NOOP_LOGGER, type TechnicalLogger } from '@/shared/observability/observability.service';
import { SALES_LOGS } from '../constants/salesLogs.constants';
import type { PlacedOrder } from '../domain/Sales';
import { OrdersApiError, ordersApi } from '../data/ordersApi';
import type { SalesState } from '../state/sales.store';
import { hasPrescriptionItems } from '../utils/checkout.util';

type OrdersApi = Pick<typeof ordersApi, 'saveCart' | 'placeOrder'>;

export const createCheckoutFacade = (
  store: StoreApi<SalesState>,
  api: OrdersApi = ordersApi,
  logger: TechnicalLogger = NOOP_LOGGER,
  newKey: () => string = () => crypto.randomUUID()
) => ({
  /** Saves the cart on the server, then places one order with a stable Idempotency-Key. */
  async confirmOrder(): Promise<PlacedOrder | null> {
    const state = store.getState();
    if (
      state.submitStatus === 'processing' ||
      !state.cart.length ||
      !state.contact ||
      !state.fulfillment ||
      hasPrescriptionItems(state.cart)
    )
      return null;
    const idempotencyKey = state.idempotencyKey ?? newKey();
    store.setState({ submitStatus: 'processing', submitError: null, idempotencyKey });
    try {
      await api.saveCart(state.cart);
      const order = await api.placeOrder(
        { contact: state.contact, fulfillment: state.fulfillment },
        idempotencyKey
      );
      store.setState({
        cart: [],
        contact: state.contact,
        fulfillment: state.fulfillment,
        submitStatus: 'idle',
        submitError: null,
        idempotencyKey: null,
      });
      return order;
    } catch (error) {
      logger.log(SALES_LOGS.ADAPTER_FAILED);
      const message =
        error instanceof OrdersApiError
          ? error.message
          : 'No pudimos confirmar tu pedido. Inténtalo nuevamente.';
      // A business rejection (stock, product) needs a new attempt; a network failure keeps the key.
      const retryable = !(error instanceof OrdersApiError) || error.code === 'unavailable';
      store.setState({
        submitStatus: 'error',
        submitError: message,
        idempotencyKey: retryable ? idempotencyKey : null,
      });
      return null;
    }
  },
});
export type CheckoutFacade = ReturnType<typeof createCheckoutFacade>;
