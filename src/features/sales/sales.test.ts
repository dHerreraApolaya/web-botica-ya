import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOCAL_PRODUCTS } from '../products/data/products.data';
import { createCheckoutFacade } from './application/checkout.facade';
import { OrdersApiError, toCartLines } from './data/ordersApi';
import type { PlacedOrder } from './domain/Sales';
import { accessibleStep, earliestIncompleteStep } from './state/checkout.state';
import { createSalesStore } from './state/sales.store';
import { mergeCarts } from './utils/cartMerge.util';
import { calculatePricing, contactSchema } from './utils/checkout.util';

const otc = LOCAL_PRODUCTS.find((product) => !product.requiresPrescription && product.inStock)!;
const rx = LOCAL_PRODUCTS.find((product) => product.requiresPrescription && product.inStock)!;
const pickupPointId = '717a1477-ae49-497a-8d05-15c91c8f2173';
const memory = (): Storage => {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
};
const readyStore = () => {
  const store = createSalesStore(memory());
  store.getState().addProduct(otc, 2);
  store.getState().setContact({ fullName: 'Ana Pérez', phone: '987654321' });
  store.getState().setFulfillment({ type: 'pickup', pickupPointId });
  return store;
};
const placed = { id: 'f1b8c7a4-6a0e-4a4b-9c39-2c3f7c8d9e10' } as PlacedOrder;

afterEach(() => vi.restoreAllMocks());

describe('cart rules', () => {
  it('adds prescription products and caps quantities by stock', () => {
    const store = createSalesStore(memory());
    expect(store.getState().addProduct(rx)).toBe(true);
    store.getState().removeProduct(rx.id);
    expect(store.getState().addProduct(otc, otc.availableQuantity + 1)).toBe(false);
    expect(store.getState().addProduct(otc)).toBe(true);
    expect(store.getState().cart).toHaveLength(1);
  });

  it('persists only the cart and ignores tampered storage', async () => {
    const storage = memory();
    const first = createSalesStore(storage);
    first.getState().addProduct(otc);
    first.getState().setContact({ fullName: 'Ana', phone: '987654321' });
    expect(JSON.parse(storage.getItem('boticaya.cart.v1')!).state).toEqual({
      cart: first.getState().cart,
    });
    expect(createSalesStore(storage).getState().cart).toHaveLength(1);
    storage.setItem('boticaya.cart.v1', JSON.stringify({ state: { cart: [{ quantity: -1 }] } }));
    expect(createSalesStore(storage).getState().cart).toEqual([]);
  });

  it('merges local and server carts keeping the larger quantity within stock', () => {
    const local = [{ product: otc, quantity: 3 }];
    const server = [{ product: { ...otc, availableQuantity: 2 }, quantity: 1 }];
    expect(mergeCarts(local, server)).toEqual([{ product: server[0]!.product, quantity: 2 }]);
    expect(mergeCarts([{ product: rx, quantity: 1 }], [])).toEqual([{ product: rx, quantity: 1 }]);
  });

  it('maps server lines with current price and drops unavailable products', () => {
    const lines = toCartLines({
      items: [
        {
          productId: 'a',
          quantity: 1,
          sku: 'A',
          name: 'A',
          presentation: 'x',
          priceInCents: 500,
          availableQuantity: 3,
          requiresPrescription: false,
          available: true,
        },
        {
          productId: 'b',
          quantity: 1,
          sku: null,
          name: null,
          presentation: null,
          priceInCents: null,
          availableQuantity: 0,
          requiresPrescription: false,
          available: false,
        },
      ],
    });
    expect(lines.map((line) => [line.product.id, line.product.priceInCents])).toEqual([['a', 500]]);
    expect(calculatePricing(lines)).toEqual({ subtotal: 500, delivery: 0, total: 500 });
  });
});

describe('checkout steps', () => {
  it('starts with the account step until signed in with name and phone', () => {
    const state = readyStore().getState();
    expect(earliestIncompleteStep({ ...state, signedIn: false })).toBe('account');
    expect(accessibleStep('review', { ...state, signedIn: false })).toBe('account');
    expect(earliestIncompleteStep({ ...state, signedIn: true })).toBe('review');
    expect(contactSchema.safeParse({ fullName: 'A', phone: '12' }).success).toBe(false);
  });
});

