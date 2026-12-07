import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, type FC } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUserSession } from '../../user/state/userSession.store';
import { OrdersApiError, ordersApi } from '../data/ordersApi';
import { guestOrders } from '../data/guestOrders';
import { OrderDetails } from '../components/OrderDetails.component';
import { ReceiptButton } from '../components/ReceiptButton.component';
import { ORDER_STATUS_LABELS, formatPrice } from '../utils/checkout.util';

const OrderScreen: FC = () => {
  const { id = '' } = useParams();
  const restored = useUserSession((session) => session.restored);
  const signedIn = useUserSession((session) => Boolean(session.user));
  const guestToken = guestOrders.tokenFor(id);
  const canRead = Boolean(guestToken) || signedIn;
  const order = useQuery({
    queryKey: ['order', id, guestToken ? 'guest' : 'customer'],
    queryFn: () => (guestToken ? ordersApi.guestOrder(id, guestToken) : ordersApi.order(id)),
    enabled: restored && canRead,
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const loadedId = order.data?.id;
  useEffect(() => {
    if (loadedId) heading.current?.focus({ preventScroll: true });
  }, [loadedId]);

  if (!restored || (canRead && order.isPending))
    return (
      <p role="status" className="p-8 text-center text-text-muted">
        Cargando tu pedido…
      </p>
    );
  if (!canRead || order.isError)
    return (
      <section className="mx-auto max-w-3xl px-6 py-12 text-center max-md:px-4">
        <h1 className="text-2xl font-bold">No pudimos mostrar este pedido</h1>
        <p className="mt-3 text-text-muted">
          {!canRead
            ? 'Ábrelo desde el dispositivo donde lo hiciste, o ingresa con tu cuenta.'
            : order.error instanceof OrdersApiError
              ? order.error.message
              : 'Inténtalo nuevamente en unos segundos.'}
        </p>
        <Link
          to={signedIn ? '/' : '/iniciar-sesion'}
          className="mt-6 inline-flex min-h-12 items-center rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast"
        >
          {signedIn ? 'Volver a la tienda' : 'Ingresar'}
        </Link>
      </section>
    );

  const data = order.data!;
  const shortId = data.id.slice(0, 8).toUpperCase();
  return (
    <section className="mx-auto max-w-3xl px-6 py-12 max-md:px-4">
      <div className="mb-8 rounded-xl bg-primary-surface p-6 text-primary-surface-text">
        <p className="text-sm font-semibold">{ORDER_STATUS_LABELS[data.status] ?? data.status}</p>
        <h1 ref={heading} tabIndex={-1} className="mt-2 text-3xl font-extrabold outline-none">
          ¡Pedido recibido!
        </h1>
        <p className="mt-3 font-bold">Pedido N.° {shortId}</p>
        {data.prescription ? (
          <p className="mt-2 text-sm font-semibold">
            Un químico farmacéutico revisará tu receta antes de preparar tu pedido.
          </p>
        ) : null}
        <p className="mt-2 text-sm">
          {data.fulfillment.method === 'delivery'
            ? `Lo llevamos a ${data.fulfillment.address}, ${data.fulfillment.district}. Pagas ${formatPrice(data.totalInCents)} en efectivo al recibirlo.`
            : `${data.prescription ? 'Cuando la receta esté aprobada, acércate' : 'Acércate'} a ${data.fulfillment.pickupPoint.name} con tu número de pedido y paga ${formatPrice(data.totalInCents)} en efectivo al recoger.`}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface p-6">
        <OrderDetails
          order={{
            items: data.items.map((item) => ({
              id: item.productId,
              name: item.name,
              quantity: item.quantity,
              unitPriceInCents: item.unitPriceInCents,
            })),
            destination: data.fulfillment,
            contact: data.contact,
            subtotalInCents: data.subtotalInCents,
            deliveryFeeInCents: data.deliveryFeeInCents,
            totalInCents: data.totalInCents,
          }}
        />
      </div>
      <p className="mt-4 text-xs text-text-muted">
        Hecho el {new Date(data.createdAt).toLocaleString('es-PE', { timeZone: 'America/Lima' })}
      </p>
      <div className="mt-6 flex flex-wrap gap-3 max-sm:flex-col">
        <ReceiptButton order={data} />
        <Link
          to="/"
          className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover"
        >
          Seguir comprando
        </Link>
      </div>
    </section>
  );
};
export default OrderScreen;
