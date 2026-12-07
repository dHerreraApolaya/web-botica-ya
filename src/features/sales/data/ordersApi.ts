import { z } from 'zod';
import { authorizedFetch } from '../../user/data/identitySession';
import type { Product } from '../../products/domain/Product';
import type {
  CartLine,
  Contact,
  DeliveryZone,
  Fulfillment,
  PickupPoint,
  PlacedOrder,
  PrescriptionUpload,
} from '../domain/Sales';
import { paymentMethodFor, toFulfillmentRequest } from '../utils/checkout.util';

const pickupPointSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  address: z.string(),
  district: z.string(),
  schedule: z.string(),
});
const deliveryZoneSchema = z.object({
  id: z.uuid(),
  district: z.string().min(1).max(100),
  feeInCents: z.number().int().nonnegative(),
  minOrderInCents: z.number().int().nonnegative(),
});
const httpsUrl = z
  .url()
  .max(1000)
  .refine((value) => new URL(value).protocol === 'https:');
const serverCartSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().int().positive(),
      sku: z.string().nullable(),
      name: z.string().nullable(),
      presentation: z.string().nullable(),
      priceInCents: z.number().int().nonnegative().nullable(),
      availableQuantity: z.number().int().nonnegative(),
      requiresPrescription: z.boolean(),
      available: z.boolean(),
      imageUrl: httpsUrl.nullable().optional(),
    })
  ),
});
const orderSummariesSchema = z
  .array(
    z.object({
      id: z.uuid(),
      status: z.string().max(50),
      createdAt: z.string(),
      totalInCents: z.number().int().nonnegative(),
    })
  )
  .max(20);
export type OrderSummary = z.infer<typeof orderSummariesSchema>[number];
const orderSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  createdAt: z.string(),
  contact: z.object({ fullName: z.string(), email: z.string(), phone: z.string() }),
  subtotalInCents: z.number().int(),
  deliveryFeeInCents: z.number().int(),
  totalInCents: z.number().int(),
  items: z.array(
    z.object({
      productId: z.string(),
      sku: z.string(),
      name: z.string(),
      quantity: z.number().int(),
      unitPriceInCents: z.number().int(),
    })
  ),
  fulfillment: z.discriminatedUnion('method', [
    z.object({ method: z.literal('pickup'), status: z.string(), pickupPoint: pickupPointSchema }),
    z.object({
      method: z.literal('delivery'),
      status: z.string(),
      address: z.string(),
      district: z.string(),
      reference: z.string().nullable(),
    }),
  ]),
  payment: z.object({ method: z.literal('cash'), status: z.string(), amountInCents: z.number() }),
  prescription: z.object({ status: z.string() }).nullable().optional(),
});
const errorSchema = z.object({
  error: z.string(),
  message: z.string().optional(),
  productId: z.string().optional(),
});

export class OrdersApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly productId?: string
  ) {
    super(message);
  }
}

const GENERIC = 'No pudimos conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.';

const parse = async <T>(response: Response, schema: z.ZodType<T>): Promise<T> => {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorSchema.safeParse(payload);
    if (response.status === 401)
      throw new OrdersApiError('unauthorized', 'Tu sesión terminó. Vuelve a ingresar tu correo.');
    if (error.success)
      throw new OrdersApiError(
        error.data.error,
        error.data.message ?? GENERIC,
        error.data.productId
      );
    throw new OrdersApiError('unavailable', GENERIC);
  }
  return schema.parse(payload);
};

const publicCall = async (url: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(url, { ...init, credentials: 'omit', signal: AbortSignal.timeout(15000) });
  } catch {
    throw new OrdersApiError('unavailable', GENERIC);
  }
};

const call = async (url: string, init?: RequestInit): Promise<Response> => {
  try {
    return await authorizedFetch(url, init);
  } catch {
    throw new OrdersApiError('unavailable', GENERIC);
  }
};

const prescriptionClaim = (prescription: PrescriptionUpload | null | undefined) =>
  prescription ? { prescription: { id: prescription.id, token: prescription.token } } : {};

