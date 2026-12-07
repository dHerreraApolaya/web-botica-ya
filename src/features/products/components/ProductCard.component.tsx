import type { FC } from 'react';
import type { Product } from '../domain/Product';
import { useSalesStore } from '../../sales/state/sales.store';
import { AddToCart } from '../../sales/components/AddToCart.component';
import { ProductImage } from './ProductImage.component';

const PRICE_FORMATTER = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

interface ProductCardProps {
  product: Product;
}

export const ProductCard: FC<ProductCardProps> = ({ product }) => {
  const quantity = useSalesStore(
    (state) => state.cart.find((line) => line.product.id === product.id)?.quantity ?? 0
  );
  const available = product.inStock && quantity < product.availableQuantity;
  return (
    <article className="flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5 shadow-subtle">
      <ProductImage product={product} className="mb-5 h-40" />
      <p className="text-xs font-semibold text-primary-surface-text">{product.category}</p>
      <h3 className="mt-2 break-words text-lg font-bold text-text-main">{product.name}</h3>
      <p className="mt-1 text-sm text-text-muted">{product.brand}</p>
      <p className="mt-1 text-sm text-text-muted">{product.presentation}</p>
      <p className="mt-2 text-xs text-text-muted">SKU: {product.sku}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
        <p className="text-xl font-bold text-text-main">
          {PRICE_FORMATTER.format(product.priceInCents / 100)}
        </p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${available ? 'bg-bg-app text-text-main' : 'bg-error text-primary-contrast'}`}
        >
          {available ? 'Disponible' : 'Agotado'}
        </span>
      </div>
      <AddToCart product={product} />
    </article>
  );
};
