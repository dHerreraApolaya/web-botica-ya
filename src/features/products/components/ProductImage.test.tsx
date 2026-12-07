import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProductImage } from './ProductImage.component';
import { setSoundEnabled, soundEnabled } from '@/utils/feedback.util';

afterEach(cleanup);

describe('ProductImage', () => {
  const url = 'https://ref.supabase.co/storage/v1/object/public/product-images/p1/a.webp';

  it('shows the stored photo lazily with its real size and decorative alt', () => {
    const { container } = render(
      <ProductImage
        product={{
          name: 'Paracetamol',
          image: { url, altText: 'Paracetamol', width: 800, height: 600 },
        }}
      />
    );
    const image = container.querySelector('img')!;
    expect(image).toHaveAttribute('src', url);
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('width', '800');
  });

  it('keeps a descriptive alt and falls back to the icon when the file fails', () => {
    const { container } = render(
      <ProductImage
        product={{ name: 'Paracetamol', image: { url, altText: 'Caja de 10 tabletas' } }}
      />
    );
    fireEvent.error(screen.getByAltText('Caja de 10 tabletas'));
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('labels category reference photos so they are not mistaken for the product', () => {
    const { container } = render(
      <ProductImage product={{ name: 'X', image: { url, altText: 'X', reference: true } }} />
    );
    expect(screen.queryByText('Imagen referencial')).toBeNull();
    fireEvent.load(container.querySelector('img')!);
    expect(screen.getByText('Imagen referencial')).toBeInTheDocument();
  });

  it('uses the icon when there is no photo', () => {
    const { container } = render(<ProductImage product={{ name: 'X', image: null }} />);
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('sound preference', () => {
  it('remembers muting on this device and clears it when re-enabled', () => {
    setSoundEnabled(false);
    expect(soundEnabled()).toBe(false);
    expect(localStorage.getItem('boticaya.sound.v1')).toBe('off');
    setSoundEnabled(true);
    expect(soundEnabled()).toBe(true);
    expect(localStorage.getItem('boticaya.sound.v1')).toBeNull();
  });
});
