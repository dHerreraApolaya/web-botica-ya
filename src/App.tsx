import { lazy, Suspense, type FC } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import type { CatalogRepository } from './features/products/domain/Catalog';
import { LandingScreen } from './features/landing/screens/Landing.screen';
import { MainLayout } from './layouts/MainLayout.layout';
import { SessionBootstrap } from './features/user/components/SessionBootstrap.component';
import { CartSync } from './features/sales/components/CartSync.component';

const CartScreen = lazy(() => import('./features/sales/screens/Cart.screen'));
const CheckoutScreen = lazy(() => import('./features/sales/screens/Checkout.screen'));
const OrderScreen = lazy(() => import('./features/sales/screens/Order.screen'));
const OrdersScreen = lazy(() => import('./features/sales/screens/Orders.screen'));
const UserAccessScreen = lazy(() => import('./features/user/screens/UserAccess.screen'));
const PrivacyScreen = lazy(() => import('./features/legal/screens/Privacy.screen'));

const App: FC<{ catalogRepository?: CatalogRepository }> = ({ catalogRepository }) => (
  <BrowserRouter>
    <MainLayout>
      <SessionBootstrap />
      <CartSync />
      <Suspense
        fallback={
          <p role="status" className="p-8 text-center text-text-muted">
            Cargando…
          </p>
        }
      >
        <Routes>
          <Route path="/" element={<LandingScreen repository={catalogRepository} />} />
          <Route path="/carrito" element={<CartScreen />} />
          <Route path="/checkout/:step?" element={<CheckoutScreen />} />
          <Route path="/pedido/:id" element={<OrderScreen />} />
          <Route path="/mis-pedidos" element={<OrdersScreen />} />
          <Route path="/confirmacion" element={<Navigate to="/" replace />} />
          <Route path="/iniciar-sesion" element={<UserAccessScreen key="login" mode="login" />} />
          <Route path="/registro" element={<UserAccessScreen key="register" mode="register" />} />
          <Route path="/privacidad" element={<PrivacyScreen />} />
          <Route
            path="*"
            element={
              <div className="p-8 text-center">
                <h1 className="text-2xl font-bold">Página no encontrada</h1>
                <Link
                  to="/"
                  className="mt-4 inline-flex min-h-11 items-center text-primary-surface-text"
                >
                  Volver a la tienda
                </Link>
              </div>
            }
          />
        </Routes>
      </Suspense>
    </MainLayout>
  </BrowserRouter>
);

export default App;