export const toCartLines = (cart: z.infer<typeof serverCartSchema>): CartLine[] =>
  cart.items
    .filter((item) => item.available && item.priceInCents !== null)
    .map((item) => {
      const product: Product = {
        id: item.productId,
        sku: item.sku ?? '',
        name: item.name ?? '',
        category: '',
        brand: '',
        presentation: item.presentation ?? '',
        priceInCents: item.priceInCents ?? 0,
        inStock: item.availableQuantity > 0,
        availableQuantity: item.availableQuantity,
        requiresPrescription: item.requiresPrescription,
        isFeatured: false,
        image: item.imageUrl ? { url: item.imageUrl, altText: '' } : null,
      };
      return { product, quantity: item.quantity };
    });

export const ordersApi = {
  async pickupPoints(): Promise<PickupPoint[]> {
    const response = await fetch('/api/pickup-points', {
      signal: AbortSignal.timeout(10000),
    }).catch(() => {
      throw new OrdersApiError('unavailable', GENERIC);
    });
    return parse(response, z.array(pickupPointSchema));
  },
  async deliveryZones(): Promise<DeliveryZone[]> {
    const response = await fetch('/api/delivery-zones', {
      signal: AbortSignal.timeout(10000),
    }).catch(() => {
      throw new OrdersApiError('unavailable', GENERIC);
    });
    return parse(response, z.array(deliveryZoneSchema));
  },
  async cart(): Promise<CartLine[]> {
    return toCartLines(await parse(await call('/api/cart'), serverCartSchema));
  },
  async saveCart(cart: readonly CartLine[]): Promise<CartLine[]> {
    const response = await call('/api/cart', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      }),
    });
    return toCartLines(await parse(response, serverCartSchema));
  },
  async placeOrder(
    input: { contact: Contact; fulfillment: Fulfillment; prescription?: PrescriptionUpload | null },
    idempotencyKey: string
  ): Promise<PlacedOrder> {
    const response = await call('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({
        contact: input.contact,
        fulfillment: toFulfillmentRequest(input.fulfillment),
        payment: { method: paymentMethodFor(input.fulfillment) },
        ...prescriptionClaim(input.prescription),
      }),
    });
    return parse(response, orderSchema);
  },
  async orders(): Promise<OrderSummary[]> {
    return parse(await call('/api/orders'), orderSummariesSchema);
  },
  async placeGuestOrder(
    input: {
      cart: readonly CartLine[];
      contact: Contact;
      fulfillment: Fulfillment;
      prescription?: PrescriptionUpload | null;
    },
    idempotencyKey: string,
    guestToken: string
  ): Promise<PlacedOrder> {
    const response = await publicCall('/api/guest/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
        'X-Guest-Token': guestToken,
      },
      body: JSON.stringify({
        items: input.cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        contact: {
          fullName: input.contact.fullName,
          email: input.contact.email,
          phone: input.contact.phone,
        },
        fulfillment: toFulfillmentRequest(input.fulfillment),
        payment: { method: paymentMethodFor(input.fulfillment) },
        ...prescriptionClaim(input.prescription),
      }),
    });
    return parse(response, orderSchema);
  },
  async uploadPrescription(
    file: Blob,
    token: string,
    consentVersion: string,
    signedIn: boolean
  ): Promise<string> {
    const init: RequestInit = {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-Prescription-Token': token,
        'X-Health-Data-Consent': consentVersion,
      },
      body: file,
    };
    const response = signedIn
      ? await call('/api/prescriptions', init)
      : await publicCall('/api/prescriptions', init);
    return (await parse(response, z.object({ id: z.uuid() }))).id;
  },
  async guestOrder(id: string, guestToken: string): Promise<PlacedOrder> {
    return parse(
      await publicCall(`/api/guest/orders/${encodeURIComponent(id)}`, {
        headers: { 'X-Guest-Token': guestToken },
      }),
      orderSchema
    );
  },
  async order(id: string): Promise<PlacedOrder> {
    return parse(await call(`/api/orders/${encodeURIComponent(id)}`), orderSchema);
  },
};
