import { renderWithCatalog as render, catalogFixtureRepository } from '@/test/catalog.fixture';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { LOCAL_PRODUCTS } from '@/features/products/data/products.data';
import { useUserSession } from '@/features/user/state/userSession.store';
import { salesStore } from './state/sales.store';
import { guestOrders } from './data/guestOrders';

const ORDER_ID = 'f1b8c7a4-6a0e-4a4b-9c39-2c3f7c8d9e10';
const POINT = {
  id: '7677780f-4019-4ae3-b490-7837ae325279',
  name: 'Botica Ya – Local principal',
  address: 'Cuadra 3 de Av. Matellini',
  district: 'Chorrillos',
  schedule: 'Lunes a sábado, 9:00 a. m. a 8:00 p. m.',
};
const ZONE = {
  id: '0b3c8f5e-2a41-4c1e-9b7d-6f2a1e3d4c5b',
  district: 'Barranco',
  feeInCents: 700,
  minOrderInCents: 0,
};
const FAR_ZONE = {
  id: '5d2e7a90-3b6c-4f1d-8e2a-9c4b7d1e6f30',
  district: 'Santiago de Surco',
  feeInCents: 800,
  minOrderInCents: 100000,
};
const product = LOCAL_PRODUCTS.find((item) => item.inStock && !item.requiresPrescription)!;
const rxProduct = LOCAL_PRODUCTS.find((item) => item.inStock && item.requiresPrescription)!;
const PRESCRIPTION_ID = '9a7b5c3d-1e2f-4a6b-8c0d-2e4f6a8b0c1d';
const order = (email: string) => ({
  id: ORDER_ID,
  status: 'pending_confirmation',
  createdAt: '2026-12-07T21:00:00.000Z',
  contact: { fullName: 'Ana Pérez', email, phone: '987654321' },
  subtotalInCents: product.priceInCents,
  deliveryFeeInCents: 0,
  totalInCents: product.priceInCents,
  items: [
    {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      quantity: 1,
      unitPriceInCents: product.priceInCents,
    },
  ],
  fulfillment: { method: 'pickup', status: 'pending', pickupPoint: POINT },
  payment: { method: 'cash', status: 'pending', amountInCents: product.priceInCents },
});
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let guestResponses: Response[] = [];
let guestView: unknown = null;
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  guestResponses = [];
  guestView = null;
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/pickup-points') return json([POINT]);
    if (url === '/api/delivery-zones') return json([ZONE, FAR_ZONE]);
    if (url === '/api/prescriptions' && init?.method === 'POST')
      return json({ id: PRESCRIPTION_ID }, 201);
    if (url === '/api/guest/orders' && init?.method === 'POST')
      return guestResponses.shift() ?? json(order('ana@example.test'), 201);
    if (url === `/api/guest/orders/${ORDER_ID}`) {
      const token = new Headers(init?.headers).get('X-Guest-Token');
      return token
        ? json(guestView ?? order('ana@example.test'))
        : json({ error: 'not_found' }, 404);
    }
    if (url.endsWith('/v1/auth/login')) {
      const body = JSON.parse(String(init?.body)) as { password: string };
      if (body.password !== 'correct-password') return json({ code: 'invalid-credentials' }, 401);
      return json({
        accessToken: 'header.payload.signature',
        user: {
          id: '6f1c2b8e-1f43-4a39-9d43-2f7d1c0d5a11',
          fullName: 'Ana Pérez',
          email: 'ana.cuenta@example.test',
          phone: null,
        },
      });
    }
    if (url.endsWith('/v1/auth/refresh')) return json({ code: 'invalid-credentials' }, 401);
    if (url.endsWith('/v1/auth/logout')) return new Response(null, { status: 204 });
    if (url === '/api/cart') {
      const items = init?.method === 'PUT' ? JSON.parse(String(init.body)).items : [];
      return json({
        items: items.map((item: { productId: string; quantity: number }) => ({
          ...item,
          sku: product.sku,
          name: product.name,
          presentation: product.presentation,
          priceInCents: product.priceInCents,
          availableQuantity: product.availableQuantity,
          requiresPrescription: false,
          available: true,
          imageUrl: null,
        })),
      });
    }
    if (url === '/api/orders' && init?.method === 'POST')
      return json(order('ana.cuenta@example.test'), 201);
    if (url === '/api/orders')
      return json([
        {
          id: ORDER_ID,
          status: 'pending_confirmation',
          createdAt: '2026-12-07T21:00:00.000Z',
          totalInCents: 450,
        },
      ]);
    if (url === `/api/orders/${ORDER_ID}`) return json(order('ana.cuenta@example.test'));
    return json({ error: 'not_found', message: 'No encontramos este pedido.' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  salesStore.getState().reset();
  useUserSession.getState().signOut();
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });

const startCheckout = async () => {
  render(<App catalogRepository={catalogFixtureRepository} />);
  fireEvent.click(screen.getByRole('button', { name: `Agregar ${product.name} al carrito` }));
  fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras' }));
  fireEvent.click(await screen.findByRole('link', { name: 'Continuar compra' }));
  await screen.findByRole('heading', { name: 'Tus datos' });
};

const pickAndReview = async () => {
  fireEvent.click(await screen.findByRole('radio', { name: /Local principal/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Revisar pedido' }));
  return screen.findByRole('button', { name: 'Confirmar pedido' });
};

describe('guest checkout flow', () => {
  it('orders with email, name and phone and reopens the order on this device', async () => {
    await startCheckout();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    expect(screen.getByLabelText('Correo electrónico')).toHaveAccessibleDescription(
      'Ingresa tu correo.'
    );
    type('Correo electrónico', ' Ana@Example.test ');
    type('Nombre de quien recoge', 'Ana Pérez');
    type('Celular', '987654321');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    expect(salesStore.getState().contact?.email).toBe('ana@example.test');
    fireEvent.click(await pickAndReview());
    const heading = await screen.findByRole('heading', { name: '¡Pedido recibido!' });
    await waitFor(() => expect(heading).toHaveFocus());
    const request = fetchMock.mock.calls.find(([url]) => url === '/api/guest/orders')!;
    const headers = new Headers((request[1] as RequestInit).headers);
    expect(headers.get('X-Guest-Token')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.parse(String((request[1] as RequestInit).body)).items).toEqual([
      { productId: product.id, quantity: 1 },
    ]);
    expect(guestOrders.tokenFor(ORDER_ID)).toBe(headers.get('X-Guest-Token'));
    expect(salesStore.getState().cart).toEqual([]);

    cleanup();
    window.history.replaceState({}, '', '/mis-pedidos');
    render(<App catalogRepository={catalogFixtureRepository} />);
    fireEvent.click(await screen.findByRole('link', { name: /Pedido N.° F1B8C7A4/ }));
    expect(await screen.findByText('ana@example.test')).toBeInTheDocument();
  });

  it('shows the server reason when stock runs out and lets the guest retry', async () => {
    guestResponses = [
      json(
        {
          error: 'insufficient_stock',
          message: 'No hay stock suficiente para uno de los productos.',
        },
        409
      ),
    ];
    await startCheckout();
    type('Correo electrónico', 'ana@example.test');
    type('Nombre de quien recoge', 'Ana Pérez');
    type('Celular', '987654321');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    const confirm = await pickAndReview();
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay stock suficiente');
    expect(salesStore.getState().guestToken).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByRole('heading', { name: '¡Pedido recibido!' })).toBeInTheDocument();
  });

  it('orders delivery to an address and pays the zone fee on delivery', async () => {
    guestView = {
      ...order('ana@example.test'),
      deliveryFeeInCents: 700,
      totalInCents: product.priceInCents + 700,
      fulfillment: {
        method: 'delivery',
        status: 'pending',
        address: 'Av. Grau 456',
        district: 'Barranco',
        reference: 'Frente al parque',
      },
      payment: { method: 'cash', status: 'pending', amountInCents: product.priceInCents + 700 },
    };
    guestResponses = [
      json(
        {
          ...order('ana@example.test'),
          deliveryFeeInCents: 700,
          totalInCents: product.priceInCents + 700,
          fulfillment: {
            method: 'delivery',
            status: 'pending',
            address: 'Av. Grau 456',
            district: 'Barranco',
            reference: 'Frente al parque',
          },
          payment: { method: 'cash', status: 'pending', amountInCents: product.priceInCents + 700 },
        },
        201
      ),
    ];
    await startCheckout();
    type('Correo electrónico', 'ana@example.test');
    type('Nombre de quien recoge', 'Ana Pérez');
    type('Celular', '987654321');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    fireEvent.click(await screen.findByRole('radio', { name: /Delivery a domicilio/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(screen.getByLabelText('Distrito')).toHaveAccessibleDescription(
      'Selecciona tu distrito.'
    );
    expect(screen.getByLabelText('Dirección')).toHaveAccessibleDescription(/Ingresa tu dirección/);
    fireEvent.change(screen.getByLabelText('Distrito'), { target: { value: FAR_ZONE.id } });
    type('Dirección', '  Av. Grau 456 ');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(screen.getByLabelText('Distrito')).toHaveAccessibleDescription(
      /El pedido mínimo para delivery es S\/\s1,000\.00/
    );
    fireEvent.change(screen.getByLabelText('Distrito'), { target: { value: ZONE.id } });
    type('Referencia (opcional)', 'Frente al parque');
    expect(
      screen.getByRole('option', { name: /Barranco · delivery S\/\s7\.00/ })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(await screen.findByText('Efectivo contra entrega')).toBeInTheDocument();
    for (const row of screen.getAllByText('Delivery'))
      expect(row.nextSibling).toHaveTextContent(/S\/\s7\.00/);
    expect(screen.getByText('Referencia: Frente al parque')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByText(/Lo llevamos a Av. Grau 456, Barranco/)).toBeInTheDocument();
    const request = fetchMock.mock.calls.find(([url]) => url === '/api/guest/orders')!;
    const body = JSON.parse(String((request[1] as RequestInit).body));
    expect(body.fulfillment).toEqual({
      type: 'delivery',
      zoneId: ZONE.id,
      address: 'Av. Grau 456',
      reference: 'Frente al parque',
    });
    expect(body.payment).toEqual({ method: 'cash_on_delivery' });
  });

  it('asks a guest for the prescription photo and consent before confirming', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
    );
    guestView = {
      ...order('ana@example.test'),
      status: 'pending_prescription',
      prescription: { status: 'pending_review' },
    };
    render(<App catalogRepository={catalogFixtureRepository} />);
    fireEvent.click(screen.getByRole('button', { name: `Agregar ${rxProduct.name} al carrito` }));
    fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras' }));
    expect(await screen.findByText(/la subes al confirmar el pedido/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Continuar compra' }));
    type('Correo electrónico', 'ana@example.test');
    type('Nombre de quien recoge', 'Ana Pérez');
    type('Celular', '987654321');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    const confirm = await pickAndReview();
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAccessibleDescription(
      'Sube la foto de tu receta para confirmar el pedido.'
    );
    const fileInput = screen.getByLabelText('Subir foto de la receta');
    expect(fileInput).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo a Botica Ya/ }));
    const photo = new File(['jpeg'], 'receta.jpg', { type: 'image/jpeg' });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [photo] } });
    });
    expect(await screen.findByText('Receta subida: receta.jpg')).toBeInTheDocument();
    const upload = fetchMock.mock.calls.find(([url]) => url === '/api/prescriptions')!;
    const headers = new Headers((upload[1] as RequestInit).headers);
    expect(headers.get('X-Health-Data-Consent')).toBe('datos-salud-v1');
    expect(headers.get('X-Prescription-Token')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByText(/revisará tu receta antes de preparar/)).toBeInTheDocument();
    expect(screen.getByText('Receta en revisión')).toBeInTheDocument();
    const request = fetchMock.mock.calls.find(([url]) => url === '/api/guest/orders')!;
    expect(JSON.parse(String((request[1] as RequestInit).body)).prescription).toEqual({
      id: PRESCRIPTION_ID,
      token: headers.get('X-Prescription-Token'),
    });
  });

  it('cannot open an order from another device', async () => {
    window.history.replaceState({}, '', `/pedido/${ORDER_ID}`);
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(
      await screen.findByRole('heading', { name: 'No pudimos mostrar este pedido' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Ábrelo desde el dispositivo/)).toBeInTheDocument();
  });
});

