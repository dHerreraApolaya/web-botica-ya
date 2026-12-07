import { useState, type FC } from 'react';
import { playFeedback, prepareSound } from '@/utils/feedback.util';
import type { PlacedOrder } from '../domain/Sales';
import { downloadOrderReceipt } from '../utils/orderReceipt.util';

export const ReceiptButton: FC<{
  order: PlacedOrder;
  download?: (order: PlacedOrder) => Promise<void>;
}> = ({ order, download = downloadOrderReceipt }) => {
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  return (
    <div className="flex flex-col gap-2 max-sm:w-full">
      <button
        type="button"
        disabled={status === 'working'}
        aria-describedby="receipt-status"
        onClick={() => {
          prepareSound();
          setStatus('working');
          download(order).then(
            () => {
              setStatus('done');
              void playFeedback('success');
            },
            () => {
              setStatus('error');
              void playFeedback('error');
            }
          );
        }}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-primary bg-surface px-5 py-3 font-semibold text-primary-surface-text hover:bg-primary-surface disabled:opacity-50 max-sm:w-full"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
        </svg>
        {status === 'working' ? 'Generando PDF…' : 'Descargar comprobante (PDF)'}
      </button>
      <p id="receipt-status" role="status" aria-live="polite" className="text-sm">
        {status === 'done' ? (
          <span className="text-primary-surface-text">Comprobante descargado.</span>
        ) : status === 'error' ? (
          <span className="text-error">No pudimos generar el PDF. Inténtalo nuevamente.</span>
        ) : null}
      </p>
    </div>
  );
};
