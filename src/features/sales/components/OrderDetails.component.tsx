import type { FC, ReactNode } from 'react';
import type { PickupPoint } from '../domain/Sales';
import { formatPrice } from '../utils/checkout.util';
import { PriceSummary } from './PriceSummary.component';

export interface OrderDetailsView {
  readonly items: readonly {
    id: string;
    name: string;
    quantity: number;
    unitPriceInCents: number;
  }[];
  readonly pickupPoint: PickupPoint | undefined;
  readonly contact: { fullName: string; phone: string; email?: string };
  readonly totalInCents: number;
  readonly subtotalInCents: number;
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

export const OrderDetails: FC<{
  order: OrderDetailsView;
  actions?: { products?: ReactNode; pickup?: ReactNode; contact?: ReactNode };
}> = ({ order, actions = {} }) => (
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
    <Section title="Recojo en botica" action={actions.pickup}>
      {order.pickupPoint ? (
        <>
          <p className="font-semibold text-text-main">{order.pickupPoint.name}</p>
          <p>
            {order.pickupPoint.address}, {order.pickupPoint.district}
          </p>
          <p>{order.pickupPoint.schedule}</p>
        </>
      ) : (
        <p>Botica por confirmar</p>
      )}
    </Section>
    <Section title="Quién recoge" action={actions.contact}>
      <p>{order.contact.fullName}</p>
      <p>{order.contact.phone}</p>
      {order.contact.email ? <p>{order.contact.email}</p> : null}
    </Section>
    <Section title="Pago">
      <p className="font-semibold text-text-main">Efectivo al recoger</p>
      <p>Pagas {formatPrice(order.totalInCents)} en la botica cuando recojas tu pedido.</p>
    </Section>
    <PriceSummary
      pricing={{ subtotal: order.subtotalInCents, delivery: 0, total: order.totalInCents }}
      fulfillmentChosen
    />
  </div>
);
