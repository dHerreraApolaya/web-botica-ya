import type { FC } from 'react';
import type { Fulfillment, Pricing } from '../domain/Sales';
import { formatPrice } from '../utils/checkout.util';

interface PriceSummaryProps {
  pricing: Pricing;
  method: Fulfillment['type'] | null;
}

const shippingRow = (method: PriceSummaryProps['method'], delivery: number) => {
  if (method === 'delivery')
    return { label: 'Delivery', value: delivery ? formatPrice(delivery) : 'Gratis' };
  if (method === 'pickup') return { label: 'Recojo en botica', value: 'Gratis' };
  return { label: 'Entrega', value: 'Recojo gratis o delivery' };
};

export const PriceSummary: FC<PriceSummaryProps> = ({ pricing, method }) => {
  const shipping = shippingRow(method, pricing.delivery);
  return (
    <dl className="space-y-3 text-sm text-text-muted">
      <div className="flex justify-between gap-3">
        <dt>Subtotal</dt>
        <dd>{formatPrice(pricing.subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt>{shipping.label}</dt>
        <dd className="text-right">{shipping.value}</dd>
      </div>
      <div className="flex justify-between gap-3 border-t border-border pt-4 text-lg font-bold text-text-main">
        <dt>Total</dt>
        <dd>{formatPrice(pricing.total)}</dd>
      </div>
    </dl>
  );
};
