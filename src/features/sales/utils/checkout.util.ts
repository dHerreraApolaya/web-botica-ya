import { z } from 'zod';
import { phoneSchema } from '@/utils/phone.util';
import type { CartLine, Contact, Fulfillment, PaymentMethod, Pricing } from '../domain/Sales';

export const contactSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo.')
    .max(120, 'Usa como máximo 120 caracteres.'),
  phone: phoneSchema,
});
export const deliveryAddressSchema = z
  .string()
  .trim()
  .min(5, 'Ingresa tu dirección: calle, número y, si aplica, departamento.')
  .max(200, 'Usa como máximo 200 caracteres.');
export const deliveryReferenceSchema = z
  .string()
  .trim()
  .max(200, 'Usa como máximo 200 caracteres.');
export const fulfillmentSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('pickup'),
    pickupPointId: z.uuid('Selecciona una botica para recoger tu pedido.'),
  }),
  z.object({
    type: z.literal('delivery'),
    zoneId: z.uuid('Selecciona tu distrito.'),
    district: z.string().min(1),
    feeInCents: z.number().int().nonnegative(),
    address: deliveryAddressSchema,
    reference: deliveryReferenceSchema.optional(),
  }),
]);
const CURRENCY = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
export const formatPrice = (cents: number): string => CURRENCY.format(cents / 100);
export const formatCount = (count: number, singular: string, plural: string): string =>
  `${count} ${count === 1 ? singular : plural}`;
export const calculatePricing = (
  cart: readonly CartLine[],
  fulfillment: Fulfillment | null = null
): Pricing => {
  const subtotal = cart.reduce((sum, line) => sum + line.product.priceInCents * line.quantity, 0);
  const delivery = fulfillment?.type === 'delivery' ? fulfillment.feeInCents : 0;
  return { subtotal, delivery, total: subtotal + delivery };
};
export const paymentMethodFor = (fulfillment: Fulfillment): PaymentMethod =>
  fulfillment.type === 'delivery' ? 'cash_on_delivery' : 'cash_on_pickup';
export const toFulfillmentRequest = (fulfillment: Fulfillment) =>
  fulfillment.type === 'pickup'
    ? { type: 'pickup' as const, pickupPointId: fulfillment.pickupPointId }
    : {
        type: 'delivery' as const,
        zoneId: fulfillment.zoneId,
        address: fulfillment.address,
        ...(fulfillment.reference ? { reference: fulfillment.reference } : {}),
      };
export const validQuantity = (quantity: number, maximum: number): boolean =>
  Number.isInteger(quantity) && quantity >= 1 && quantity <= maximum;
export const guestEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Ingresa un correo válido, por ejemplo nombre@correo.com.').max(254));
export const validContact = (contact: Contact | null): boolean =>
  contactSchema.safeParse(contact).success;
export const validGuestContact = (contact: Contact | null): boolean =>
  validContact(contact) && guestEmailSchema.safeParse(contact?.email).success;
export const validFulfillment = (fulfillment: Fulfillment | null): boolean =>
  fulfillmentSchema.safeParse(fulfillment).success;
export const hasPrescriptionItems = (cart: readonly CartLine[]): boolean =>
  cart.some((line) => line.product.requiresPrescription);
export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_prescription: 'Receta en revisión',
  pending_confirmation: 'Recibido por la botica',
  in_transit: 'En camino',
  preparing: 'En preparación',
  ready: 'Listo para recoger',
  completed: 'Entregado',
  expired_without_pickup: 'Venció sin recoger',
  cancelled: 'Cancelado',
};
