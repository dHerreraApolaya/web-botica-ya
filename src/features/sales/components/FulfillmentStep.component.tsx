import { useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { playFeedback } from '@/utils/feedback.util';
import { usePickupPoints } from '../hooks/usePickupPoints.hook';
import { useSalesStore } from '../state/sales.store';

export const FulfillmentStep: FC = () => {
  const saved = useSalesStore((state) => state.fulfillment);
  const save = useSalesStore((state) => state.setFulfillment);
  const navigate = useNavigate();
  const points = usePickupPoints();
  const [selected, setSelected] = useState<string | null>(saved?.pickupPointId ?? null);
  const [error, setError] = useState<string | null>(null);
  const choice = selected ?? (points.data?.length === 1 ? points.data[0]!.id : null);

  if (points.isPending)
    return (
      <div role="status" className="space-y-3" aria-label="Cargando boticas">
        <div className="h-20 animate-pulse rounded-lg bg-surface-hover" />
        <span className="sr-only">Cargando boticas…</span>
      </div>
    );
  if (points.isError || !points.data.length)
    return (
      <div role="alert" className="rounded-md border border-error p-4 text-sm text-error">
        <p>
          {points.isError
            ? 'No pudimos cargar las boticas de recojo.'
            : 'Por ahora no hay boticas disponibles para recojo.'}
        </p>
        <button
          type="button"
          onClick={() => void points.refetch()}
          className="mt-3 inline-flex min-h-11 items-center font-semibold underline"
        >
          Reintentar
        </button>
      </div>
    );

  return (
    <form
      noValidate
      aria-label="Recojo en botica"
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!choice) {
          setError('Selecciona una botica para recoger tu pedido.');
          void playFeedback('error');
          return;
        }
        save({ type: 'pickup', pickupPointId: choice });
        navigate('/checkout/review');
      }}
    >
      <p className="text-sm text-text-muted">
        Recoges tu pedido en botica y pagas en efectivo al recogerlo. El recojo es gratis.
      </p>
      <fieldset className="space-y-3" aria-describedby={error ? 'pickup-error' : undefined}>
        <legend className="mb-3 font-semibold">Botica de recojo</legend>
        {points.data.map((point) => (
          <label
            key={point.id}
            className="flex min-h-14 cursor-pointer gap-3 rounded-lg border border-border p-4 has-checked:border-primary has-checked:bg-primary-surface"
          >
            <input
              type="radio"
              name="pickup-point"
              value={point.id}
              checked={choice === point.id}
              onChange={() => {
                setSelected(point.id);
                setError(null);
              }}
              className="mt-1 shrink-0"
            />
            <span className="min-w-0 text-sm">
              <strong className="block">{point.name}</strong>
              <span className="mt-1 block">
                {point.address}, {point.district}
              </span>
              <span className="mt-1 block text-text-muted">{point.schedule}</span>
            </span>
          </label>
        ))}
        {error ? (
          <p id="pickup-error" role="alert" className="text-sm text-error">
            {error}
          </p>
        ) : null}
      </fieldset>
      <button
        type="submit"
        className="min-h-12 w-full rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover sm:w-auto"
      >
        Revisar pedido
      </button>
    </form>
  );
};
