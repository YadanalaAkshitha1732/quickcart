import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input, Table, TableHeader, TableBody, TableRow, TableCell, TableHead, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  CreditCard, DollarSign, RefreshCw, Download, Filter, Calendar,
  ChevronLeft, ChevronRight, AlertTriangle, CheckCircle, XCircle,
  BarChart3, PieChart, Users, Package, Clock, Eye
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreTransactionsReport } from '../../hooks/useApi';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function TransactionsPage() {
  const { showToast } = useToast();
  const { storeId } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('list');
  const [dateRange, setDateRange] = useState<string>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<string>('');
  const [providerFilter, setProviderFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const paymentStatuses = [
    { value: '', label: 'All Statuses' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'SUCCEEDED', label: 'Succeeded' },
    { value: 'FAILED', label: 'Failed' },
    { value: 'CANCELLED', label: 'Cancelled' },
    { value: 'REFUNDED', label: 'Refunded' },
  ];

  const paymentMethods = [
    { value: '', label: 'All Methods' },
    { value: 'UPI', label: 'UPI' },
    { value: 'CARD', label: 'Card' },
    { value: 'NET_BANKING', label: 'Net Banking' },
    { value: 'WALLET', label: 'Wallet' },
    { value: 'CASH', label: 'Cash' },
  ];

  const providers = [
    { value: '', label: 'All Providers' },
    { value: 'DEMO', label: 'Demo' },
    { value: 'RAZORPAY', label: 'Razorpay' },
    { value: 'STRIPE', label: 'Stripe' },
    { value: 'PHONEPE', label: 'PhonePe' },
    { value: 'PAYTM', label: 'Paytm' },
    { value: 'CASHFREE', label: 'Cashfree' },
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
  const transactionsParams = useMemo(() => ({
    page,
    page_size: pageSize,
    status: statusFilter || undefined,
    method: methodFilter || undefined,
    provider: providerFilter || undefined,
    date_from: dateParams.date_from,
    date_to: dateParams.date_to,
  }), [page, pageSize, statusFilter, methodFilter, providerFilter, dateParams.date_from, dateParams.date_to]);
  const { data, isLoading, error } = useStoreTransactionsReport(storeId || '', transactionsParams);

  const transactions = data?.items || [];
  const total = data?.total || 0;
  const totalPages = data?.total_pages || 1;

  const successful = transactions.filter((t: any) => t.status === 'SUCCEEDED').length;
  const failed = transactions.filter((t: any) => t.status === 'FAILED').length;
  const pending = transactions.filter((t: any) => t.status === 'PENDING').length;
  const refunded = transactions.filter((t: any) => t.status === 'REFUNDED').length;

  const totalAmount = transactions.reduce((sum: number, t: any) => sum + Number(t.amount), 0);
  const successRate = total > 0 ? (successful / total) * 100 : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Transactions
          </h1>
          <p className="text-surface-500">Track payment transactions and their statuses</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => {}}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button>
            <Download className="w-4 h-4" aria-hidden="true" />
            Export
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <MetricCard title="Total Transactions" value={total.toLocaleString()} icon={BarChart3} color="blue" />
        <MetricCard title="Successful" value={successful} icon={CheckCircle} color="green" />
        <MetricCard title="Failed" value={failed} icon={XCircle} color="red" />
        <MetricCard title="Pending" value={pending} icon={Clock} color="yellow" />
        <MetricCard title="Refunded" value={refunded} icon={AlertTriangle} color="purple" />
        <MetricCard title="Success Rate" value={successRate.toFixed(1) + '%'} icon={PieChart} color="indigo" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={setActiveTab}>
        <TabList className="w-full">
          <Tab value="list" className="flex-1">Transaction List</Tab>
          <Tab value="summary" className="flex-1">Summary</Tab>
        </TabList>

        {/* List Tab Panel */}
        <TabPanel value="list" className="space-y-6">
          {/* Filters */}
          <Card padding="md">
            <CardContent className="pt-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Search</label>
                  <Input
                    placeholder="Transaction ID, order ID, customer..."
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
                  <label className="text-xs font-medium text-surface-500 uppercase">Status</label>
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                  >
                    {paymentStatuses.map(s => (
                      <SelectOption key={s.value} value={s.value}>{s.label}</SelectOption>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Method</label>
                  <Select
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value as any)}
                  >
                    {paymentMethods.map(s => (
                      <SelectOption key={s.value} value={s.value}>{s.label}</SelectOption>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Provider</label>
                  <Select
                    value={providerFilter}
                    onChange={(e) => setProviderFilter(e.target.value as any)}
                  >
                    {providers.map(s => (
                      <SelectOption key={s.value} value={s.value}>{s.label}</SelectOption>
                    ))}
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Transactions Table */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Transactions ({total})</span>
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
              ) : transactions.length === 0 ? (
                <div className="text-center py-12">
                  <AlertTriangle className="w-12 h-12 text-surface-200 mx-auto mb-4" aria-hidden="true" />
                  <h3 className="text-lg font-medium text-surface-900 mb-2">No transactions found</h3>
                  <p className="text-surface-500">Try adjusting your filters or date range.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full" role="table">
                    <thead className="bg-surface-50 border-b border-surface-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Transaction ID</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Order ID</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Customer</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Amount</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Method</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Provider</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Created</th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {transactions.map((txn: any) => (
                        <tr key={txn.id} className="hover:bg-surface-50">
                          <td className="px-6 py-4 font-medium text-surface-900 text-sm font-mono">
                            {txn.order_number}
                          </td>
                          <td className="px-6 py-4 text-sm font-mono text-surface-600">
                            {txn.order_id}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <div>
                              <p className="font-medium text-surface-900">{txn.customer_name}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm font-mono font-medium text-surface-900">
                            {formatCurrency(Number(txn.amount))}
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            {txn.method}
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600 capitalize">
                            {txn.provider}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <Badge variant={getStatusVariant(txn.status)}>
                              {txn.status}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            {formatDateTime(txn.created_at)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Button variant="outline" size="sm" onClick={() => {}}>
                              <Eye className="w-3 h-3" aria-hidden="true" />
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
              <h3 className="text-sm font-medium text-red-800 mb-1">Error loading transactions</h3>
              <p className="text-sm text-red-600">{error.message || 'Unknown error'}</p>
            </div>
          )}
        </TabPanel>

        {/* Summary Tab Panel */}
        <TabPanel value="summary" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card padding="md">
              <CardHeader>
                <CardTitle>Transaction Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Total Transactions</span>
                    <span className="text-sm font-medium text-surface-900">{total}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Successful</span>
                    <span className="text-sm font-medium text-green-600">{successful}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Failed</span>
                    <span className="text-sm font-medium text-red-600">{failed}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Pending</span>
                    <span className="text-sm font-medium text-yellow-600">{pending}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Refunded</span>
                    <span className="text-sm font-medium text-purple-600">{refunded}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-surface-200 pt-4">
                    <span className="text-sm text-surface-500">Success Rate</span>
                    <span className="text-sm font-medium text-indigo-600">{successRate.toFixed(1)}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-surface-500">Total Volume</span>
                    <span className="text-sm font-mono font-medium text-surface-900">{formatCurrency(totalAmount)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card padding="md">
              <CardHeader>
                <CardTitle>Methods Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {paymentMethods
                    .filter((m: any) => m.value)
                    .map((method: any) => {
                      const count = transactions.filter((t: any) => t.method === method.value).length;
                      const amount = transactions.filter((t: any) => t.method === method.value).reduce((sum: number, t: any) => sum + Number(t.amount), 0);
                      const pct = totalAmount > 0 ? (amount / totalAmount * 100).toFixed(1) : 0;
                      return (
                        <div key={method.value} className="flex items-center justify-between py-2 border-b border-surface-100 last:border-0">
                          <span className="text-sm text-surface-600">{method.label}</span>
                          <span className="text-sm font-mono text-surface-900">{formatCurrency(amount)} ({pct}%)</span>
                        </div>
                      );
                    })}
                </div>
              </CardContent>
            </Card>

            <Card padding="md">
              <CardHeader>
                <CardTitle>Providers Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {providers
                    .filter((p: any) => p.value)
                    .map((provider: any) => {
                      const count = transactions.filter((t: any) => t.provider === provider.value).length;
                      const amount = transactions.filter((t: any) => t.provider === provider.value).reduce((sum: number, t: any) => sum + Number(t.amount), 0);
                      const pct = totalAmount > 0 ? (amount / totalAmount * 100).toFixed(1) : 0;
                      return (
                        <div key={provider.value} className="flex items-center justify-between py-2 border-b border-surface-100 last:border-0">
                          <span className="text-sm text-surface-600">{provider.label}</span>
                          <span className="text-sm font-mono text-surface-900">{formatCurrency(amount)} ({pct}%)</span>
                        </div>
                      );
                    })}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: any; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    red: 'bg-red-100 text-red-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-surface-500 truncate">{title}</p>
        <p className="text-2xl font-bold text-surface-900 truncate">{value}</p>
      </div>
    </Card>
  );
}

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'gray' | 'primary' | 'blue' | 'green' | 'orange' | 'purple';

function getStatusVariant(status: string): BadgeVariant {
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