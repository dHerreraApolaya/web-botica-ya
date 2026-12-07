import type { jsPDF as JsPdf } from 'jspdf';
import type { PlacedOrder } from '../domain/Sales';
import { ORDER_STATUS_LABELS, formatPrice } from './checkout.util';

type PdfConstructor = new (options: { unit: 'mm'; format: 'a4'; compress: boolean }) => JsPdf;

const BRAND: [number, number, number] = [27, 138, 90];
const TEXT: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [71, 85, 105];
const LINE: [number, number, number] = [226, 232, 240];
const MARGIN = 18;
const PAGE_BOTTOM = 297 - 20;

const plain = (value: string) => value.replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014]/g, '');

export const receiptNumber = (order: Pick<PlacedOrder, 'id'>) => order.id.slice(0, 8).toUpperCase();
export const receiptFileName = (order: Pick<PlacedOrder, 'id'>) =>
  `botica-ya-pedido-${receiptNumber(order)}.pdf`;

export const buildOrderReceipt = (order: PlacedOrder, Pdf: PdfConstructor): JsPdf => {
  const doc = new Pdf({ unit: 'mm', format: 'a4', compress: true });
  const width = doc.internal.pageSize.getWidth();
  const right = width - MARGIN;
  let y = MARGIN;

  const ensureSpace = (needed: number) => {
    if (y + needed <= PAGE_BOTTOM) return;
    doc.addPage();
    y = MARGIN;
  };
  const text = (
    value: string,
    x: number,
    options: {
      size?: number;
      bold?: boolean;
      color?: [number, number, number];
      align?: 'right';
    } = {}
  ) => {
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
    doc.setFontSize(options.size ?? 10);
    doc.setTextColor(...(options.color ?? TEXT));
    doc.text(plain(value), x, y, options.align ? { align: options.align } : undefined);
  };
  const paragraph = (value: string, maxWidth: number, lineHeight = 5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    const lines: string[] = doc.splitTextToSize(plain(value), maxWidth);
    ensureSpace(lines.length * lineHeight);
    doc.text(lines, MARGIN, y);
    y += lines.length * lineHeight;
  };
  const rule = () => {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, right, y);
  };
  const section = (title: string, lines: readonly string[]) => {
    ensureSpace(8 + lines.length * 5);
    text(title, MARGIN, { size: 11, bold: true });
    y += 6;
    lines.forEach((line) => paragraph(line, right - MARGIN));
    y += 4;
  };

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, width, 4, 'F');
  y += 6;
  text('Botica Ya', MARGIN, { size: 20, bold: true, color: BRAND });
  text('Comprobante de pedido', right, { size: 13, bold: true, align: 'right' });
  y += 6;
  text('Farmacia digital', MARGIN, { size: 9, color: MUTED });
  text(`Pedido N.° ${receiptNumber(order)}`, right, { size: 11, align: 'right' });
  y += 5;
  text(new Date(order.createdAt).toLocaleString('es-PE', { timeZone: 'America/Lima' }), right, {
    size: 9,
    color: MUTED,
    align: 'right',
  });
  y += 5;
  text(`Estado: ${ORDER_STATUS_LABELS[order.status] ?? order.status}`, right, {
    size: 9,
    color: MUTED,
    align: 'right',
  });
  y += 6;
  rule();
  y += 8;

  section(order.fulfillment.method === 'delivery' ? 'Quién recibe' : 'Quién recoge', [
    order.contact.fullName,
    `Celular: ${order.contact.phone}`,
    `Correo: ${order.contact.email}`,
  ]);
  section(
    order.fulfillment.method === 'delivery' ? 'Delivery a domicilio' : 'Recojo en botica',
    order.fulfillment.method === 'delivery'
      ? [
          `${order.fulfillment.address}, ${order.fulfillment.district}`,
          ...(order.fulfillment.reference ? [`Referencia: ${order.fulfillment.reference}`] : []),
        ]
      : [
          order.fulfillment.pickupPoint.name,
          `${order.fulfillment.pickupPoint.address}, ${order.fulfillment.pickupPoint.district}`,
          order.fulfillment.pickupPoint.schedule,
        ]
  );

  const columns = { qty: right - 62, unit: right - 30, amount: right };
  const nameWidth = columns.qty - MARGIN - 16;
  ensureSpace(14);
  text('Producto', MARGIN, { size: 9, bold: true, color: MUTED });
  text('Cant.', columns.qty, { size: 9, bold: true, color: MUTED, align: 'right' });
  text('P. unit.', columns.unit, { size: 9, bold: true, color: MUTED, align: 'right' });
  text('Importe', columns.amount, { size: 9, bold: true, color: MUTED, align: 'right' });
  y += 3;
  rule();
  y += 6;
  for (const item of order.items) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines: string[] = doc.splitTextToSize(plain(item.name), nameWidth);
    ensureSpace(lines.length * 5 + 3);
    doc.setTextColor(...TEXT);
    doc.text(lines, MARGIN, y);
    text(String(item.quantity), columns.qty, { align: 'right' });
    text(formatPrice(item.unitPriceInCents), columns.unit, { align: 'right' });
    text(formatPrice(item.unitPriceInCents * item.quantity), columns.amount, { align: 'right' });
    y += lines.length * 5 + 2;
  }
  rule();
  y += 7;

  const totalRow = (label: string, value: string, strong = false) => {
    ensureSpace(7);
    text(label, columns.unit - 22, {
      size: strong ? 12 : 10,
      bold: strong,
      color: strong ? TEXT : MUTED,
    });
    text(value, columns.amount, { size: strong ? 12 : 10, bold: strong, align: 'right' });
    y += strong ? 8 : 6;
  };
  totalRow('Subtotal', formatPrice(order.subtotalInCents));
  totalRow(
    order.fulfillment.method === 'delivery' ? 'Delivery' : 'Recojo en botica',
    order.deliveryFeeInCents ? formatPrice(order.deliveryFeeInCents) : 'Gratis'
  );
  totalRow('Total', formatPrice(order.totalInCents), true);
  y += 4;

  section('Pago', [
    order.fulfillment.method === 'delivery'
      ? `Efectivo contra entrega: pagas ${formatPrice(order.totalInCents)} al recibir tu pedido.`
      : `Efectivo al recoger: pagas ${formatPrice(order.totalInCents)} en la botica.`,
  ]);
  if (order.prescription)
    section('Receta médica', [
      'Un químico farmacéutico revisará tu receta antes de preparar tu pedido.',
    ]);

  ensureSpace(16);
  rule();
  y += 6;
  paragraph(
    'Documento informativo del pedido. No es un comprobante de pago electrónico (boleta o factura).',
    right - MARGIN,
    4.5
  );
  paragraph(`Código completo del pedido: ${order.id}`, right - MARGIN, 4.5);

  doc.setProperties({
    title: `Comprobante de pedido ${receiptNumber(order)}`,
    subject: 'Comprobante de pedido Botica Ya',
    author: 'Botica Ya',
    creator: 'Botica Ya',
  });
  return doc;
};

export const downloadOrderReceipt = async (
  order: PlacedOrder,
  load: () => Promise<{ jsPDF: PdfConstructor }> = () => import('jspdf')
): Promise<void> => {
  const { jsPDF } = await load();
  buildOrderReceipt(order, jsPDF).save(receiptFileName(order));
};
