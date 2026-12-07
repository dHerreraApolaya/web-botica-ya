import type { FC, ReactNode } from 'react';
import type { PickupPoint } from '../domain/Sales';
import { formatPrice } from '../utils/checkout.util';
import { PriceSummary } from './PriceSummary.component';

export type OrderDestination =
  | { readonly method: 'pickup'; readonly pickupPoint: PickupPoint | undefined }
  | {
      readonly method: 'delivery';
      readonly address: string;
      readonly district: string;
      readonly reference?: string | null;
    };

export interface OrderDetailsView {
  readonly items: readonly {
    id: string;
    name: string;
    quantity: number;
    unitPriceInCents: number;
  }[];
  readonly destination: OrderDestination;
  readonly contact: { fullName: string; phone: string; email?: string };
  readonly subtotalInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
}

const Section: FC<{ title: string; action?: ReactNode; children: ReactNode }> = ({
  title,
  action,
  children,
}) => (
  <section>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {action}
    </div>
    <div className="mt-2 break-words text-sm text-text-muted">{children}</div>
  </section>
);

const Destination: FC<{ destination: OrderDestination }> = ({ destination }) => {
  if (destination.method === 'delivery')
    return (
      <>
        <p className="font-semibold text-text-main">{destination.address}</p>
        <p>{destination.district}</p>
        {destination.reference ? <p>Referencia: {destination.reference}</p> : null}
      </>
    );
  if (!destination.pickupPoint) return <p>Botica por confirmar</p>;
  return (
    <>
      <p className="font-semibold text-text-main">{destination.pickupPoint.name}</p>
      <p>
        {destination.pickupPoint.address}, {destination.pickupPoint.district}
      </p>
      <p>{destination.pickupPoint.schedule}</p>
    </>
  );
};

export const OrderDetails: FC<{
  order: OrderDetailsView;
  actions?: { products?: ReactNode; pickup?: ReactNode; contact?: ReactNode };
}> = ({ order, actions = {} }) => {
  const delivery = order.destination.method === 'delivery';
  return (
    <div className="space-y-6">
      <Section title="Productos" action={actions.products}>
        <ul className="divide-y divide-border text-text-main">
          {order.items.map((line) => (
            <li key={line.id} className="flex flex-wrap justify-between gap-3 py-3">
              <span className="min-w-0 break-words">
                {line.name} × {line.quantity}
              </span>
              <strong>{formatPrice(line.unitPriceInCents * line.quantity)}</strong>
            </li>
          ))}
        </ul>
      </Section>
      <Section
        title={delivery ? 'Delivery a domicilio' : 'Recojo en botica'}
        action={actions.pickup}
      >
        <Destination destination={order.destination} />
      </Section>
      <Section title={delivery ? 'Quién recibe' : 'Quién recoge'} action={actions.contact}>
        <p>{order.contact.fullName}</p>
        <p>{order.contact.phone}</p>
        {order.contact.email ? <p>{order.contact.email}</p> : null}
      </Section>
      <Section title="Pago">
        <p className="font-semibold text-text-main">
          {delivery ? 'Efectivo contra entrega' : 'Efectivo al recoger'}
        </p>
        <p>
          {delivery
            ? `Pagas ${formatPrice(order.totalInCents)} al recibir tu pedido.`
            : `Pagas ${formatPrice(order.totalInCents)} en la botica cuando recojas tu pedido.`}
        </p>
      </Section>
      <PriceSummary
        pricing={{
          subtotal: order.subtotalInCents,
          delivery: order.deliveryFeeInCents,
          total: order.totalInCents,
        }}
        method={order.destination.method}
      />
    </div>
  );
};
