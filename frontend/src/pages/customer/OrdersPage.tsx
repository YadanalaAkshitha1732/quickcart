import { useState } from 'react';
import { useOrders } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input } from '../../components/ui';
import { Package, Clock, CheckCircle, AlertTriangle, X, Loader2, ChevronLeft, ChevronRight, Search, Filter } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../../utils/format';

const statusConfig = {
  paid: { variant: 'success' as const, icon: CheckCircle, label: 'Paid' },
  pending: { variant: 'warning' as const, icon: Clock, label: 'Pending' },
  failed: { variant: 'danger' as const, icon: X, label: 'Failed' },
  cancelled: { variant: 'danger' as const, icon: X, label: 'Cancelled' },
  refunded: { variant: 'gray' as const, icon: AlertTriangle, label: 'Refunded' },
  partially_refunded: { variant: 'warning' as const, icon: AlertTriangle, label: 'Partially Refunded' },
};

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data: orders, isLoading, isFetching } = useOrders({
    page,
    page_size: 10,
    search: debouncedSearch || undefined,
    status: statusFilter || undefined,
  });

  const statusOptions = ['All', 'Paid', 'Pending', 'Failed', 'Cancelled', 'Refunded'];

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="h-8 w-48 bg-surface-200 rounded" />
          <div className="h-10 w-64 bg-surface-200 rounded" />
        </div>
        {[...Array(5)].map((_, i) => (
          <Card key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const items = orders?.items || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Order History
          </h1>
          <p className="text-surface-500">Track and manage your orders</p>
        </div>
      </div>

      {/* Search & Filters */}
      <Card padding="md">
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by order number..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2.5 border border-surface-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 focus:outline-none"
              aria-label="Search orders"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Status filters">
            {statusOptions.map(status => (
              <button
                key={status}
                onClick={() => { setStatusFilter(status === 'All' ? '' : status.toLowerCase()); setPage(1); }}
                className={clsx(
                  'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
                  statusFilter === (status === 'All' ? '' : status.toLowerCase())
                    ? 'bg-primary-600 text-white'
                    : 'bg-surface-100 text-surface-700 hover:bg-surface-200'
                )}
                aria-pressed={statusFilter === (status === 'All' ? '' : status.toLowerCase())}
              >
                {status}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Orders List */}
      {items.length === 0 ? (
        <Card className="text-center py-12">
          <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-medium text-surface-900 mb-1">{search || statusFilter ? 'No matching orders' : 'No orders yet'}</h3>
          <p className="text-surface-500 mb-4">
            {search || statusFilter ? 'Try adjusting your search or filters' : 'Start shopping to see your orders here'}
          </p>
          {!search && !statusFilter && (
            <Link to="/customer/catalog" className="btn btn-primary">
              <Package className="w-4 h-4" aria-hidden="true" />
              Browse Catalog
            </Link>
          )}
          {(search || statusFilter) && (
            <button onClick={() => { setSearch(''); setStatusFilter(''); }} className="btn btn-outline">
              Clear filters
            </button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((order: any) => {
            const config = statusConfig[order.status as keyof typeof statusConfig] || statusConfig.pending;
            const Icon = config.icon;
            return (
              <Link
                key={order.id}
                to={`/customer/orders/${order.id}`}
                className="card-hover p-4 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div className="w-14 h-14 rounded-xl bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <Package className="w-7 h-7 text-primary-600" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-surface-900">{order.order_number}</p>
                      <Badge variant={config.variant}>
                        <Icon className="w-3 h-3" aria-hidden="true" />
                        {config.label}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-surface-900">{formatCurrency(order.total)} {order.currency}</p>
                      <p className="text-xs text-surface-500">{formatRelativeTime(order.created_at)}</p>
                    </div>
                  </div>
                  <p className="text-sm text-surface-500 mt-1">
                    {order.item_count} item{order.item_count !== 1 ? 's' : ''} • {formatDateTime(order.created_at)}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-surface-300 flex-shrink-0" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {orders && orders.total_pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1 || isFetching}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </Button>
          <span className="text-sm text-surface-600 px-4">
            Page {page} of {orders.total_pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(orders.total_pages, p + 1))}
            disabled={page === orders.total_pages || isFetching}
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}

import { useDebounce } from '../../hooks/useDebounce';