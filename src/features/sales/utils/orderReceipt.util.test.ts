import { jsPDF } from 'jspdf';
import { describe, expect, it, vi } from 'vitest';
import type { PlacedOrder } from '../domain/Sales';
import { buildOrderReceipt, downloadOrderReceipt, receiptFileName } from './orderReceipt.util';

const order: PlacedOrder = {
  id: 'd7ab9710-380d-4d99-994b-cbd49cd58a91',
  status: 'pending_prescription',
  createdAt: '2026-12-07T22:37:08.000Z',
  contact: { fullName: 'Ana Pérez', email: 'ana@example.test', phone: '987654321' },
  subtotalInCents: 1272,
  deliveryFeeInCents: 500,
  totalInCents: 1772,
  items: [
    {
      productId: 'p1',
      sku: 'S1',
      name: 'Ibuprofeno 400 mg Vitaluna',
      quantity: 1,
      unitPriceInCents: 1272,
    },
  ],
  fulfillment: {
    method: 'delivery',
    status: 'pending',
    address: 'Av. Huaylas 123',
    district: 'Chorrillos',
    reference: 'Frente al parque',
  },
  payment: { method: 'cash', status: 'pending', amountInCents: 1772 },
  prescription: { status: 'pending_review' },
};

const pageText = (doc: jsPDF) =>
  (doc.internal as unknown as { pages: (string[] | null)[] }).pages
    .flatMap((page) => page ?? [])
    .join('\n');

describe('order receipt', () => {
  it('lists the order, delivery, totals, payment and prescription note', () => {
    const doc = buildOrderReceipt(order, jsPDF);
    const content = pageText(doc);
    for (const expected of [
      'Comprobante de pedido',
      'Pedido N.° D7AB9710',
      'Receta en revisión',
      'Av. Huaylas 123, Chorrillos',
      'Referencia: Frente al parque',
      'Ibuprofeno 400 mg Vitaluna',
      'Efectivo contra entrega',
      'No es un comprobante de pago electrónico',
      order.id,
    ])
      expect(content).toContain(expected);
    expect(content).toMatch(/S\/\s?17\.72/);
    expect(receiptFileName(order)).toBe('botica-ya-pedido-D7AB9710.pdf');
  });

  it('adds pages for long orders and drops characters the PDF font cannot draw', () => {
    const many: PlacedOrder = {
      ...order,
      prescription: null,
      fulfillment: {
        method: 'pickup',
        status: 'pending',
        pickupPoint: {
          id: 'x',
          name: 'Botica Ya – Local principal',
          address: 'Cuadra 3 de Av. Matellini',
          district: 'Chorrillos',
          schedule: 'Lunes a sábado',
        },
      },
      deliveryFeeInCents: 0,
      items: Array.from({ length: 40 }, (_, index) => ({
        productId: `p${index}`,
        sku: `S${index}`,
        name: `Producto ${index} con un nombre bastante largo para ocupar dos líneas 💊`,
        quantity: 2,
        unitPriceInCents: 100,
      })),
    };
    const doc = buildOrderReceipt(many, jsPDF);
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const content = pageText(doc);
    expect(content).toContain('Recojo en botica');
    expect(content).toContain('Gratis');
    expect(content).not.toContain('💊');
  });

  it('loads the PDF library on demand and saves with the order number', async () => {
    const save = vi.fn();
    class SpyPdf extends jsPDF {
      constructor(options: { unit: 'mm'; format: 'a4'; compress: boolean }) {
        super(options);
        Object.assign(this, { save });
      }
    }
    await downloadOrderReceipt(order, async () => ({ jsPDF: SpyPdf }));
    expect(save).toHaveBeenCalledWith('botica-ya-pedido-D7AB9710.pdf');
  });
});
