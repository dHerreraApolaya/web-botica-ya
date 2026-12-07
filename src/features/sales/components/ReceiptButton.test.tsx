import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlacedOrder } from '../domain/Sales';
import { ReceiptButton } from './ReceiptButton.component';

vi.mock('@/utils/feedback.util', () => ({ playFeedback: vi.fn(), prepareSound: vi.fn() }));

afterEach(cleanup);

const order = { id: 'd7ab9710-380d-4d99-994b-cbd49cd58a91' } as PlacedOrder;

describe('receipt button', () => {
  it('shows progress, then confirms the download', async () => {
    let finish = () => {};
    const download = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<ReceiptButton order={order} download={download} />);
    fireEvent.click(screen.getByRole('button', { name: 'Descargar comprobante (PDF)' }));
    expect(screen.getByRole('button', { name: 'Generando PDF…' })).toBeDisabled();
    await act(async () => finish());
    expect(download).toHaveBeenCalledWith(order);
    expect(screen.getByRole('status')).toHaveTextContent('Comprobante descargado.');
  });

  it('announces a failure and lets the customer retry', async () => {
    const download = vi
      .fn()
      .mockRejectedValueOnce(new Error('no'))
      .mockResolvedValueOnce(undefined);
    render(<ReceiptButton order={order} download={download} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Descargar comprobante (PDF)' }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('No pudimos generar el PDF.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Descargar comprobante (PDF)' }));
    });
    expect(download).toHaveBeenCalledTimes(2);
  });
});
