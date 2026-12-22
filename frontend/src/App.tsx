import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import type { RoleName } from './types';
import { Toaster } from 'sonner';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CustomerLayout } from './components/layout/CustomerLayout';
import { SecurityLayout } from './components/layout/SecurityLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { ProductManagerLayout } from './components/layout/ProductManagerLayout';
import { StoreManagerLayout } from './components/layout/StoreManagerLayout';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { CustomerHomePage } from './pages/customer/HomePage';
import { CatalogPage } from './pages/customer/CatalogPage';
import { ScannerPage } from './pages/customer/ScannerPage';
import { CartPage } from './pages/customer/CartPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { PaymentPage } from './pages/customer/PaymentPage';
import { OrdersPage } from './pages/customer/OrdersPage';
import { OrderDetailPage } from './pages/customer/OrderDetailPage';
import { InvoicePage } from './pages/customer/InvoicePage';
import { QRPassPage } from './pages/customer/QRPassPage';
import { CustomerProfilePage } from './pages/customer/ProfilePage';
import { CustomerSettingsPage } from './pages/customer/SettingsPage';

// Security pages
import { ScannerPage as SecurityScannerPage } from './pages/security/ScannerPage';
import { HistoryPage } from './pages/security/HistoryPage';
import { DevicesPage } from './pages/security/DevicesPage';
import { ProfilePage as SecurityProfilePage } from './pages/security/ProfilePage';

// Admin pages
import { DashboardPage } from './pages/admin/DashboardPage';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { UsersPage } from './pages/admin/UsersPage';
import { StoresPage } from './pages/admin/StoresPage';
import { RolesPage } from './pages/admin/RolesPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { HealthPage } from './pages/admin/HealthPage';

// Product Manager pages
import { DashboardPage as PMDashboardPage } from './pages/product-manager/DashboardPage';
import { ProductsPage } from './pages/product-manager/ProductsPage';
import { CategoriesPage } from './pages/product-manager/CategoriesPage';
import { StoreInventoryPage } from './pages/product-manager/StoreInventoryPage';
import { BarcodeManagementPage } from './pages/product-manager/BarcodeManagementPage';

// Store Manager pages
import { StoreManagerDashboardPage as SMDashboardPage } from './pages/store-manager/DashboardPage';
import { AnalyticsPage as SMAnalyticsPage } from './pages/store-manager/AnalyticsPage';
import { OrdersPage as SMOrdersPage } from './pages/store-manager/OrdersPage';
import { ReportsPage } from './pages/store-manager/ReportsPage';
import { TransactionsPage } from './pages/store-manager/TransactionsPage';
import { RevenuePage } from './pages/store-manager/RevenuePage';
import { StaffPage } from './pages/store-manager/StaffPage';
import { SettingsPage as SMSettingsPage } from './pages/store-manager/SettingsPage';

// Auth Pages (Public)
function AuthRoutes() {
  const { isAuthenticated, isLoading, hasRole } = useAuth();

  if (isLoading) {
    return <LoadingSpinner size="lg" message="Checking session..." />;
  }

  if (isAuthenticated) {
    // Redirect to appropriate dashboard based on role
    if (hasRole('ADMIN')) return <Navigate to="/admin" replace />;
    if (hasRole('PRODUCT_MANAGER')) return <Navigate to="/product-manager" replace />;
    if (hasRole('STORE_MANAGER')) return <Navigate to="/store-manager" replace />;
    if (hasRole('SECURITY')) return <Navigate to="/security" replace />;
    return <Navigate to="/customer" replace />;
  }

  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="forgot-password" element={<div className="min-h-screen flex items-center justify-center"><p>Coming soon</p></div>} />
      <Route path="reset-password" element={<div className="min-h-screen flex items-center justify-center"><p>Coming soon</p></div>} />
      <Route index element={<Navigate to="login" replace />} />
    </Routes>
  );
}

