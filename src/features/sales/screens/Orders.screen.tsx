import { useQuery } from '@tanstack/react-query';
import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { useUserSession } from '../../user/state/userSession.store';
import { OrdersApiError, ordersApi } from '../data/ordersApi';
import { guestOrders } from '../data/guestOrders';
import { ORDER_STATUS_LABELS, formatPrice } from '../utils/checkout.util';

const OrdersScreen: FC = () => {
  const restored = useUserSession((session) => session.restored);
  const signedIn = useUserSession((session) => Boolean(session.user));
  const orders = useQuery({
    queryKey: ['orders'],
    queryFn: () => ordersApi.orders(),
    enabled: restored && signedIn,
  });
  const deviceOrders = guestOrders.list();

  return (
    <section className="mx-auto max-w-3xl px-6 py-12 max-md:px-4">
      <h1 className="text-3xl font-extrabold">Mis pedidos</h1>
      {!restored || (signedIn && orders.isPending) ? (
        <p role="status" className="mt-6 text-text-muted">
          Cargando tus pedidos…
        </p>
      ) : !signedIn ? (
        <div className="mt-6 space-y-4">
          {deviceOrders.length ? (
            <div>
              <h2 className="text-lg font-bold">Pedidos hechos en este dispositivo</h2>
              <ul className="mt-3 space-y-3">
                {deviceOrders.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      to={`/pedido/${entry.id}`}
                      className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-5 hover:bg-surface-hover"
                    >
                      <span className="font-bold">
                        Pedido N.° {entry.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-sm text-text-muted">
                        {new Date(entry.createdAt).toLocaleString('es-PE', {
                          timeZone: 'America/Lima',
                        })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="rounded-lg border border-border bg-surface p-6">
            <p>Ingresa con tu cuenta para ver todos tus pedidos.</p>
            <Link
              to="/iniciar-sesion"
              className="mt-4 inline-flex min-h-12 items-center rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast"
            >
              Ingresar
            </Link>
          </div>
        </div>
      ) : orders.isError ? (
        <p role="alert" className="mt-6 rounded-md border border-error p-4 text-error">
          {orders.error instanceof OrdersApiError
            ? orders.error.message
            : 'No pudimos cargar tus pedidos. Inténtalo nuevamente.'}
        </p>
      ) : orders.data!.length === 0 ? (
        <div className="mt-6 rounded-lg border border-border bg-surface p-6">
          <p>Todavía no tienes pedidos.</p>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-12 items-center rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast"
          >
            Buscar productos
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.data!.map((order) => (
            <li key={order.id}>
              <Link
                to={`/pedido/${order.id}`}
                className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-5 hover:bg-surface-hover"
              >
                <span>
                  <span className="block font-bold">
                    Pedido N.° {order.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="text-sm text-text-muted">
                    {new Date(order.createdAt).toLocaleString('es-PE', {
                      timeZone: 'America/Lima',
                    })}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-bold">{formatPrice(order.totalInCents)}</span>
                  <span className="text-sm text-primary-surface-text">
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default OrdersScreen;
