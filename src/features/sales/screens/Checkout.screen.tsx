import { useEffect, useRef, type FC } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useSalesStore } from '../state/sales.store';
import { accessibleStep, CHECKOUT_STEPS, earliestIncompleteStep } from '../state/checkout.state';
import { calculatePricing, formatCount, hasPrescriptionItems } from '../utils/checkout.util';
import { useUserSession } from '../../user/state/userSession.store';
import { checkoutFacade } from '../application/checkout.config';
import type { CheckoutFacade } from '../application/checkout.facade';
import type { CheckoutStep } from '../domain/Sales';
import { AccountStep } from '../components/AccountStep.component';
import { FulfillmentStep } from '../components/FulfillmentStep.component';
import { ReviewStep } from '../components/ReviewStep.component';
import { PriceSummary } from '../components/PriceSummary.component';

const TITLES: Record<CheckoutStep, string> = {
  account: 'Tus datos',
  fulfillment: 'Entrega',
  review: 'Revisa y confirma',
};
const CheckoutScreen: FC<{ facade?: CheckoutFacade }> = ({ facade = checkoutFacade }) => {
  const sales = useSalesStore((value) => value);
  const signedIn = useUserSession((session) => Boolean(session.user));
  const restored = useUserSession((session) => session.restored);
  const state = { ...sales, signedIn };
  const { step: requested } = useParams();
  const locked = sales.submitStatus === 'processing';
  const step = locked ? 'review' : accessibleStep(requested, state);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  if (!restored)
    return (
      <p role="status" className="p-8 text-center text-text-muted">
        Cargando…
      </p>
    );
  if (!state.cart.length || hasPrescriptionItems(state.cart))
    return <Navigate to="/carrito" replace />;
  if (requested !== step) return <Navigate to={`/checkout/${step}`} replace />;
  const steps = CHECKOUT_STEPS;
  return (
    <section className="mx-auto max-w-6xl px-6 py-10 max-md:px-4">
      {!locked ? (
        <Link
          to="/carrito"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-surface-text"
        >
          ← Volver al carrito
        </Link>
      ) : null}
      <nav aria-label="Pasos de compra" className="my-6">
        <ol className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {steps.map((entry, index) => {
            const current = entry === step;
            const complete =
              CHECKOUT_STEPS.indexOf(entry) < CHECKOUT_STEPS.indexOf(earliestIncompleteStep(state));
            const editable = !locked && !current && complete;
            const reachable =
              !locked &&
              !current &&
              CHECKOUT_STEPS.indexOf(entry) <=
                CHECKOUT_STEPS.indexOf(earliestIncompleteStep(state));
            const content = (
              <>
                <span className="flex min-w-0 items-center gap-2">
                  {complete && !current ? (
                    <svg
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  ) : null}
                  <span>
                    {index + 1}. {TITLES[entry]}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs">
                  {current ? 'Paso actual' : complete ? 'Completado' : 'Pendiente'}
                  {editable ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary px-2 py-1 font-semibold">
                      <svg
                        aria-hidden="true"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m15 5 4 4M4 20l4-1L20 7a3 3 0 0 0-4-4L4 15v5Z" />
                      </svg>
                      Editar
                    </span>
                  ) : null}
                </span>
              </>
            );
            return (
              <li
                key={entry}
                aria-current={current ? 'step' : undefined}
                className={`min-w-0 rounded-xl border text-sm ${current ? 'border-primary bg-primary-surface font-bold text-primary-surface-text' : complete ? 'border-primary bg-surface text-primary-surface-text' : 'border-border text-text-muted'}`}
              >
                {reachable ? (
                  <Link
                    to={`/checkout/${entry}`}
                    className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 transition-colors hover:bg-primary-surface"
                  >
                    {content}
                  </Link>
                ) : (
                  <span className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-3">
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-8 max-lg:grid-cols-1">
        <div className="min-w-0 rounded-xl border border-border bg-surface p-8 shadow-subtle max-sm:p-5">
          <h1 ref={heading} tabIndex={-1} className="mb-6 text-2xl font-bold text-text-main">
            {TITLES[step]}
          </h1>
          <fieldset disabled={locked} className="min-w-0">
            <legend className="sr-only">{TITLES[step]}</legend>
            {step === 'account' ? (
              <AccountStep />
            ) : step === 'fulfillment' ? (
              <FulfillmentStep />
            ) : (
              <ReviewStep facade={facade} />
            )}
          </fieldset>
        </div>
        <aside className="min-w-0 rounded-xl border border-border bg-surface p-6">
          <h2 className="mb-5 text-xl font-bold">Resumen de compra</h2>
          <p className="mb-4 text-sm text-text-muted">
            {formatCount(
              state.cart.reduce((sum, line) => sum + line.quantity, 0),
              'unidad',
              'unidades'
            )}{' '}
            · {formatCount(state.cart.length, 'producto', 'productos')}
          </p>
          <PriceSummary
            pricing={calculatePricing(state.cart, state.fulfillment)}
            method={state.fulfillment?.type ?? null}
          />
          <p className="mt-5 text-xs text-text-muted">
            {state.fulfillment?.type === 'delivery'
              ? 'Pagas en efectivo al recibir tu pedido.'
              : 'Pagas en efectivo al recoger o al recibir tu pedido.'}{' '}
            El total final lo calcula la botica al confirmar.
          </p>
        </aside>
      </div>
    </section>
  );
};
export default CheckoutScreen;
