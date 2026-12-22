import { useState, useEffect } from 'react';
import { useHealthCheck, useAdminUsers, useAuditLogs, useAdminDashboardMetrics, useAdminRevenueChart, useAdminOrdersChart } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button } from '../../components/ui';
import {
  Users, Store, ShoppingCart, CreditCard, Shield, AlertTriangle,
  TrendingUp, TrendingDown, Activity, Database, Server, Wifi,
  CheckCircle, XCircle, AlertCircle, Loader2, RefreshCw,
  DollarSign
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime, formatCurrency } from '../../utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);
  const { showToast } = useToast();

  const { data: health, isLoading: healthLoading, refetch: refetchHealth } = useHealthCheck();
  const { data: usersData } = useAdminUsers({ page: 1, page_size: 5 });
  const { data: auditData } = useAuditLogs({ page: 1, page_size: 10 });
  const { data: metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useAdminDashboardMetrics();
  const { data: revenueChart } = useAdminRevenueChart(7);
  const { data: ordersChart } = useAdminOrdersChart(7);

  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
    refetchHealth();
    refetchMetrics();
    showToast({ type: 'success', title: 'Refreshed', message: 'Dashboard data updated' });
  };

  const healthStatus = health?.status || 'unknown';
  const getHealthConfig = () => {
    switch (healthStatus) {
      case 'healthy':
        return { label: 'Healthy', color: 'success' as const, icon: CheckCircle, bg: 'bg-green-100', text: 'text-green-600' };
      case 'degraded':
        return { label: 'Degraded', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600' };
      case 'down':
        return { label: 'Down', color: 'danger' as const, icon: XCircle, bg: 'bg-red-100', text: 'text-red-600' };
      default:
        return { label: 'Unknown', color: 'default' as const, icon: AlertCircle, bg: 'bg-surface-100', text: 'text-surface-600' };
    }
  };

  const healthConfig = getHealthConfig();
  const HealthIcon = healthConfig.icon;

  // Loading state
  if (metricsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" key={refreshKey}>
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-600">Loading dashboard...</p>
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
              <Activity className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Admin Dashboard
          </h1>
          <p className="text-surface-500">System overview and key metrics</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRefresh} disabled={healthLoading || metricsLoading}>
            {healthLoading || metricsLoading ? (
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

      {/* System Health Banner */}
      <Card padding="md" className={clsx('border-l-4', healthConfig.bg === 'bg-green-100' ? 'border-green-500' : healthConfig.bg === 'bg-yellow-100' ? 'border-yellow-500' : 'border-red-500')}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={clsx('w-10 h-10 rounded-full flex items-center justify-center', healthConfig.bg)}>
              <HealthIcon className={clsx('w-5 h-5', healthConfig.text)} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">System Status: {healthConfig.label}</h3>
              <p className="text-sm text-surface-500">Last checked: {health?.timestamp ? formatRelativeTime(health.timestamp) : 'Just now'}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-surface-600">
            <div className="flex items-center gap-1">
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>DB: {health?.database_latency_ms ?? 'N/A'}ms</span>
            </div>
            <div className="flex items-center gap-1">
              <Server className="w-4 h-4" aria-hidden="true" />
              <span>API: {health?.api_latency_ms ?? 'N/A'}ms</span>
            </div>
            <div className="flex items-center gap-1">
              <Wifi className="w-4 h-4" aria-hidden="true" />
              <span>Uptime: {health?.uptime_seconds ? Math.floor(health.uptime_seconds / 3600) + 'h' : 'N/A'}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        <MetricCard
          title="Total Users"
          value={metrics?.total_users?.toLocaleString() || '0'}
          subtitle={`${metrics?.active_users || 0} active`}
          icon={Users}
          color="primary"
        />
        <MetricCard
          title="Stores"
          value={metrics?.total_stores || 0}
          subtitle={`${metrics?.active_stores || 0} active`}
          icon={Store}
          color="blue"
        />
        <MetricCard
          title="Orders Today"
          value={metrics?.orders_today?.toLocaleString() || '0'}
          subtitle={`${metrics?.total_orders || 0} total`}
          icon={ShoppingCart}
          color="green"
        />
        <MetricCard
          title="Revenue Today"
          value={formatCurrency(metrics?.revenue_today || 0)}
          subtitle={`Total: ${formatCurrency(metrics?.total_revenue || 0)}`}
          icon={CreditCard}
          color="purple"
        />
        <MetricCard
          title="Pending Payments"
          value={metrics?.pending_payments || 0}
          subtitle={`${metrics?.failed_payments || 0} failed`}
          icon={CreditCard}
          color="warning"
        />
        <MetricCard
          title="Active Passes"
          value={metrics?.active_passes || 0}
          subtitle={`${metrics?.used_passes_today || 0} used today`}
          icon={Shield}
          color="indigo"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-green-600" aria-hidden="true" />
                Revenue (Last 7 Days)
              </span>
              <Badge variant="gray">INR</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={revenueChart?.data || []} />
          </CardContent>
        </Card>

        {/* Orders Chart */}
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Orders (Last 7 Days)
              </span>
              <Badge variant="gray">Count</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <OrdersChart data={ordersChart?.data || []} />
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Admin Activity */}
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 py-4 border-b border-surface-200">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Recent Admin Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-surface-200">
              {auditData?.items?.slice(0, 5).map((log: any, index: number) => (
                <div key={index} className="px-6 py-4 hover:bg-surface-50">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                      <Activity className="w-4 h-4 text-primary-600" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-surface-900">{log.action || 'System Event'}</p>
                      <p className="text-sm text-surface-500 truncate">{log.metadata?.description || log.entity_type || 'N/A'}</p>
                    </div>
                    <span className="text-xs text-surface-400 whitespace-nowrap">{log.created_at ? formatRelativeTime(log.created_at) : 'N/A'}</span>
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

        {/* Quick Actions */}
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <QuickActionButton
                icon={Users}
                label="Manage Users"
                description="View & edit user roles"
                onClick={() => {}}
                color="primary"
              />
              <QuickActionButton
                icon={Store}
                label="Manage Stores"
                description="Configure store settings"
                onClick={() => {}}
                color="blue"
              />
              <QuickActionButton
                icon={Shield}
                label="Audit Logs"
                description="Review security events"
                onClick={() => {}}
                color="green"
              />
              <QuickActionButton
                icon={AlertTriangle}
                label="System Health"
                description="Check service status"
                onClick={() => {}}
                color="warning"
              />
              <QuickActionButton
                icon={ShoppingCart}
                label="View Orders"
                description="All orders across stores"
                onClick={() => {}}
                color="purple"
              />
              <QuickActionButton
                icon={CreditCard}
                label="Payments"
                description="Monitor payment status"
                onClick={() => {}}
                color="indigo"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Users */}
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-surface-200 flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Recent Users
          </CardTitle>
          <Button variant="outline" size="sm">View All</Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full" role="table">
              <thead className="bg-surface-50 border-b border-surface-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Roles</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Store</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {usersData?.items?.slice(0, 5).map((u: any, index: number) => (
                  <tr key={index} className="hover:bg-surface-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                          <span className="text-primary-600 font-medium">
                            {(u.first_name?.[0] || '') + (u.last_name?.[0] || '')}
                          </span>
                        </div>
                        <span className="font-medium text-surface-900">{u.first_name} {u.last_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-surface-600">{u.email}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {u.roles?.map((role: any) => (
                          <Badge key={role.id} variant="gray" className="text-xs">{role.name}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-surface-600">{u.store_id ? `Store #${u.store_id}` : 'Global'}</td>
                    <td className="px-6 py-4">
                      <Badge variant={u.is_active ? 'success' : 'danger'}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-sm text-surface-500">{u.created_at ? formatDateTime(u.created_at).split(' ')[0] : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RevenueChart({ data }: { data: Array<{ date: string; revenue: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="text-center text-surface-500">
          <TrendingUp className="w-12 h-12 mx-auto mb-2 text-surface-300" aria-hidden="true" />
          <p>No revenue data available</p>
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.map(d => d.revenue), 1);
  return (
    <div className="h-64 flex items-end justify-around gap-2">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1">
          <div
            className="w-full bg-primary-600 rounded-t transition-all duration-300 hover:bg-primary-700"
            style={{ height: `${(item.revenue / maxRevenue) * 100}%`, minHeight: '20px' }}
            title={`${item.date}: ${formatCurrency(item.revenue)}`}
          />
          <span className="text-xs text-surface-500 mt-2">{item.date}</span>
        </div>
      ))}
    </div>
  );
}