describe('signed-in checkout flow', () => {
  it('signs in inline, completes missing data, orders and lists account orders', async () => {
    await startCheckout();
    fireEvent.click(screen.getByRole('button', { name: '¿Ya tienes cuenta? Ingresa' }));
    type('Correo electrónico', 'ana.cuenta@example.test');
    type('Contraseña', 'wrong-password');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ingresar y continuar' }));
    });
    expect(await screen.findByText(/no coinciden/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Mostrar contraseña'));
    type('Contraseña', 'correct-password');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ingresar y continuar' }));
    });
    expect(await screen.findByText('Compras con tu cuenta')).toBeInTheDocument();
    type('Celular', '987654321');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continuar al recojo' }));
    });
    fireEvent.click(await pickAndReview());
    expect(await screen.findByRole('heading', { name: '¡Pedido recibido!' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/guest/orders')).toBe(false);

    fireEvent.click(screen.getByRole('link', { name: 'Mis pedidos' }));
    expect(await screen.findByText('Recibido por la botica')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Pedido N.° F1B8C7A4/ })).toBeInTheDocument();
  });

  it('asks signed-out visitors to sign in to see account orders', async () => {
    window.history.replaceState({}, '', '/mis-pedidos');
    render(<App catalogRepository={catalogFixtureRepository} />);
    expect(
      await screen.findByText('Ingresa con tu cuenta para ver todos tus pedidos.')
    ).toBeInTheDocument();
  });
});
