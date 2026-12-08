import { renderWithCatalog as render, catalogFixtureRepository } from './test/catalog.fixture';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { salesStore } from './features/sales/state/sales.store';
import { useUserSession } from './features/user/state/userSession.store';
import { LOCAL_PRODUCTS } from './features/products/data/products.data';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const serverCart: { items: unknown[] } = { items: [] };
beforeEach(() => {
  serverCart.items = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/auth/login'))
        return json({
          accessToken: 'header.payload.signature',
          user: {
            id: '6f1c2b8e-1f43-4a39-9d43-2f7d1c0d5a11',
            fullName: 'Ana María López',
            email: 'usuario0001@example.test',
            phone: null,
          },
        });
      if (url.endsWith('/v1/auth/logout')) return new Response(null, { status: 204 });
      if (url.endsWith('/v1/auth/refresh')) return json({ code: 'invalid-credentials' }, 401);
      if (url === '/api/cart' && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as {
          items: { productId: string; quantity: number }[];
        };
        serverCart.items = body.items.map((item) => {
          const product = LOCAL_PRODUCTS.find((entry) => entry.id === item.productId)!;
          return {
            ...item,
            sku: product.sku,
            name: product.name,
            presentation: product.presentation,
            priceInCents: product.priceInCents,
            availableQuantity: product.availableQuantity,
            requiresPrescription: false,
            available: true,
          };
        });
        return json(serverCart);
      }
      if (url === '/api/cart') return json(serverCart);
      return json({ error: 'not_found' }, 404);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  salesStore.getState().reset();
  useUserSession.getState().signOut();
  window.history.replaceState({}, '', '/');
});
describe('sales route integration', () => {
  it('connects product additions and cart navigation', async () => {
    render(<App catalogRepository={catalogFixtureRepository} />);
    fireEvent.click(screen.getAllByRole('button', { name: /Agregar .* al carrito/ })[0]);
    fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras' }));
    expect(await screen.findByRole('heading', { name: 'Tu carrito' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Seguir comprando/ }));
    expect(screen.getByRole('heading', { name: 'Productos destacados' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Subir Receta' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras' }));
    await screen.findByRole('heading', { name: 'Tu carrito' });
    fireEvent.click(screen.getByRole('link', { name: 'Continuar compra' }));
    expect(await screen.findByRole('heading', { name: 'Tus datos' })).toBeInTheDocument();
  });

  it('handles unknown routes and direct checkout entry', async () => {
    window.history.replaceState({}, '', '/missing');
    const view = render(<App catalogRepository={catalogFixtureRepository} />);
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Volver a la tienda' }));
    view.unmount();
    window.history.replaceState({}, '', '/checkout/review');
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(
      await screen.findByRole('heading', { name: 'Tu carrito está vacío' })
    ).toBeInTheDocument();
  });

  it('serves the privacy policy and links it from the footer', async () => {
    window.history.replaceState({}, '', '/privacidad');
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(
      await screen.findByRole('heading', { name: 'Política de privacidad' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Ley 29733/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad'
    );
  });
});

const navigate = (path: string): void => {
  window.history.replaceState({}, '', path);
};

describe('application routing', () => {
  it('keeps the cart through sign-in, saves it to the account and clears it on sign-out', async () => {
    render(<App catalogRepository={catalogFixtureRepository} />);
    const product = LOCAL_PRODUCTS[0];
    fireEvent.click(screen.getByRole('button', { name: `Agregar ${product.name} al carrito` }));
    const cart = salesStore.getState().cart;
    fireEvent.click(screen.getByRole('link', { name: 'Ingresar' }));
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'usuario0001@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña', { exact: true }), {
      target: { value: 'test-input-only' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Iniciar sesión' }));
    expect(
      await screen.findByRole('heading', { name: '¡Ya iniciaste sesión!' })
    ).toBeInTheDocument();
    expect(useUserSession.getState().user?.email).toBe('usuario0001@example.test');
    fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras' }));
    expect(await screen.findByRole('heading', { name: 'Tu carrito' })).toBeInTheDocument();
    expect(salesStore.getState().cart.map((line) => line.quantity)).toEqual(
      cart.map((line) => line.quantity)
    );
    await vi.waitFor(() => expect(serverCart.items).toHaveLength(1));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    });
    expect(useUserSession.getState().user).toBeNull();
    expect(screen.getByRole('link', { name: 'Ingresar' })).toBeInTheDocument();
    expect(salesStore.getState().cart).toEqual([]);
  });

  it('preserves products and connects user entry and registration routes', async () => {
    navigate('/');
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(screen.getByRole('heading', { name: 'Productos destacados' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Ingresar' }));
    expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Regístrate' }));
    expect(await screen.findByRole('form', { name: 'Crear cuenta' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Volver a la tienda/ }));
    expect(screen.getByRole('heading', { name: 'Productos destacados' })).toBeInTheDocument();
  });

  it('supports direct registration entry and unknown routes', async () => {
    navigate('/registro');
    const view = render(<App catalogRepository={catalogFixtureRepository} />);
    expect(await screen.findByRole('form', { name: 'Crear cuenta' })).toBeInTheDocument();
    view.unmount();
    navigate('/missing');
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Volver a la tienda/ }));
    expect(screen.getByRole('heading', { name: 'Productos destacados' })).toBeInTheDocument();
  });
});
