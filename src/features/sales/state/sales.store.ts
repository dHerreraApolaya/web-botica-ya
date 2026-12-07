import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useStore } from 'zustand';
import { z } from 'zod';
import type { Product } from '../../products/domain/Product';
import type { CartLine, Contact, Fulfillment, PrescriptionUpload } from '../domain/Sales';
import { validQuantity } from '../utils/checkout.util';

export interface SalesState {
  readonly cart: readonly CartLine[];
  readonly fulfillment: Fulfillment | null;
  readonly contact: Contact | null;
  readonly submitStatus: 'idle' | 'processing' | 'error';
  readonly submitError: string | null;
  readonly idempotencyKey: string | null;
  readonly guestToken: string | null;
  readonly prescription: PrescriptionUpload | null;
  addProduct: (product: Product, quantity?: number) => boolean;
  changeQuantity: (id: string, quantity: number) => boolean;
  removeProduct: (id: string) => void;
  replaceCart: (cart: readonly CartLine[]) => void;
  setFulfillment: (value: Fulfillment) => void;
  setContact: (value: Contact) => void;
  setPrescription: (value: PrescriptionUpload | null) => void;
  reset: () => void;
}

const productSchema = z.object({
  id: z.string().min(1).max(100),
  sku: z.string().max(100),
  name: z.string().max(300),
  category: z.string().max(100),
  brand: z.string().max(100),
  presentation: z.string().max(300),
  priceInCents: z.number().int().nonnegative(),
  inStock: z.boolean(),
  availableQuantity: z.number().int().nonnegative(),
  requiresPrescription: z.boolean(),
  isFeatured: z.boolean(),
  image: z
    .object({
      url: z
        .url()
        .max(1000)
        .refine((value) => new URL(value).protocol === 'https:')
        .optional(),
      altText: z.string().max(300),
      width: z.number().int().positive().nullable().optional(),
      height: z.number().int().positive().nullable().optional(),
      reference: z.boolean().optional(),
    })
    .nullable()
    .optional(),
});
const persistedSchema = z.object({
  cart: z
    .array(z.object({ product: productSchema, quantity: z.number().int().min(1).max(1000) }))
    .max(100),
});

const initialState = () => ({
  cart: [] as readonly CartLine[],
  fulfillment: null,
  contact: null,
  submitStatus: 'idle' as const,
  submitError: null,
  idempotencyKey: null,
  guestToken: null,
  prescription: null,
});

export const createSalesStore = (storage: Storage | undefined = globalThis.localStorage) =>
  createStore<SalesState>()(
    persist(
      (set, get) => {
        const locked = (): boolean => get().submitStatus === 'processing';
        const updateCart = (cart: readonly CartLine[]): void => {
          set({ cart, submitStatus: 'idle', submitError: null, idempotencyKey: null });
        };
        return {
          ...initialState(),
          addProduct: (product, units = 1) => {
            if (locked() || !product.inStock) return false;
            if (!validQuantity(units, product.availableQuantity)) return false;
            const current = get().cart.find((line) => line.product.id === product.id);
            const quantity = (current?.quantity ?? 0) + units;
            if (!validQuantity(quantity, product.availableQuantity)) return false;
            updateCart(
              current
                ? get().cart.map((line) =>
                    line.product.id === product.id ? { product, quantity } : line
                  )
                : [...get().cart, { product, quantity }]
            );
            return true;
          },
          changeQuantity: (id, quantity) => {
            const line = get().cart.find((entry) => entry.product.id === id);
            if (locked() || !line || !validQuantity(quantity, line.product.availableQuantity))
              return false;
            updateCart(
              get().cart.map((entry) => (entry.product.id === id ? { ...entry, quantity } : entry))
            );
            return true;
          },
          removeProduct: (id) => {
            if (!locked()) updateCart(get().cart.filter((line) => line.product.id !== id));
          },
          replaceCart: (cart) => {
            if (!locked()) updateCart(cart);
          },
          setFulfillment: (fulfillment) => {
            if (!locked()) set({ fulfillment, submitStatus: 'idle', idempotencyKey: null });
          },
          setContact: (contact) => {
            if (!locked()) set({ contact, submitStatus: 'idle', idempotencyKey: null });
          },
          setPrescription: (prescription) => {
            if (!locked()) set({ prescription, submitStatus: 'idle', idempotencyKey: null });
          },
          reset: () => set(initialState()),
        };
      },
      {
        name: 'boticaya.cart.v1',
        version: 1,
        storage: createJSONStorage(() => storage ?? (undefined as unknown as Storage)),
        partialize: (state) => ({ cart: state.cart }),
        merge: (persisted, current) => {
          const parsed = persistedSchema.safeParse(persisted);
          return parsed.success ? { ...current, cart: parsed.data.cart } : current;
        },
      }
    )
  );

export const salesStore = createSalesStore();
export const useSalesStore = <T>(selector: (state: SalesState) => T): T =>
  useStore(salesStore, selector);
