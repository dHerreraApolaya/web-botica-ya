import type { CartLine } from '../domain/Sales';

/** Local + server cart: keeps the larger quantity, capped by current stock; no prescription items. */
export const mergeCarts = (local: readonly CartLine[], remote: readonly CartLine[]): CartLine[] => {
  const lines = new Map(remote.map((line) => [line.product.id, line]));
  for (const line of local) {
    const saved = lines.get(line.product.id);
    const product = saved?.product ?? line.product;
    const quantity = Math.min(
      Math.max(saved?.quantity ?? 0, line.quantity),
      Math.max(product.availableQuantity, 0)
    );
    if (quantity > 0) lines.set(product.id, { product, quantity });
    else lines.delete(product.id);
  }
  return [...lines.values()].filter((line) => !line.product.requiresPrescription);
};
