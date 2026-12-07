import { playFeedback } from '@/utils/feedback.util';
import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { useSalesStore } from '../state/sales.store';
import { calculatePricing, formatPrice, hasPrescriptionItems } from '../utils/checkout.util';
import { earliestIncompleteStep } from '../state/checkout.state';
import { useUserSession } from '../../user/state/userSession.store';
import { PriceSummary } from '../components/PriceSummary.component';
import { ProductImage } from '../../products/components/ProductImage.component';

const CartScreen: FC = () => {
  const state = useSalesStore((value) => value);
  const signedIn = useUserSession((session) => Boolean(session.user));
  const locked = state.submitStatus === 'processing';
  const needsPrescription = hasPrescriptionItems(state.cart);
  return (
    <section className="mx-auto max-w-6xl px-6 py-12 max-md:px-4">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center font-semibold text-primary-surface-text"
      >
        ← Seguir comprando
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold text-text-main">Tu carrito</h1>
      <p className="mt-2 text-sm text-text-muted">
        Recoges en botica o lo recibes en casa, y pagas en efectivo.
      </p>
      {state.cart.length === 0 ? (
        <div className="mt-8 rounded-xl border border-border bg-surface p-8 text-center">
          <h2 className="text-xl font-bold">Tu carrito está vacío</h2>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary-surface-text"
          >
            Buscar productos
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-8 max-md:grid-cols-1">
          <div className="space-y-4">
            {state.cart.map(({ product, quantity }) => (
              <article
                key={product.id}
                className="flex min-w-0 gap-4 rounded-lg border border-border bg-surface p-5 max-sm:flex-col"
              >
                <ProductImage product={product} className="h-24 w-24 shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-lg font-bold">{product.name}</h2>
                  <p className="mt-1 text-sm text-text-muted">
                    {product.presentation} · {formatPrice(product.priceInCents)} por unidad
                  </p>
                  {product.requiresPrescription ? (
                    <p className="mt-2 text-sm font-semibold text-primary-surface-text">
                      Requiere receta médica: la subes al confirmar el pedido.
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                    <div
                      className="flex items-center gap-3"
                      role="group"
                      aria-label={`Cantidad de ${product.name}`}
                    >
                      <button
                        type="button"
                        aria-label={`Restar ${product.name}`}
                        disabled={locked || quantity === 1}
                        onClick={() => {
                          if (state.changeQuantity(product.id, quantity - 1))
                            void playFeedback('remove');
                        }}
                        className="min-h-11 min-w-11 rounded-md border border-border disabled:opacity-50"
                      >
                        −
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Sumar ${product.name}`}
                        disabled={locked || quantity >= product.availableQuantity}
                        onClick={() => {
                          if (state.changeQuantity(product.id, quantity + 1))
                            void playFeedback('cart');
                        }}
                        className="min-h-11 min-w-11 rounded-md border border-border disabled:opacity-50"
                      >
                        +
                      </button>
                    </div>
                    <p className="font-bold">{formatPrice(product.priceInCents * quantity)}</p>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        state.removeProduct(product.id);
                        void playFeedback('remove');
                      }}
                      aria-label={`Eliminar ${product.name}`}
                      className="min-h-11 px-3 text-sm font-semibold text-error disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-text-muted">
                    {product.availableQuantity > 0
                      ? `Disponibles: ${product.availableQuantity}`
                      : 'Sin stock por ahora'}
                  </p>
                </div>
              </article>
            ))}
          </div>
          <aside className="rounded-xl border border-border bg-surface p-6">
            <h2 className="mb-6 text-xl font-bold">Resumen de compra</h2>
            <PriceSummary
              pricing={calculatePricing(state.cart, state.fulfillment)}
              method={state.fulfillment?.type ?? null}
            />
            {locked ? (
              <p role="status" className="mt-5 text-sm">
                Estamos confirmando tu pedido. Espera para editar el carrito.
              </p>
            ) : (
              <Link
                to={`/checkout/${earliestIncompleteStep({ ...state, signedIn })}`}
                className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-md bg-primary px-4 py-3 font-semibold text-primary-contrast"
              >
                Continuar compra
              </Link>
            )}
            {needsPrescription && !locked ? (
              <p className="mt-4 text-sm text-text-muted">
                Tu carrito tiene productos con receta. Te pediremos una foto de la receta antes de
                confirmar.
              </p>
            ) : null}
          </aside>
        </div>
      )}
    </section>
  );
};
export default CartScreen;