function OrdersChart({ data }: { data: Array<{ date: string; orders: number }> }) {
  if (!data.length) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="text-center text-surface-500">
          <ShoppingCart className="w-12 h-12 mx-auto mb-2 text-surface-300" aria-hidden="true" />
          <p>No orders data available</p>
        </div>
      </div>
    );
  }

  const maxOrders = Math.max(...data.map(d => d.orders), 1);
  return (
    <div className="h-64 flex items-end justify-around gap-2">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1">
          <div
            className="w-full bg-green-600 rounded-t transition-all duration-300 hover:bg-green-700"
            style={{ height: `${(item.orders / maxOrders) * 100}%`, minHeight: '20px' }}
            title={`${item.date}: ${item.orders} orders`}
          />
          <span className="text-xs text-surface-500 mt-2">{item.date}</span>
        </div>
      ))}
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  trend
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: any;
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

  return (
    <Card padding="md" className="flex flex-col">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-surface-500">{title}</p>
          <p className="text-2xl font-bold text-surface-900 mt-1">{value}</p>
          <p className="text-xs text-surface-400 mt-1">{subtitle}</p>
        </div>
        <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
      </div>
      {trend && (
        <div className="mt-3 flex items-center gap-1">
          <span className={clsx('text-sm font-medium', trend.positive ? 'text-green-600' : 'text-red-600')}>
            {trend.positive ? '↑' : '↓'} {trend.value}%
          </span>
          <span className="text-xs text-surface-400">vs last week</span>
        </div>
      )}
    </Card>
  );
}

function QuickActionButton({
  icon: Icon,
  label,
  description,
  onClick,
  color
}: {
  icon: any;
  label: string;
  description: string;
  onClick: () => void;
  color: 'primary' | 'blue' | 'green' | 'purple' | 'warning' | 'indigo';
}) {
  const colorClasses = {
    primary: 'bg-primary-50 border-primary-200 hover:bg-primary-100',
    blue: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
    green: 'bg-green-50 border-green-200 hover:bg-green-100',
    purple: 'bg-purple-50 border-purple-200 hover:bg-purple-100',
    warning: 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100',
    indigo: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  };

  const iconColorClasses = {
    primary: 'text-primary-600',
    blue: 'text-blue-600',
    green: 'text-green-600',
    purple: 'text-purple-600',
    warning: 'text-yellow-600',
    indigo: 'text-indigo-600',
  };

  return (
    <button
      onClick={onClick}
      className={clsx(
        'p-4 rounded-xl border-2 text-left transition-all duration-200',
        colorClasses[color],
        'hover:shadow-md'
      )}
    >
      <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center mb-3', iconColorClasses[color])}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h4 className="font-semibold text-surface-900 mb-1">{label}</h4>
      <p className="text-xs text-surface-500">{description}</p>
    </button>
  );
}