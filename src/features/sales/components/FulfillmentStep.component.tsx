import { useState, type FC, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckoutField } from '@/components/ui/molecules/CheckoutField.component';
import { playFeedback } from '@/utils/feedback.util';
import type { DeliveryZone, Fulfillment } from '../domain/Sales';
import { useDeliveryZones } from '../hooks/useDeliveryZones.hook';
import { usePickupPoints } from '../hooks/usePickupPoints.hook';
import { useSalesStore } from '../state/sales.store';
import { calculatePricing } from '../utils/checkout.util';
import {
  deliveryAddressSchema,
  deliveryReferenceSchema,
  formatPrice,
} from '../utils/checkout.util';

type Method = Fulfillment['type'];
type FieldErrors = Partial<Record<'pickup' | 'zone' | 'address' | 'reference', string>>;

const OPTION_CLASS =
  'flex min-h-14 cursor-pointer gap-3 rounded-lg border border-border p-4 has-checked:border-primary has-checked:bg-primary-surface has-disabled:cursor-not-allowed has-disabled:opacity-60';

const LoadFailure: FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div role="alert" className="rounded-md border border-error p-4 text-sm text-error">
    <p>{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-3 inline-flex min-h-11 items-center font-semibold underline"
    >
      Reintentar
    </button>
  </div>
);

const FieldError: FC<{ id: string; children: ReactNode }> = ({ id, children }) => (
  <p id={id} role="alert" className="text-sm text-error">
    {children}
  </p>
);

const lowestFee = (zones: readonly DeliveryZone[]): number =>
  Math.min(...zones.map((zone) => zone.feeInCents));

