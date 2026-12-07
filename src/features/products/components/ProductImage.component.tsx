import { useState, type FC } from 'react';
import type { Product } from '../domain/Product';

interface ProductImageProps {
  product: Pick<Product, 'name' | 'image'>;
  className?: string;
}

const Placeholder: FC = () => (
  <svg
    width="56"
    height="56"
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <rect x="10" y="6" width="28" height="36" rx="4" />
    <path d="M10 15h28M24 22v12m-6-6h12" />
  </svg>
);

/** Product photo served from the catalog's image storage, with a neutral icon when missing. */
export const ProductImage: FC<ProductImageProps> = ({ product, className = '' }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const url = product.image?.url;
  const showPhoto = Boolean(url) && failedUrl !== url;
  // The product name is already in the card heading; repeat it only if the alt adds detail.
  const altText = product.image?.reference ? '' : product.image?.altText?.trim();
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-md bg-primary-surface text-primary-surface-text ${className}`}
    >
      {showPhoto ? (
        <img
          src={url}
          alt={altText && altText !== product.name ? altText : ''}
          width={product.image?.width ?? 400}
          height={product.image?.height ?? 400}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full bg-white object-contain"
          onLoad={() => setLoadedUrl(url ?? null)}
          onError={() => setFailedUrl(url ?? null)}
        />
      ) : (
        <Placeholder />
      )}
      {showPhoto && loadedUrl === url && product.image?.reference ? (
        <span className="absolute bottom-1 left-1 rounded bg-surface/90 px-2 py-0.5 text-[11px] font-semibold text-text-main">
          Imagen referencial
        </span>
      ) : null}
    </div>
  );
};