// Protected Route Wrapper
function ProtectedRoute({
  children,
  allowedRoles,
  requiredStore = false
}: {
  children: React.ReactNode;
  allowedRoles?: RoleName[];
  requiredStore?: boolean;
}) {
  const { isAuthenticated, isLoading, hasRole, storeId } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner size="lg" message="Loading..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-surface-900 mb-2">Access Denied</h1>
          <p className="text-surface-500">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  if (requiredStore && !storeId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-surface-900 mb-2">Store Required</h1>
          <p className="text-surface-500">Please select a store to continue.</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { isAuthenticated, isLoading, user, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner size="lg" message="Loading application..." />;
  }

  // Determine default route based on user role
  const getDefaultRoute = () => {
    if (!user) return '/login';
    if (hasRole('ADMIN')) return '/admin';
    if (hasRole('PRODUCT_MANAGER')) return '/product-manager';
    if (hasRole('STORE_MANAGER')) return '/store-manager';
    if (hasRole('SECURITY')) return '/security';
    return '/customer';
  };

  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/auth/*" element={<AuthRoutes />} />

      {/* Customer Routes */}
      <Route path="/customer" element={
        <ProtectedRoute allowedRoles={['CUSTOMER']} requiredStore>
          <CustomerLayout />
        </ProtectedRoute>
      }>
        <Route index element={<CustomerHomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="scan" element={<ScannerPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout/new" element={<CheckoutPage />} />
<Route path="checkout/:orderId" element={<CheckoutPage />} />
        <Route path="payment/:paymentId" element={<PaymentPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:orderId" element={<OrderDetailPage />} />
        <Route path="invoice/:orderId" element={<InvoicePage />} />
        <Route path="qr-pass/:orderId" element={<QRPassPage />} />
        <Route path="profile" element={<CustomerProfilePage />} />
        <Route path="settings" element={<CustomerSettingsPage />} />
      </Route>

      {/* Security Staff Routes */}
      <Route path="/security" element={
        <ProtectedRoute allowedRoles={['SECURITY', 'ADMIN']}>
          <SecurityLayout />
        </ProtectedRoute>
      }>
        <Route index element={<SecurityScannerPage />} />
        <Route path="scanner" element={<SecurityScannerPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="devices" element={<DevicesPage />} />
        <Route path="profile" element={<SecurityProfilePage />} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <AdminLayout />
        </ProtectedRoute>
      }>
        <Route index element={<DashboardPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="stores" element={<StoresPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="health" element={<HealthPage />} />
      </Route>

      {/* Product Manager Routes */}
      <Route path="/product-manager" element={
        <ProtectedRoute allowedRoles={['PRODUCT_MANAGER', 'ADMIN']}>
          <ProductManagerLayout />
        </ProtectedRoute>
      }>
        <Route index element={<PMDashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="stores" element={<StoreInventoryPage />} />
        <Route path="barcodes" element={<BarcodeManagementPage />} />
      </Route>

      {/* Store Manager Routes */}
      <Route path="/store-manager" element={
        <ProtectedRoute allowedRoles={['STORE_MANAGER', 'ADMIN']} requiredStore>
          <StoreManagerLayout />
        </ProtectedRoute>
      }>
        <Route index element={<SMDashboardPage />} />
        <Route path="analytics" element={<SMAnalyticsPage />} />
        <Route path="orders" element={<SMOrdersPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="revenue" element={<RevenuePage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="settings" element={<SMSettingsPage />} />
      </Route>

      {/* Redirect root to appropriate dashboard */}
      <Route
        path="/"
        element={
          isAuthenticated
            ? <Navigate to={getDefaultRoute()} replace />
            : <Navigate to="/auth/login" replace />
        }
      />

      {/* 404 */}
      <Route path="*" element={<Navigate to={isAuthenticated ? getDefaultRoute() : '/auth/login'} replace />} />
    </Routes>
  );
}

function App() {
  return (
    <>
      <AppRoutes />
      <Toaster position="top-right" />
    </>
  );
}

export default App;