import { useCart } from '../../hooks/useApi';
import { useOrders } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge } from '../../components/ui';
import { ShoppingCart, Package, CreditCard, Barcode, ArrowRight, Clock, CheckCircle, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency } from '../../utils/format';

export function CustomerHomePage() {
  const { user, storeId } = useAuth();
  const { data: cart, isLoading: cartLoading } = useCart();
  const { data: orders, isLoading: ordersLoading } = useOrders({ page_size: 5 });

  const itemCount = cart?.item_count || 0;
  const cartTotal = cart?.total || 0;
  const recentOrders = orders?.items || [];

  const stats = [
    { label: 'Cart Items', value: itemCount.toString(), icon: ShoppingCart, color: 'text-blue-600', bg: 'bg-blue-100' },
    { label: 'Cart Total', value: formatCurrency(cartTotal), icon: CreditCard, color: 'text-green-600', bg: 'bg-green-100' },
    { label: 'Recent Orders', value: recentOrders.length.toString(), icon: Package, color: 'text-purple-600', bg: 'bg-purple-100' },
    { label: 'Store', value: 'Demo Store', icon: Barcode, color: 'text-orange-600', bg: 'bg-orange-100' },
  ];

  const quickActions = [
    { label: 'Browse Catalog', href: '/customer/catalog', icon: Package, description: 'Find products by category' },
    { label: 'Scan Barcode', href: '/customer/scan', icon: Barcode, description: 'Use camera to scan items' },
    { label: 'View Cart', href: '/customer/cart', icon: ShoppingCart, description: `${itemCount} items · ${formatCurrency(cartTotal)}` },
    { label: 'Order History', href: '/customer/orders', icon: Clock, description: 'View past purchases' },
  ];

  if (cartLoading || ordersLoading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => (
            <Card key={i} className="h-24" />
          ))}
        </div>
        <Card className="h-64" />
        <Card className="h-80" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Welcome back, {user?.first_name}!</h1>
          <p className="text-surface-500 mt-1">Ready to shop smarter and faster?</p>
        </div>
        {itemCount > 0 && (
          <Link to="/customer/cart" className="btn btn-primary">
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            View Cart ({itemCount})
          </Link>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="card-hover" padding="md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-surface-500">{stat.label}</p>
                  <p className="text-2xl font-bold text-surface-900 mt-1">{stat.value}</p>
                </div>
                <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', stat.bg)}>
                  <Icon className={clsx('w-6 h-6', stat.color)} aria-hidden="true" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
              <Barcode className="w-4 h-4 text-primary-600" aria-hidden="true" />
            </span>
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <Link
                  key={index}
                  to={action.href}
                  className={clsx(
                    'card-hover p-4 flex flex-col items-center text-center gap-3 transition-all duration-200',
                    'border-2 border-surface-200 hover:border-primary-300'
                  )}
                >
                  <div className="w-14 h-14 rounded-xl bg-primary-50 flex items-center justify-center">
                    <Icon className="w-7 h-7 text-primary-600" aria-hidden="true" />
                  </div>
                  <span className="font-medium text-surface-900">{action.label}</span>
                  <p className="text-xs text-surface-500">{action.description}</p>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent Orders */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                <Clock className="w-4 h-4 text-purple-600" aria-hidden="true" />
              </span>
              Recent Orders
            </CardTitle>
            <Link to="/customer/orders" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
              View all <ArrowRight className="w-4 h-4 inline ml-1" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
              <h3 className="text-lg font-medium text-surface-900 mb-1">No orders yet</h3>
              <p className="text-surface-500 mb-4">Start shopping to see your orders here</p>
              <Link to="/customer/catalog" className="btn btn-primary">
                <Package className="w-4 h-4" aria-hidden="true" />
                Browse Catalog
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order: any) => (
                <Link
                  key={order.id}
                  to={`/customer/orders/${order.id}`}
                  className="flex items-center justify-between p-4 rounded-lg border border-surface-200 hover:bg-surface-50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary-50 flex items-center justify-center">
                      <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-medium text-surface-900">{order.order_number}</p>
                      <p className="text-sm text-surface-500">
                        {order.item_count} item{order.item_count !== 1 ? 's' : ''} • {formatCurrency(order.total)} {order.currency}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={
                      order.status === 'paid' ? 'success' :
                      order.status === 'pending' ? 'warning' :
                      order.status === 'cancelled' ? 'danger' : 'gray'
                    }>
                      {order.status === 'paid' && <CheckCircle className="w-3 h-3" aria-hidden="true" />}
                      {order.status === 'pending' && <Clock className="w-3 h-3" aria-hidden="true" />}
                      {order.status === 'cancelled' && <AlertTriangle className="w-3 h-3" aria-hidden="true" />}
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </Badge>
                    <ArrowRight className="w-5 h-5 text-surface-400" aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Demo Banner */}
      <div className="bg-primary-50 border border-primary-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-primary-700 font-bold text-sm">!</span>
          </div>
          <div>
            <h3 className="font-medium text-primary-900">Demo Mode Active</h3>
            <p className="text-sm text-primary-700 mt-1">
              This is a demonstration version. Payments are simulated and no real transactions occur.
              All data is stored locally and will be reset periodically.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}