describe('checkout facade', () => {
  it('saves the cart, places one order and clears the cart', async () => {
    const store = readyStore();
    const api = {
      placeGuestOrder: vi.fn(),
      saveCart: vi.fn().mockResolvedValue([]),
      placeOrder: vi.fn().mockResolvedValue(placed),
    };
    const facade = createCheckoutFacade(store, api, undefined, () => 'key-1');
    expect(await facade.confirmOrder()).toBe(placed);
    expect(api.placeOrder).toHaveBeenCalledWith(
      {
        contact: { fullName: 'Ana Pérez', phone: '987654321' },
        fulfillment: { type: 'pickup', pickupPointId },
        prescription: null,
      },
      'key-1'
    );
    expect(store.getState().cart).toEqual([]);
    expect(await facade.confirmOrder()).toBeNull();
  });

  it('requires an uploaded prescription for prescription products and sends its claim', async () => {
    const store = readyStore();
    store.getState().addProduct(rx);
    const api = {
      placeGuestOrder: vi.fn(),
      saveCart: vi.fn().mockResolvedValue([]),
      placeOrder: vi
        .fn()
        .mockRejectedValueOnce(new OrdersApiError('prescription_invalid', 'Súbela de nuevo.'))
        .mockResolvedValue(placed),
    };
    const facade = createCheckoutFacade(store, api, undefined, () => 'key-1');
    expect(await facade.confirmOrder()).toBeNull();
    expect(api.placeOrder).not.toHaveBeenCalled();
    const upload = {
      id: 'f1b8c7a4-6a0e-4a4b-9c39-2c3f7c8d9e10',
      token: 'T'.repeat(43),
      fileName: 'receta.jpg',
    };
    store.getState().setPrescription(upload);
    expect(await facade.confirmOrder()).toBeNull();
    expect(api.placeOrder.mock.calls[0]![0].prescription).toEqual(upload);
    expect(store.getState().prescription).toBeNull();
    store.getState().setPrescription(upload);
    expect(await facade.confirmOrder()).toBe(placed);
    expect(store.getState().prescription).toBeNull();
  });

  it('reuses the idempotency key after a network failure and renews it after a rejection', async () => {
    const store = readyStore();
    const keys = ['key-1', 'key-2'];
    const api = {
      placeGuestOrder: vi.fn(),
      saveCart: vi.fn().mockResolvedValue([]),
      placeOrder: vi
        .fn()
        .mockRejectedValueOnce(new OrdersApiError('unavailable', 'sin conexión'))
        .mockRejectedValueOnce(new OrdersApiError('insufficient_stock', 'No hay stock suficiente'))
        .mockResolvedValueOnce(placed),
    };
    const facade = createCheckoutFacade(store, api, undefined, () => keys.shift()!);
    expect(await facade.confirmOrder()).toBeNull();
    expect(store.getState()).toMatchObject({ submitStatus: 'error', idempotencyKey: 'key-1' });
    expect(await facade.confirmOrder()).toBeNull();
    expect(store.getState()).toMatchObject({
      submitError: 'No hay stock suficiente',
      idempotencyKey: null,
    });
    expect(await facade.confirmOrder()).toBe(placed);
    expect(api.placeOrder.mock.calls.map((call) => call[1])).toEqual(['key-1', 'key-1', 'key-2']);
  });

  it('blocks a second submit while processing', async () => {
    const store = readyStore();
    let release: (order: PlacedOrder) => void = () => undefined;
    const api = {
      placeGuestOrder: vi.fn(),
      saveCart: vi.fn().mockResolvedValue([]),
      placeOrder: vi
        .fn()
        .mockReturnValue(new Promise<PlacedOrder>((resolve) => (release = resolve))),
    };
    const facade = createCheckoutFacade(store, api);
    const first = facade.confirmOrder();
    expect(await facade.confirmOrder()).toBeNull();
    expect(store.getState().addProduct(LOCAL_PRODUCTS[1]!)).toBe(false);
    await Promise.resolve();
    release(placed);
    expect(await first).toBe(placed);
    expect(api.placeOrder).toHaveBeenCalledTimes(1);
  });
});

describe('guest checkout', () => {
  const guestStore = () => {
    const store = readyStore();
    store.getState().setContact({
      fullName: 'Ana Pérez',
      phone: '987654321',
      email: 'ana@example.test',
    });
    store.getState().setFulfillment({ type: 'pickup', pickupPointId });
    return store;
  };

  it('lets guests pass the account step only with a valid email', () => {
    const state = guestStore().getState();
    expect(earliestIncompleteStep({ ...state, signedIn: false })).toBe('review');
    const noEmail = { ...state, contact: { fullName: 'Ana Pérez', phone: '987654321' } };
    expect(earliestIncompleteStep({ ...noEmail, signedIn: false })).toBe('account');
    const badEmail = { ...state, contact: { ...state.contact!, email: 'ana@' } };
    expect(earliestIncompleteStep({ ...badEmail, signedIn: false })).toBe('account');
  });

  it('places a guest order with the cart, keeps the token on retry and remembers the order', async () => {
    const store = guestStore();
    const remember = vi.fn();
    const tokens = ['token-1', 'token-2'];
    const api = {
      saveCart: vi.fn(),
      placeOrder: vi.fn(),
      placeGuestOrder: vi
        .fn()
        .mockRejectedValueOnce(new OrdersApiError('unavailable', 'sin conexión'))
        .mockResolvedValueOnce({ ...placed, createdAt: '2026-12-07T21:00:00.000Z' }),
    };
    const facade = createCheckoutFacade(store, api, undefined, () => 'key-1', {
      isSignedIn: () => false,
      newGuestToken: () => tokens.shift()!,
      guestMemory: { remember },
    });
    expect(await facade.confirmOrder()).toBeNull();
    await facade.confirmOrder();
    expect(api.saveCart).not.toHaveBeenCalled();
    expect(api.placeGuestOrder).toHaveBeenLastCalledWith(
      expect.objectContaining({ contact: expect.objectContaining({ email: 'ana@example.test' }) }),
      'key-1',
      'token-1'
    );
    expect(remember).toHaveBeenCalledWith({
      id: placed.id,
      token: 'token-1',
      createdAt: '2026-12-07T21:00:00.000Z',
    });
    expect(store.getState().cart).toEqual([]);
    expect(store.getState().guestToken).toBeNull();
  });
});
