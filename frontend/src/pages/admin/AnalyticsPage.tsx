import { useState, useMemo } from 'react';
import { useAdminDashboardMetrics, useAdminRevenueChart, useAdminOrdersChart, useAdminPaymentsChart, useAdminCheckoutPassesChart, useAdminRecentActivity } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input } from '../../components/ui';
import {
  TrendingUp, TrendingDown, DollarSign, ShoppingCart, CreditCard, Shield,
  Filter, Download, ChevronLeft, ChevronRight, RefreshCw, Loader2,
  Calendar, BarChart2, PieChart, Activity, AlertTriangle
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime, formatCurrency } from '../../utils/format';

export function AnalyticsPage() {
  const { showToast } = useToast();
  const [refreshKey, setRefreshKey] = useState(0);
  const [periodDays, setPeriodDays] = useState(7);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Fetch data
  const { data: metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useAdminDashboardMetrics();
  const { data: revenueChart, isLoading: revenueLoading, refetch: refetchRevenue } = useAdminRevenueChart(periodDays);
  const { data: ordersChart, isLoading: ordersLoading, refetch: refetchOrders } = useAdminOrdersChart(periodDays);
  const { data: paymentsChart, isLoading: paymentsLoading, refetch: refetchPayments } = useAdminPaymentsChart(periodDays);
  const { data: passesChart, isLoading: passesLoading, refetch: refetchPasses } = useAdminCheckoutPassesChart(periodDays);
  const { data: recentActivity, isLoading: activityLoading, refetch: refetchActivity } = useAdminRecentActivity(20);

  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
    refetchMetrics();
    refetchRevenue();
    refetchOrders();
    refetchPayments();
    refetchPasses();
    refetchActivity();
    showToast({ type: 'success', title: 'Refreshed', message: 'Analytics data updated' });
  };

  const isLoading = metricsLoading || revenueLoading || ordersLoading || paymentsLoading || passesLoading;

  // Summary cards data
  const summaryCards = useMemo(() => {
    if (!metrics) return [];
    return [
      {
        title: 'Total Users',
        value: metrics.total_users?.toLocaleString() || '0',
        subtitle: `${metrics.active_users || 0} active`,
        icon: 'Users',
        color: 'primary',
        trend: { value: 0, positive: true },
      },
      {
        title: 'Stores',
        value: metrics.total_stores || 0,
        subtitle: `${metrics.active_stores || 0} active`,
        icon: 'Building2',
        color: 'blue',
      },
      {
        title: 'Total Orders',
        value: metrics.total_orders?.toLocaleString() || '0',
        subtitle: `${metrics.orders_today || 0} today`,
        icon: 'ShoppingCart',
        color: 'green',
        trend: { value: 0, positive: true },
      },
      {
        title: 'Total Revenue',
        value: formatCurrency(metrics.total_revenue || 0),
        subtitle: `Today: ${formatCurrency(metrics.revenue_today || 0)}`,
        icon: 'CreditCard',
        color: 'purple',
        trend: { value: 0, positive: true },
      },
      {
        title: 'Pending Payments',
        value: metrics.pending_payments || 0,
        subtitle: `${metrics.failed_payments || 0} failed`,
        icon: 'CreditCard',
        color: 'warning',
        trend: { value: 0, positive: false },
      },
      {
        title: 'Active Passes',
        value: metrics.active_passes || 0,
        subtitle: `${metrics.used_passes_today || 0} used today`,
        icon: 'Shield',
        color: 'indigo',
      },
    ];
  }, [metrics]);

  const getIcon = (name: string) => {
    const icons: Record<string, any> = {
      Users: 'Users',
      Building2: 'Building2',
      ShoppingCart: 'ShoppingCart',
      CreditCard: 'CreditCard',
      Shield: 'Shield',
    };
    return icons[name] || 'Activity';
  };

  if (isLoading && !metrics) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" key={refreshKey}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Analytics
          </h1>
          <p className="text-surface-500">System analytics and business metrics</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Refreshing...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Refresh
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Period Selector */}
      <Card padding="md" className="bg-white border-surface-200">
        <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-surface-700">Period:</label>
              <Select value={periodDays.toString()} onChange={(e) => { setPeriodDays(Number(e.target.value)); setRefreshKey(k => k + 1); }}>
                <SelectOption value="7">Last 7 Days</SelectOption>
                <SelectOption value="30">Last 30 Days</SelectOption>
                <SelectOption value="90">Last 90 Days</SelectOption>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-surface-700">From:</label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-40" />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-surface-700">To:</label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-40" />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => showToast({ type: 'success', title: 'Export', message: 'CSV export functionality to be implemented' })} disabled={!metrics}>
              <Download className="w-4 h-4" aria-hidden="true" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map((card, index) => (
          <MetricCard
            key={index}
            title={card.title}
            value={card.value}
            subtitle={card.subtitle}
            iconName={card.icon}
            color={card.color as any}
            trend={card.trend}
          />
        ))}
      </div>

      {/* Charts Row 1 - Revenue & Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-green-600" aria-hidden="true" />
                Revenue (Last {periodDays} Days)
              </span>
              <Badge variant="gray">INR</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <div className="h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" aria-hidden="true" />
              </div>
            ) : (
              <RevenueChart data={revenueChart?.data || []} />
            )}
          </CardContent>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Orders (Last {periodDays} Days)
              </span>
              <Badge variant="gray">Count</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <div className="h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" aria-hidden="true" />
              </div>
            ) : (
              <OrdersChart data={ordersChart?.data || []} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 - Payments & Checkout Passes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-purple-600" aria-hidden="true" />
                Payment Status (Last {periodDays} Days)
              </span>
              <Badge variant="gray">Count</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {paymentsLoading ? (
              <div className="h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" aria-hidden="true" />
              </div>
            ) : (
              <PaymentsChart data={paymentsChart?.data || []} />
            )}
          </CardContent>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-600" aria-hidden="true" />
                Checkout Pass Usage (Last {periodDays} Days)
              </span>
              <Badge variant="gray">Count</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {passesLoading ? (
              <div className="h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" aria-hidden="true" />
              </div>
            ) : (
              <CheckoutPassesChart data={passesChart?.data || []} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Payment Status Summary */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieChart className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Payment Status Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PaymentStatusSummary data={paymentsChart?.data || []} />
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-surface-200 flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Recent Admin Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-surface-200">
            {recentActivity?.items?.map((log: any, index: number) => (
              <div key={index} className="px-6 py-4 hover:bg-surface-50">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                    <Activity className="w-4 h-4 text-primary-600" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-surface-900">{log.action || 'System Event'}</p>
                    <p className="text-sm text-surface-500 truncate">
                      {log.actor_name ? `by ${log.actor_name}` : log.actor_identifier || 'System'}
                      {log.entity_type && ` • ${log.entity_type}`}
                      {log.entity_id && ` #${log.entity_id.slice(0, 8)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={log.outcome === 'success' ? 'success' : log.outcome === 'failed' ? 'danger' : 'default'}>
                      {log.outcome}
                    </Badge>
                    <span className="text-xs text-surface-400 whitespace-nowrap">{log.created_at ? formatRelativeTime(log.created_at) : 'N/A'}</span>
                  </div>
                </div>
              </div>
            )) || (
              <div className="px-6 py-8 text-center">
                <Activity className="w-12 h-12 text-surface-300 mx-auto mb-2" aria-hidden="true" />
                <p className="text-surface-500">No recent activity</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  iconName,
  color,
  trend
}: {
  title: string;
  value: string | number;
  subtitle: string;
  iconName: string;
  color: 'primary' | 'blue' | 'green' | 'purple' | 'warning' | 'indigo';
  trend?: { value: number; positive: boolean };
}) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    warning: 'bg-yellow-100 text-yellow-600',
    indigo: 'bg-indigo-100 text-indigo-600',
  };

  const icons: Record<string, any> = {
    Users: () => <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
    Building2: () => <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" /><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /><path d="M10 6h4" /><path d="M10 10h4" /><path d="M10 14h4" /><path d="M10 18h4" /></svg>,
    ShoppingCart: () => <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>,
    CreditCard: () => <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2" /><line x1="2" x2="22" y1="10" y2="10" /></svg>,
    Shield: () => <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  };

  const Icon = icons[iconName] || icons.Activity || (() => <Activity className="w-6 h-6" aria-hidden="true" />);

  return (
    <Card padding="md" className="flex flex-col">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-surface-500">{title}</p>
          <p className="text-2xl font-bold text-surface-900 mt-1">{value}</p>
          <p className="text-xs text-surface-400 mt-1">{subtitle}</p>
        </div>
        <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
          <Icon />
        </div>
      </div>
      {trend && (
        <div className="mt-3 flex items-center gap-1">
          <span className={clsx('text-sm font-medium', trend.positive ? 'text-green-600' : 'text-red-600')}>
            {trend.positive ? '↑' : '↓'} {trend.value}%
          </span>
          <span className="text-xs text-surface-400">vs last period</span>
        </div>
      )}
    </Card>
  );
}

function RevenueChart({ data }: { data: Array<{ date: string; label: string; revenue: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center text-surface-500">
        <p>No revenue data available</p>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.map(d => d.revenue), 1);

  return (
    <div className="h-64 flex items-end justify-around gap-2">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1" title={`${item.label}: ${formatCurrency(item.revenue)}`}>
          <div
            className="w-full bg-green-600 rounded-t transition-all duration-300 hover:bg-green-700 cursor-pointer"
            style={{ height: `${(item.revenue / maxRevenue) * 100}%`, minHeight: item.revenue > 0 ? '20px' : '4px' }}
          />
          <span className="text-xs text-surface-500 mt-2">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function OrdersChart({ data }: { data: Array<{ date: string; label: string; orders: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center text-surface-500">
        <p>No orders data available</p>
      </div>
    );
  }

  const maxOrders = Math.max(...data.map(d => d.orders), 1);

  return (
    <div className="h-64 flex items-end justify-around gap-2">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1" title={`${item.label}: ${item.orders} orders`}>
          <div
            className="w-full bg-blue-600 rounded-t transition-all duration-300 hover:bg-blue-700 cursor-pointer"
            style={{ height: `${(item.orders / maxOrders) * 100}%`, minHeight: item.orders > 0 ? '20px' : '4px' }}
          />
          <span className="text-xs text-surface-500 mt-2">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function PaymentsChart({ data }: { data: Array<{ date: string; label: string; succeeded: number; pending: number; failed: number; cancelled: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center text-surface-500">
        <p>No payment data available</p>
      </div>
    );
  }

  const maxCount = Math.max(...data.map(d => d.succeeded + d.pending + d.failed + d.cancelled), 1);

  return (
    <div className="h-64 flex items-end justify-around gap-1">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1 gap-0.5">
          <div className="w-full flex-1 flex flex-col-reverse" style={{ height: `${((item.succeeded + item.pending + item.failed + item.cancelled) / maxCount) * 100}%`, minHeight: '100px' }}>
            {item.succeeded > 0 && (
              <div
                className="bg-green-600 transition-all duration-300"
                style={{ height: `${(item.succeeded / (item.succeeded + item.pending + item.failed + item.cancelled || 1)) * 100}%` }}
                title={`Succeeded: ${item.succeeded}`}
              />
            )}
            {item.pending > 0 && (
              <div
                className="bg-yellow-500 transition-all duration-300"
                style={{ height: `${(item.pending / (item.succeeded + item.pending + item.failed + item.cancelled || 1)) * 100}%` }}
                title={`Pending: ${item.pending}`}
              />
            )}
            {item.failed > 0 && (
              <div
                className="bg-red-600 transition-all duration-300"
                style={{ height: `${(item.failed / (item.succeeded + item.pending + item.failed + item.cancelled || 1)) * 100}%` }}
                title={`Failed: ${item.failed}`}
              />
            )}
            {item.cancelled > 0 && (
              <div
                className="bg-gray-500 transition-all duration-300"
                style={{ height: `${(item.cancelled / (item.succeeded + item.pending + item.failed + item.cancelled || 1)) * 100}%` }}
                title={`Cancelled: ${item.cancelled}`}
              />
            )}
          </div>
          <span className="text-xs text-surface-500">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function CheckoutPassesChart({ data }: { data: Array<{ date: string; label: string; used: number; expired: number; revoked: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center text-surface-500">
        <p>No checkout pass data available</p>
      </div>
    );
  }

  const maxCount = Math.max(...data.map(d => d.used + d.expired + d.revoked), 1);

  return (
    <div className="h-64 flex items-end justify-around gap-1">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1 gap-0.5">
          <div className="w-full flex-1 flex flex-col-reverse" style={{ height: `${((item.used + item.expired + item.revoked) / maxCount) * 100}%`, minHeight: '100px' }}>
            {item.used > 0 && (
              <div
                className="bg-green-600 transition-all duration-300"
                style={{ height: `${(item.used / (item.used + item.expired + item.revoked || 1)) * 100}%` }}
                title={`Used: ${item.used}`}
              />
            )}
            {item.expired > 0 && (
              <div
                className="bg-yellow-500 transition-all duration-300"
                style={{ height: `${(item.expired / (item.used + item.expired + item.revoked || 1)) * 100}%` }}
                title={`Expired: ${item.expired}`}
              />
            )}
            {item.revoked > 0 && (
              <div
                className="bg-red-600 transition-all duration-300"
                style={{ height: `${(item.revoked / (item.used + item.expired + item.revoked || 1)) * 100}%` }}
                title={`Revoked: ${item.revoked}`}
              />
            )}
          </div>
          <span className="text-xs text-surface-500">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function PaymentStatusSummary({ data }: { data: Array<{ succeeded: number; pending: number; failed: number; cancelled: number }> }) {
  const totals = data.reduce((acc, day) => {
    acc.succeeded += day.succeeded || 0;
    acc.pending += day.pending || 0;
    acc.failed += day.failed || 0;
    acc.cancelled += day.cancelled || 0;
    return acc;
  }, { succeeded: 0, pending: 0, failed: 0, cancelled: 0 });

  const total = totals.succeeded + totals.pending + totals.failed + totals.cancelled;

  const statuses = [
    { key: 'succeeded', label: 'Succeeded', color: 'success', count: totals.succeeded },
    { key: 'pending', label: 'Pending', color: 'warning', count: totals.pending },
    { key: 'failed', label: 'Failed', color: 'danger', count: totals.failed },
    { key: 'cancelled', label: 'Cancelled', color: 'default', count: totals.cancelled },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {statuses.map((status) => (
        <div key={status.key} className="flex items-center gap-4 p-4 bg-surface-50 rounded-xl">
          <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
            <div className="w-6 h-6 rounded-full" style={{ backgroundColor: getStatusColor(status.color) }} />
          </div>
          <div>
            <p className="text-sm text-surface-500">{status.label}</p>
            <p className="text-2xl font-bold text-surface-900">{status.count}</p>
            {total > 0 && (
              <p className="text-xs text-surface-400">{((status.count / total) * 100).toFixed(1)}%</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function getStatusColor(variant: string): string {
  switch (variant) {
    case 'success': return '#22c55e';
    case 'warning': return '#f59e0b';
    case 'danger': return '#ef4444';
    default: return '#9ca3af';
  }
}

function handleExport(showToast: ReturnType<typeof useToast>['showToast']) {
  showToast({ type: 'success', title: 'Export', message: 'CSV export functionality to be implemented' });
}