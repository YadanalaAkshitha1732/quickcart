import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard, Package, Box, Tag, Settings, LogOut, User,
  Plus, Search, Filter, Menu, X, Building2, Tag as TagIcon
} from 'lucide-react';
import { clsx } from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const pmNavItems = [
  { path: '/product-manager', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { path: '/product-manager/products', label: 'Products', icon: Package },
  { path: '/product-manager/categories', label: 'Categories', icon: Tag },
  { path: '/product-manager/stores', label: 'Store Inventory', icon: Building2 },
  { path: '/product-manager/barcodes', label: 'Barcode Management', icon: TagIcon },
];

export function ProductManagerLayout() {
  const location = useLocation();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-surface-50 flex">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-surface-200 z-30 hidden lg:flex flex-col">
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-surface-200">
            <Link to="/product-manager" className="flex items-center gap-3 text-primary-600 font-bold text-xl">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span>QuickCart</span>
            </Link>
            <p className="text-xs text-surface-500 mt-2">Product Manager</p>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Product Manager navigation">
            {pmNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? location.pathname === item.path
                : location.pathname.startsWith(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* User Section */}
          <div className="p-4 border-t border-surface-200">
            <div className="flex items-center gap-3 px-3 py-2">
              <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-900 truncate">{user?.first_name} {user?.last_name}</p>
                <p className="text-xs text-surface-500 truncate">Product Manager</p>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <NavLink
                to="/product-manager/profile"
                className="flex items-center gap-2 px-3 py-2 text-sm text-surface-600 hover:text-surface-900 hover:bg-surface-50 rounded-lg transition-colors"
              >
                <User className="w-4 h-4" aria-hidden="true" />
                Profile
              </NavLink>
              <button
                onClick={() => logout()}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      <MobileSidebar location={location} user={user} onLogout={logout} />

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 min-h-screen" id="main-content" role="main">
        {/* Top Bar for Mobile */}
        <header className="sticky top-0 z-20 bg-white border-b border-surface-200 lg:hidden">
          <div className="flex h-16 items-center justify-between px-4">
            <MobileMenuButton onClick={() => {}} />
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-surface-900">Product Manager</span>
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
              </div>
            </div>
          </div>
        </header>

        <div className="p-6 lg:p-8 pt-6 lg:pt-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

// Mobile Sidebar Component
function MobileSidebar({ location, user, onLogout }: {
  location: ReturnType<typeof useLocation>;
  user: any;
  onLogout: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={clsx(
        'fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-surface-200 z-50 lg:hidden transform transition-transform duration-300 ease-in-out',
        isOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-surface-200 flex items-center justify-between">
            <span className="font-bold text-xl text-primary-600">QuickCart</span>
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-lg text-surface-500 hover:bg-surface-100"
              aria-label="Close menu"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {pmNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? location.pathname === item.path
                : location.pathname.startsWith(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
                  )}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
          <div className="p-4 border-t border-surface-200 space-y-2">
            <button
              onClick={() => { onLogout(); setIsOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="p-2 rounded-lg text-surface-600 hover:bg-surface-100"
      aria-label="Open menu"
    >
      <Menu className="w-6 h-6" aria-hidden="true" />
    </button>
  );
}