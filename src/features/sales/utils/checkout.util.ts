import { z } from 'zod';
import { phoneSchema } from '@/utils/phone.util';
import type { CartLine, Contact, Fulfillment, Pricing } from '../domain/Sales';

export const contactSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo.')
    .max(120, 'Usa como máximo 120 caracteres.'),
  phone: phoneSchema,
});
export const fulfillmentSchema = z.object({
  type: z.literal('pickup'),
  pickupPointId: z.uuid('Selecciona una botica para recoger tu pedido.'),
});
const CURRENCY = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
export const formatPrice = (cents: number): string => CURRENCY.format(cents / 100);
export const formatCount = (count: number, singular: string, plural: string): string =>
  `${count} ${count === 1 ? singular : plural}`;
/** Display-only estimate; the server recalculates every price and the total. */
export const calculatePricing = (cart: readonly CartLine[]): Pricing => {
  const subtotal = cart.reduce((sum, line) => sum + line.product.priceInCents * line.quantity, 0);
  return { subtotal, delivery: 0, total: subtotal };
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
/** Guests also need a valid email to receive and identify their order. */
export const validGuestContact = (contact: Contact | null): boolean =>
  validContact(contact) && guestEmailSchema.safeParse(contact?.email).success;
export const validFulfillment = (fulfillment: Fulfillment | null): boolean =>
  fulfillmentSchema.safeParse(fulfillment).success;
export const hasPrescriptionItems = (cart: readonly CartLine[]): boolean =>
  cart.some((line) => line.product.requiresPrescription);
export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_confirmation: 'Pendiente de recojo',
  preparing: 'En preparación',
  ready: 'Listo para recoger',
  completed: 'Entregado',
  expired_without_pickup: 'Venció sin recoger',
  cancelled: 'Cancelado',
};
