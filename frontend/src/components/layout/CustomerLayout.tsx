import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { CustomerHeader } from './CustomerHeader';
import { Home, Store, Barcode, ShoppingCart, LayoutDashboard } from 'lucide-react';
import { clsx } from 'clsx';

const navItems = [
  { path: '/customer', label: 'Home', icon: Home },
  { path: '/customer/catalog', label: 'Catalog', icon: Store },
  { path: '/customer/scan', label: 'Scan', icon: Barcode },
  { path: '/customer/cart', label: 'Cart', icon: ShoppingCart },
  { path: '/customer/orders', label: 'Orders', icon: LayoutDashboard },
];

export function CustomerLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-surface-50">
      <CustomerHeader />
      <main className="pt-16 pb-20 min-h-screen" id="main-content" role="main">
        <div className="container-page py-6">
          <Outlet />
        </div>
      </main>

      {/* Bottom Navigation for Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-white border-t border-surface-200 z-40" aria-label="Bottom navigation">
        <div className="grid grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.path !== '/customer' && location.pathname.startsWith(item.path));
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={clsx(
                  'flex flex-col items-center gap-1 px-2 py-3 transition-colors',
                  isActive
                    ? 'text-primary-600'
                    : 'text-surface-500 active:text-surface-700'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={clsx('w-6 h-6', isActive ? 'fill-current' : '')} aria-hidden="true" />
                <span className="text-xs font-medium">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}