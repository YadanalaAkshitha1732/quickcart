import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input, Table, TableHeader, TableBody, TableRow, TableCell, TableHead, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  ShoppingCart, Users, Clock, Package, Filter, Calendar,
  Download, ChevronLeft, ChevronRight, Eye, XCircle, AlertTriangle
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreOrdersReport } from '../../hooks/useApi';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function OrdersPage() {
  const { showToast } = useToast();
  const { storeId } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const statuses = [
    { value: '', label: 'All Statuses' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'CONFIRMED', label: 'Confirmed' },
    { value: 'PROCESSING', label: 'Processing' },
    { value: 'SHIPPED', label: 'Shipped' },
    { value: 'DELIVERED', label: 'Delivered' },
    { value: 'PAID', label: 'Paid' },
    { value: 'CANCELLED', label: 'Cancelled' },
    { value: 'REFUNDED', label: 'Refunded' },
  ];

  const paymentStatuses = [
    { value: '', label: 'All Payment Statuses' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'SUCCEEDED', label: 'Succeeded' },
    { value: 'FAILED', label: 'Failed' },
    { value: 'CANCELLED', label: 'Cancelled' },
    { value: 'REFUNDED', label: 'Refunded' },
  ];

  // Date range to query params
  const getDateParams = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);

    let date_from: string | undefined;
    let date_to: string | undefined;

    switch (dateRange) {
      case 'today':
        date_from = today.toISOString();
        date_to = now.toISOString();
        break;
      case 'week':
        date_from = weekStart.toISOString();
        date_to = now.toISOString();
        break;
      case 'month':
        date_from = monthStart.toISOString();
        date_to = now.toISOString();
        break;
      case 'quarter':
        date_from = quarterStart.toISOString();
        date_to = now.toISOString();
        break;
    }

    return { date_from, date_to };
  };

  const dateParams = useMemo(() => getDateParams(), [dateRange]);
  const ordersParams = useMemo(() => ({
    page,
    page_size: pageSize,
    status: statusFilter || undefined,
    payment_status: paymentStatusFilter || undefined,
    date_from: dateParams.date_from,
    date_to: dateParams.date_to,
    search: searchQuery || undefined,
  }), [page, pageSize, statusFilter, paymentStatusFilter, dateParams.date_from, dateParams.date_to, searchQuery]);
  const { data, isLoading, error } = useStoreOrdersReport(storeId || '', ordersParams);

  const orders = data?.items || [];
  const total = data?.total || 0;
  const totalPages = data?.total_pages || 1;

  // Counts by status from full orders data
  const statusCounts = {
    pending: orders.filter((o: any) => o.order_status === 'PENDING').length,
    completed: orders.filter((o: any) => o.order_status === 'PAID' || o.order_status === 'DELIVERED').length,
    processing: orders.filter((o: any) => o.order_status === 'PROCESSING').length,
    shipped: orders.filter((o: any) => o.order_status === 'SHIPPED').length,
    cancelled: orders.filter((o: any) => o.order_status === 'CANCELLED').length,
  };

  const totalRevenue = orders.reduce((sum: number, o: any) => sum + Number(o.total), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Orders
          </h1>
          <p className="text-surface-500">Manage and track store orders</p>
        </div>
        <div className="flex items-center gap-3">
          <Button>
            <Download className="w-4 h-4" aria-hidden="true" />
            Export
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <SummaryCard title="Total Orders" value={total.toLocaleString()} icon={ShoppingCart} color="blue" />
        <SummaryCard title="Pending" value={statusCounts.pending} icon={Clock} color="yellow" />
        <SummaryCard title="Completed" value={statusCounts.completed} icon={CheckIcon} color="green" />
        <SummaryCard title="Processing" value={statusCounts.processing} icon={Package} color="indigo" />
        <SummaryCard title="Shipped" value={statusCounts.shipped} icon={TruckIcon} color="purple" />
        <SummaryCard title="Cancelled" value={statusCounts.cancelled} icon={XCircle} color="red" />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <RevenueCard value={totalRevenue} />
      </div>

      {/* Filters */}
      <Card padding="md">
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-surface-500 uppercase">Search</label>
              <Input
                placeholder="Order ID, customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-surface-500 uppercase">Date Range</label>
              <Select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as any)}
              >
                <SelectOption value="today">Today</SelectOption>
                <SelectOption value="week">This Week</SelectOption>
                <SelectOption value="month">This Month</SelectOption>
                <SelectOption value="quarter">This Quarter</SelectOption>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-surface-500 uppercase">Order Status</label>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
              >
                {statuses.map(s => (
                  <SelectOption key={s.value} value={s.value}>{s.label}</SelectOption>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-surface-500 uppercase">Payment Status</label>
              <Select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value as any)}
              >
                {paymentStatuses.map(s => (
                  <SelectOption key={s.value} value={s.value}>{s.label}</SelectOption>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-surface-500 uppercase">Store</label>
              <Select disabled>
                <SelectOption value="">Current Store Only</SelectOption>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Orders ({total})</span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </Button>
              <span className="text-xs text-surface-500">Page {page} of {totalPages}</span>
              <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4">
                  <div className="h-12 w-12 rounded-full bg-surface-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-surface-200 rounded" style={{ width: '40%' }} />
                    <div className="h-4 bg-surface-200 rounded" style={{ width: '60%' }} />
                    <div className="h-4 bg-surface-200 rounded" style={{ width: '30%' }} />
                    <div className="h-4 bg-surface-200 rounded" style={{ width: '50%' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12">
              <AlertTriangle className="w-12 h-12 text-surface-200 mx-auto mb-4" aria-hidden="true" />
              <h3 className="text-lg font-medium text-surface-900 mb-2">No orders found</h3>
              <p className="text-surface-500">Try adjusting your filters or date range.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Order ID</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Customer</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Store</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Items</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Total</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Payment</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {orders.map((order: any) => (
                    <tr key={order.id} className="hover:bg-surface-50">
                      <td className="px-6 py-4 font-medium text-surface-900 text-sm font-mono">
                        {order.order_number}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div>
                          <p className="font-medium text-surface-900">{order.customer_name}</p>
                          {order.customer_email && <p className="text-xs text-surface-500">{order.customer_email}</p>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">{order.store_name || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-surface-600">{order.items_count}</td>
                      <td className="px-6 py-4 text-sm font-mono font-medium text-surface-900">
                        {formatCurrency(Number(order.total))}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <Badge variant={getStatusVariant(order.order_status)}>
                          {order.order_status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <Badge variant={getPaymentVariant(order.payment_status)}>
                          {order.payment_status}
                        </Badge>
                        <p className="text-xs text-surface-400">{order.payment_method || 'N/A'}</p>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">
                        {formatDateTime(order.created_at)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {}}
                          className="gap-1.5"
                        >
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span className="hidden sm:inline">View</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-red-800 mb-1">Error loading orders</h3>
          <p className="text-sm text-red-600">{error.message || 'Unknown error'}</p>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, color }: { title: string; value: number | string; icon: any; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600 border-blue-200',
    green: 'bg-green-100 text-green-600 border-green-200',
    yellow: 'bg-yellow-100 text-yellow-600 border-yellow-200',
    indigo: 'bg-indigo-100 text-indigo-600 border-indigo-200',
    purple: 'bg-purple-100 text-purple-600 border-purple-200',
    red: 'bg-red-100 text-red-600 border-red-200',
  };

  return (
    <Card padding="md" className={clsx('border', colorClasses[color])}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-surface-500">{title}</p>
          <p className="text-2xl font-bold text-surface-900">{value}</p>
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: colorClasses[color].includes('border') ? 'transparent' : '' }}>
          <Icon className="w-5 h-5" aria-hidden="true" style={{ color: 'currentColor' }} />
        </div>
      </div>
    </Card>
  );
}

function RevenueCard({ value }: { value: number }) {
  return (
    <Card padding="md" className="border border-surface-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-surface-500">Total Revenue</p>
          <p className="text-2xl font-bold text-surface-900">{formatCurrency(value)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
          <DollarSign />
        </div>
      </div>
    </Card>
  );
}

function CheckIcon() {
  return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/></svg>;
}

function TruckIcon() {
  return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11H9a2 2 0 002 2m0 0V9a2 2 0 012-2m0 0V9a2 2 0 012-2m-2 2h-2a2 2 0 00-2 2v2a2 2 0 012 2z"/></svg>;
}

function DollarSign() {
  return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>;
}

function getStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'PAID':
    case 'DELIVERED':
      return 'success';
    case 'PENDING':
    case 'CONFIRMED':
    case 'PROCESSING':
      return 'warning';
    case 'SHIPPED':
      return 'info';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'default';
  }
}

function getPaymentVariant(status: string): BadgeVariant {
  switch (status) {
    case 'SUCCEEDED':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'FAILED':
    case 'CANCELLED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'default';
  }
}

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'gray' | 'primary' | 'blue' | 'green' | 'orange' | 'purple';