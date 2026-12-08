import type { FC } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { playFeedback, prepareSound } from '@/utils/feedback.util';
import { useUserSession } from '../../user/state/userSession.store';
import type { CheckoutFacade } from '../application/checkout.facade';
import { useSalesStore } from '../state/sales.store';
import { calculatePricing, hasPrescriptionItems } from '../utils/checkout.util';
import { PrescriptionStep } from './PrescriptionStep.component';
import { OrderDetails, type OrderDestination } from './OrderDetails.component';
import { usePickupPoints } from '../hooks/usePickupPoints.hook';

const edit = (to: string, label: string) => (
  <Link
    to={to}
    className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-surface-text"
  >
    {label}
  </Link>
);

export const ReviewStep: FC<{ facade: CheckoutFacade }> = ({ facade }) => {
  const state = useSalesStore((value) => value);
  const email = useUserSession((session) => session.user?.email);
  const points = usePickupPoints();
  const navigate = useNavigate();
  if (!state.fulfillment || !state.contact) return null;
  const locked = state.submitStatus === 'processing';
  const { fulfillment } = state;
  const needsPrescription = hasPrescriptionItems(state.cart);
  const missingPrescription = needsPrescription && !state.prescription;
  const pricing = calculatePricing(state.cart, fulfillment);
  const destination: OrderDestination =
    fulfillment.type === 'delivery'
      ? { method: 'delivery', ...fulfillment }
      : {
          method: 'pickup',
          pickupPoint: points.data?.find((point) => point.id === fulfillment.pickupPointId),
        };
  return (
    <div className="space-y-6">
      <OrderDetails
        order={{
          items: state.cart.map(({ product, quantity }) => ({
            id: product.id,
            name: product.name,
            quantity,
            unitPriceInCents: product.priceInCents,
          })),
          destination,
          contact: { ...state.contact, ...(email ? { email } : {}) },
          subtotalInCents: pricing.subtotal,
          deliveryFeeInCents: pricing.delivery,
          totalInCents: pricing.total,
        }}
        actions={
          locked
            ? {}
            : {
                products: edit('/carrito', 'Editar'),
                pickup: edit('/checkout/fulfillment', 'Cambiar'),
                contact: edit('/checkout/account', 'Editar'),
              }
        }
      />
      {needsPrescription ? <PrescriptionStep /> : null}
      <div role="status" aria-atomic="true" className="text-sm text-primary-surface-text">
        {locked ? 'Confirmando tu pedido… No cierres esta ventana.' : ''}
      </div>
      {state.submitStatus === 'error' && state.submitError ? (
        <p role="alert" className="rounded-md border border-error p-4 text-sm text-error">
          {state.submitError}
        </p>
      ) : null}
      <p className="text-xs text-text-muted">
        El precio final lo confirma la botica al crear tu pedido.{' '}
        {fulfillment.type === 'delivery'
          ? 'Te llamaremos al celular si necesitamos ubicar tu dirección.'
          : 'Separamos los productos hasta que los recojas.'}
      </p>
      {missingPrescription ? (
        <p id="prescription-missing" className="text-sm font-semibold text-error">
          Sube la foto de tu receta para confirmar el pedido.
        </p>
      ) : null}
      <p className="text-xs text-text-muted">
        Usaremos tus datos solo para atender este pedido y enviarte la confirmación por correo.
        Consulta nuestra{' '}
        <Link
          to="/privacidad"
          target="_blank"
          rel="noopener"
          className="font-semibold text-primary-surface-text underline"
        >
          Política de privacidad
        </Link>
        .
      </p>
      <button
        type="button"
        disabled={locked || missingPrescription}
        aria-describedby={missingPrescription ? 'prescription-missing' : undefined}
        onClick={() => {
          prepareSound();
          void facade.confirmOrder().then((order) => {
            if (!order) {
              void playFeedback('error');
              return;
            }
            void playFeedback('order');
            navigate(`/pedido/${order.id}`, { replace: true });
          });
        }}
        className="min-h-12 w-full rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover disabled:opacity-50"
      >
        {locked ? 'Confirmando…' : 'Confirmar pedido'}
      </button>
    </div>
  );
};
