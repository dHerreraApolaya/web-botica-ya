import type { Product } from '../../products/domain/Product';

export interface CartLine {
  readonly product: Product;
  readonly quantity: number;
}
/** Signed-in customers use their account email; guests type it in checkout. */
export interface Contact {
  readonly fullName: string;
  readonly phone: string;
  readonly email?: string;
}
/** Today only pickup at a pharmacy is offered; delivery returns with its fee and zones. */
export interface Fulfillment {
  readonly type: 'pickup';
  readonly pickupPointId: string;
}
export type PaymentMethod = 'cash_on_pickup';
export type CheckoutStep = 'account' | 'fulfillment' | 'review';
export interface Pricing {
  readonly subtotal: number;
  readonly delivery: number;
  readonly total: number;
}
export interface PickupPoint {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly district: string;
  readonly schedule: string;
}
export interface PlacedOrder {
  readonly id: string;
  readonly status: string;
  readonly createdAt: string;
  readonly contact: { readonly fullName: string; readonly email: string; readonly phone: string };
  readonly subtotalInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly items: readonly {
    readonly productId: string;
    readonly sku: string;
    readonly name: string;
    readonly quantity: number;
    readonly unitPriceInCents: number;
  }[];
  readonly fulfillment: {
    readonly method: 'pickup';
    readonly status: string;
    readonly pickupPoint: PickupPoint;
  };
  readonly payment: {
    readonly method: 'cash';
    readonly status: string;
    readonly amountInCents: number;
  };
}
export interface CheckoutContext {
  readonly cart: readonly CartLine[];
  readonly signedIn: boolean;
  readonly fulfillment: Fulfillment | null;
  readonly contact: Contact | null;
}
