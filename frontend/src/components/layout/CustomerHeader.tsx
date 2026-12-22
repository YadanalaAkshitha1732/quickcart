import { Link, useLocation, NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Menu, X, ShoppingCart, LogOut, User, Store, Barcode, Home, Settings, LayoutDashboard } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';

export function CustomerHeader() {
  const { user, logout, hasRole } = useAuth();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const navItems = [
    { path: '/customer', label: 'Home', icon: Home },
    { path: '/customer/catalog', label: 'Catalog', icon: Store },
    { path: '/customer/scan', label: 'Scan', icon: Barcode },
    { path: '/customer/cart', label: 'Cart', icon: ShoppingCart },
    { path: '/customer/orders', label: 'Orders', icon: LayoutDashboard },
  ];

  const getCartItemCount = () => {
    // This would come from a cart context or query
    return 0;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-surface-200">
      <nav className="container-page" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/customer" className="flex items-center gap-2 text-primary-600 font-bold text-xl" aria-label="QuickCart Home">
            <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span className="hidden sm:block">QuickCart</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex md:items-center md:gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || (item.path !== '/customer' && location.pathname.startsWith(item.path));
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => clsx(
                    'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
                  )}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.path === '/customer/cart' && getCartItemCount() > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs bg-primary-600 text-white rounded-full">
                      {getCartItemCount()}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Right side - Profile & Menu */}
          <div className="flex items-center gap-2">
            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-2 p-2 rounded-lg text-surface-600 hover:text-surface-900 hover:bg-surface-50 transition-colors"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label="User menu"
              >
                <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                  <User className="w-4 h-4 text-primary-600" aria-hidden="true" />
                </div>
                <span className="hidden sm:block text-sm font-medium">{user?.first_name}</span>
              </button>

              {isProfileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsProfileOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-surface-200 py-1 z-50 animate-fade-in">
                    <div className="px-4 py-3 border-b border-surface-200">
                      <p className="text-sm font-medium text-surface-900">{user?.first_name} {user?.last_name}</p>
                      <p className="text-xs text-surface-500 truncate">{user?.email}</p>
                    </div>
                    <NavLink
                      to="/customer/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-surface-700 hover:bg-surface-50"
                    >
                      <User className="w-4 h-4" aria-hidden="true" />
                      Profile
                    </NavLink>
                    <NavLink
                      to="/customer/settings"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-surface-700 hover:bg-surface-50"
                    >
                      <Settings className="w-4 h-4" aria-hidden="true" />
                      Settings
                    </NavLink>
                    <hr className="my-1 border-surface-200" />
                    <button
                      onClick={() => logout()}
                      className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 rounded-lg text-surface-600 hover:text-surface-900 hover:bg-surface-50 transition-colors"
              aria-expanded={isMenuOpen}
              aria-controls="mobile-menu"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {isMenuOpen ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div id="mobile-menu" className="md:hidden py-4 border-t border-surface-200 animate-slide-up">
            <div className="flex flex-col gap-1">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path || (item.path !== '/customer' && location.pathname.startsWith(item.path));
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={clsx(
                      'flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-colors',
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
                    )}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span>{item.label}</span>
                    {item.path === '/customer/cart' && getCartItemCount() > 0 && (
                      <span className="ml-auto px-2 py-0.5 text-xs bg-primary-600 text-white rounded-full">
                        {getCartItemCount()}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}