export const FulfillmentStep: FC = () => {
  const saved = useSalesStore((state) => state.fulfillment);
  const save = useSalesStore((state) => state.setFulfillment);
  const subtotal = useSalesStore((state) => calculatePricing(state.cart).subtotal);
  const navigate = useNavigate();
  const points = usePickupPoints();
  const zones = useDeliveryZones();
  const [method, setMethod] = useState<Method>(saved?.type ?? 'pickup');
  const [pickupId, setPickupId] = useState<string | null>(
    saved?.type === 'pickup' ? saved.pickupPointId : null
  );
  const [zoneId, setZoneId] = useState(saved?.type === 'delivery' ? saved.zoneId : '');
  const [address, setAddress] = useState(saved?.type === 'delivery' ? saved.address : '');
  const [reference, setReference] = useState(
    saved?.type === 'delivery' ? (saved.reference ?? '') : ''
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const pickupChoice = pickupId ?? (points.data?.length === 1 ? points.data[0]!.id : null);
  const deliveryOffered = Boolean(zones.data?.length);

  if (points.isPending || zones.isPending)
    return (
      <div role="status" className="space-y-3" aria-label="Cargando opciones de entrega">
        <div className="h-20 animate-pulse rounded-lg bg-surface-hover" />
        <span className="sr-only">Cargando opciones de entrega…</span>
      </div>
    );

  const submit = () => {
    if (method === 'pickup') {
      if (!pickupChoice) return { pickup: 'Selecciona una botica para recoger tu pedido.' };
      save({ type: 'pickup', pickupPointId: pickupChoice });
      return null;
    }
    const zone = zones.data?.find((item) => item.id === zoneId);
    const parsedAddress = deliveryAddressSchema.safeParse(address);
    const parsedReference = deliveryReferenceSchema.safeParse(reference);
    const belowMinimum = zone !== undefined && subtotal < zone.minOrderInCents;
    const found: FieldErrors = {
      ...(zone ? {} : { zone: 'Selecciona tu distrito.' }),
      ...(belowMinimum
        ? {
            zone: `El pedido mínimo para delivery es ${formatPrice(zone.minOrderInCents)}. Agrega productos o elige recojo en botica.`,
          }
        : {}),
      ...(parsedAddress.success ? {} : { address: parsedAddress.error.issues[0]?.message }),
      ...(parsedReference.success ? {} : { reference: parsedReference.error.issues[0]?.message }),
    };
    if (!zone || belowMinimum || !parsedAddress.success || !parsedReference.success) return found;
    save({
      type: 'delivery',
      zoneId: zone.id,
      district: zone.district,
      feeInCents: zone.feeInCents,
      address: parsedAddress.data,
      ...(parsedReference.data ? { reference: parsedReference.data } : {}),
    });
    return null;
  };

  return (
    <form
      noValidate
      aria-label="Entrega"
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        const found = submit();
        if (found) {
          setErrors(found);
          void playFeedback('error');
          const first = event.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]');
          first?.focus();
          return;
        }
        navigate('/checkout/review');
      }}
    >
      <fieldset className="space-y-3">
        <legend className="mb-3 font-semibold">¿Cómo quieres recibir tu pedido?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={OPTION_CLASS}>
            <input
              type="radio"
              name="fulfillment-method"
              value="pickup"
              checked={method === 'pickup'}
              onChange={() => {
                setMethod('pickup');
                setErrors({});
              }}
              className="mt-1 shrink-0"
            />
            <span className="text-sm">
              <strong className="block">Recojo en botica</strong>
              <span className="mt-1 block text-text-muted">
                Gratis. Pagas en efectivo al recoger.
              </span>
            </span>
          </label>
          <label className={OPTION_CLASS}>
            <input
              type="radio"
              name="fulfillment-method"
              value="delivery"
              checked={method === 'delivery'}
              disabled={!deliveryOffered}
              onChange={() => {
                setMethod('delivery');
                setErrors({});
              }}
              className="mt-1 shrink-0"
            />
            <span className="text-sm">
              <strong className="block">Delivery a domicilio</strong>
              <span className="mt-1 block text-text-muted">
                {deliveryOffered
                  ? `Desde ${formatPrice(lowestFee(zones.data!))}. Pagas en efectivo al recibir.`
                  : zones.isError
                    ? 'No pudimos cargar los distritos de delivery.'
                    : 'Por ahora no hay delivery disponible.'}
              </span>
            </span>
          </label>
        </div>
        {zones.isError ? (
          <button
            type="button"
            onClick={() => void zones.refetch()}
            className="inline-flex min-h-11 items-center text-sm font-semibold underline"
          >
            Reintentar delivery
          </button>
        ) : null}
      </fieldset>

      {method === 'pickup' ? (
        points.isError || !points.data?.length ? (
          <LoadFailure
            message={
              points.isError
                ? 'No pudimos cargar las boticas de recojo.'
                : 'Por ahora no hay boticas disponibles para recojo.'
            }
            onRetry={() => void points.refetch()}
          />
        ) : (
          <fieldset
            className="space-y-3"
            aria-describedby={errors.pickup ? 'pickup-error' : undefined}
          >
            <legend className="mb-3 font-semibold">Botica de recojo</legend>
            {points.data.map((point) => (
              <label key={point.id} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="pickup-point"
                  value={point.id}
                  checked={pickupChoice === point.id}
                  aria-invalid={Boolean(errors.pickup)}
                  onChange={() => {
                    setPickupId(point.id);
                    setErrors({});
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
            {errors.pickup ? <FieldError id="pickup-error">{errors.pickup}</FieldError> : null}
          </fieldset>
        )
      ) : (
        <fieldset className="space-y-5">
          <legend className="mb-1 font-semibold">Dirección de entrega</legend>
          <div className="min-w-0">
            <label
              htmlFor="delivery-zone"
              className="mb-2 block text-sm font-semibold text-text-main"
            >
              Distrito
            </label>
            <select
              id="delivery-zone"
              required
              value={zoneId}
              aria-invalid={Boolean(errors.zone)}
              aria-describedby={errors.zone ? 'delivery-zone-error' : undefined}
              onChange={(event) => {
                setZoneId(event.target.value);
                setErrors((current) => ({ ...current, zone: undefined }));
              }}
              className="min-h-12 w-full min-w-0 rounded-md border border-border bg-surface px-4 py-3 text-base text-text-main"
            >
              <option value="">Selecciona tu distrito</option>
              {zones.data?.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.district} · delivery {formatPrice(zone.feeInCents)}
                </option>
              ))}
            </select>
            {errors.zone ? (
              <p id="delivery-zone-error" className="mt-2 text-sm text-error">
                {errors.zone}
              </p>
            ) : null}
          </div>
          <CheckoutField
            id="delivery-address"
            label="Dirección"
            autoComplete="street-address"
            required
            maxLength={200}
            placeholder="Ej. Av. Huaylas 123, dpto. 401"
            value={address}
            error={errors.address}
            onChange={(event) => setAddress(event.target.value)}
          />
          <CheckoutField
            id="delivery-reference"
            label="Referencia (opcional)"
            maxLength={200}
            placeholder="Ej. frente al parque, puerta verde"
            value={reference}
            error={errors.reference}
            onChange={(event) => setReference(event.target.value)}
          />
          <p className="text-sm text-text-muted">
            Solo hacemos delivery a los distritos de la lista, con un pedido mínimo de{' '}
            {formatPrice(Math.min(...(zones.data ?? []).map((zone) => zone.minOrderInCents)))}.
            Pagas en efectivo al recibir tu pedido.
          </p>
        </fieldset>
      )}

      <button
        type="submit"
        className="min-h-12 w-full rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover sm:w-auto"
      >
        Revisar pedido
      </button>
    </form>
  );
};
