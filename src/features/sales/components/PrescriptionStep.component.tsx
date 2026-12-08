import { useEffect, useId, useState, type FC } from 'react';
import { playFeedback, prepareSound } from '@/utils/feedback.util';
import { useUserSession } from '../../user/state/userSession.store';
import { OrdersApiError, ordersApi } from '../data/ordersApi';
import { newGuestToken } from '../data/guestOrders';
import { useSalesStore } from '../state/sales.store';
import { fitPrescriptionPhoto } from '../utils/prescriptionImage.util';

export const HEALTH_DATA_CONSENT_VERSION = 'datos-salud-v1';
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

type Upload = (file: Blob, token: string, consent: string, signedIn: boolean) => Promise<string>;

export const PrescriptionStep: FC<{ upload?: Upload; prepare?: (file: Blob) => Promise<Blob> }> = ({
  upload = ordersApi.uploadPrescription,
  prepare = fitPrescriptionPhoto,
}) => {
  const saved = useSalesStore((state) => state.prescription);
  const setPrescription = useSalesStore((state) => state.setPrescription);
  const locked = useSalesStore((state) => state.submitStatus === 'processing');
  const signedIn = useUserSession((session) => Boolean(session.user));
  const [consent, setConsent] = useState(Boolean(saved));
  const [status, setStatus] = useState<'idle' | 'uploading' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const inputId = useId();
  const consentId = useId();

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const fail = (text: string) => {
    setStatus('error');
    setMessage(text);
    void playFeedback('error');
  };

  const choose = async (file: File | undefined) => {
    if (!file) return;
    prepareSound();
    if (!consent) return fail('Acepta el uso de tu receta para poder subirla.');
    if (!ACCEPTED.includes(file.type))
      return fail('Sube una foto de la receta en JPG, PNG o WebP.');
    if (file.size > MAX_BYTES) return fail('La foto supera los 10 MB. Prueba con una más liviana.');
    setStatus('uploading');
    setMessage(null);
    const token = newGuestToken();
    let photo: Blob;
    try {
      photo = await prepare(file);
    } catch {
      return fail('No pudimos procesar la foto. Prueba con otra más liviana.');
    }
    try {
      const id = await upload(photo, token, HEALTH_DATA_CONSENT_VERSION, signedIn);
      setPrescription({ id, token, fileName: file.name });
      setPreview(URL.createObjectURL(file));
      setStatus('idle');
      void playFeedback('success');
    } catch (error) {
      fail(
        error instanceof OrdersApiError
          ? error.message
          : 'No pudimos subir la receta. Inténtalo nuevamente.'
      );
    }
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className="rounded-lg border border-border p-5">
      <h2 id={`${inputId}-title`} className="text-lg font-bold">
        Receta médica
      </h2>
      <p className="mt-2 text-sm text-text-muted">
        Tu pedido tiene productos que requieren receta. Sube una foto legible y completa: un químico
        farmacéutico la revisará antes de preparar tu pedido.
      </p>
      <label htmlFor={consentId} className="mt-4 flex min-h-11 items-start gap-3 text-sm">
        <input
          id={consentId}
          type="checkbox"
          checked={consent}
          disabled={locked || Boolean(saved)}
          onChange={(event) => {
            setConsent(event.target.checked);
            setMessage(null);
          }}
          className="mt-1 shrink-0"
        />
        <span>
          Autorizo a Botica Ya a guardar y revisar la foto de mi receta, que contiene datos de
          salud, solo para validar y atender este pedido (Ley 29733). Más detalles en la{' '}
          <a href="/privacidad" target="_blank" rel="noopener" className="font-semibold underline">
            Política de privacidad
          </a>
          .
        </span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <label
          htmlFor={inputId}
          className={`inline-flex min-h-12 cursor-pointer items-center rounded-md border border-primary px-5 py-3 font-semibold text-primary-surface-text ${
            !consent || locked || status === 'uploading' ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          {status === 'uploading'
            ? 'Subiendo…'
            : saved
              ? 'Cambiar foto'
              : 'Subir foto de la receta'}
        </label>
        <input
          id={inputId}
          type="file"
          accept={ACCEPTED.join(',')}
          disabled={!consent || locked || status === 'uploading'}
          aria-describedby={message ? `${inputId}-message` : undefined}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = '';
          }}
          className="sr-only"
        />
        {preview ? (
          <img
            src={preview}
            alt="Vista previa de tu receta"
            className="h-24 w-24 rounded-md border border-border object-cover"
          />
        ) : null}
      </div>
      <div role="status" aria-live="polite" className="mt-3 text-sm">
        {saved && status !== 'uploading' ? (
          <p className="font-semibold text-primary-surface-text">Receta subida: {saved.fileName}</p>
        ) : null}
      </div>
      {message ? (
        <p id={`${inputId}-message`} role="alert" className="mt-2 text-sm text-error">
          {message}
        </p>
      ) : null}
    </section>
  );
};
