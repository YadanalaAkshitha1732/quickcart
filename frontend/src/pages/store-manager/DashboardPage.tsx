import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  LayoutDashboard, TrendingUp, TrendingDown, ShoppingCart, DollarSign,
  Users, Package, CreditCard, AlertTriangle, CheckCircle, XCircle,
  Clock, BarChart3, Activity, Download, RefreshCw, Loader2,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreDashboard } from '../../hooks/useApi';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../../utils/format';

export function StoreManagerDashboardPage() {
  const { user, storeId } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [dateRange, setDateRange] = useState<string>('month');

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
  const { data: dashboardData, isLoading, error, refetch } = useStoreDashboard(storeId || '', dateParams);

  const handleRefresh = () => {
    refetch();
    showToast({ type: 'success', title: 'Refreshed', message: 'Dashboard data updated' });
  };

  const kpis = dashboardData?.kpis;
  const hourlySales = dashboardData?.hourly_sales || [];
  const topCategories = dashboardData?.top_categories || [];
  const paymentMethods = dashboardData?.payment_methods || [];
  const recentOrders = dashboardData?.recent_orders || [];

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
                <LayoutDashboard className="w-5 h-5 text-primary-600" aria-hidden="true" />
              </span>
              Store Dashboard
            </h1>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-surface-900 mb-2">Failed to load dashboard</h2>
        <p className="text-surface-500 mb-4">{error.message || 'Unknown error'}</p>
        <Button onClick={handleRefresh} className="btn btn-primary">Retry</Button>
      </div>
    );
  }

  const metricCards = [
    {
      title: 'Total Sales',
      value: formatCurrency(kpis?.total_sales || 0),
      icon: DollarSign,
      color: 'green',
      trend: { value: 0, positive: true },
      description: 'vs previous period',
    },
    {
      title: 'Total Orders',
      value: kpis?.total_orders?.toString() || '0',
      icon: ShoppingCart,
      color: 'blue',
      trend: { value: 0, positive: true },
      description: 'vs previous period',
    },
    {
      title: 'Avg Order Value',
      value: formatCurrency(kpis?.avg_order_value || 0),
      icon: CreditCard,
      color: 'purple',
      trend: { value: 0, positive: true },
      description: 'vs previous period',
    },
    {
      title: 'Customers Served',
      value: kpis?.customers_served?.toString() || '0',
      icon: Users,
      color: 'orange',
      trend: { value: 0, positive: true },
      description: 'vs previous period',
    },
    {
      title: 'Items Sold',
      value: kpis?.items_sold?.toString() || '0',
      icon: Package,
      color: 'indigo',
      trend: { value: 0, positive: true },
      description: 'vs previous period',
    },
    {
      title: 'Avg Checkout Time',
      value: 'N/A',
      icon: Clock,
      color: 'red',
      trend: { value: 0, positive: false },
      description: 'Metric unavailable',
    },
  ];

  const kpiCards = [
    {
      title: 'Payment Success Rate',
      value: `${kpis?.payment_success_rate || 0}%`,
      icon: CheckCircle,
      color: 'success',
      target: '99%',
      status: (kpis?.payment_success_rate || 0) >= 95 ? 'good' as const : 'warning' as const,
    },
    {
      title: 'Avg Checkout Time',
      value: 'N/A',
      icon: Clock,
      color: 'warning',
      target: '< 2 min',
      status: 'warning' as const,
    },
    {
      title: 'Items per Order',
      value: (kpis?.items_per_order || 0).toFixed(1),
      icon: Package,
      color: 'blue',
      target: '> 4',
      status: 'good' as const,
    },
    {
      title: 'Revenue per Customer',
      value: formatCurrency(kpis?.revenue_per_customer || 0),
      icon: Users,
      color: 'green',
      target: '> ₹1,500',
      status: 'good' as const,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <LayoutDashboard className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Store Dashboard
          </h1>
          <p className="text-surface-500">Real-time overview of store performance and operations</p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as any)}
            className="w-40"
          >
            <SelectOption value="today">Today</SelectOption>
            <SelectOption value="week">This Week</SelectOption>
            <SelectOption value="month">This Month</SelectOption>
            <SelectOption value="quarter">This Quarter</SelectOption>
          </Select>
          <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button variant="outline">
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {metricCards.map((metric, index) => (
          <MetricCard key={index} {...metric} />
        ))}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={setActiveTab} className="mt-2">
        <TabList className="w-full">
          <Tab value="overview" className="flex-1">Overview</Tab>
          <Tab value="analytics" className="flex-1">Analytics</Tab>
          <Tab value="realtime" className="flex-1">Real-time</Tab>
        </TabList>

        {/* Overview Tab */}
        <TabPanel value="overview" className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((kpi, index) => (
              <KPICard key={index} {...kpi} />
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Hourly Sales Chart */}
            <Card padding="md">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Hourly Sales</span>
                  <Badge variant="primary" className="text-xs">{dateRange}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <HourlySalesChart data={hourlySales} />
              </CardContent>
            </Card>

            {/* Top Categories */}
            <Card padding="md">
              <CardHeader>
                <CardTitle>Top Categories by Sales</CardTitle>
              </CardHeader>
              <CardContent>
                <TopCategoriesChart data={topCategories} />
              </CardContent>
            </Card>
          </div>

          {/* Second Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Methods */}
            <Card padding="md">
              <CardHeader>
                <CardTitle>Payment Methods</CardTitle>
              </CardHeader>
              <CardContent>
                <PaymentMethodsChart data={paymentMethods} />
              </CardContent>
            </Card>

            {/* Recent Orders */}
            <Card padding="md">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Recent Orders
                  <Button variant="ghost" size="sm">View All</Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RecentOrdersTable orders={recentOrders} />
              </CardContent>
            </Card>
          </div>

          {/* Alerts */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" aria-hidden="true" />
                Alerts & Notifications
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AlertsList alerts={[]} />
            </CardContent>
          </Card>
        </TabPanel>

        {/* Analytics Tab */}
        <TabPanel value="analytics" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Sales Analytics</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-surface-500">Detailed analytics available in the Analytics section.</p>
            </CardContent>
          </Card>
        </TabPanel>

        {/* Real-time Tab */}
        <TabPanel value="realtime" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Live Activity</span>
                <Badge variant="success" className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true"></span>
                  Live
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-surface-500">Real-time order tracking will display live dashboard updates here.</p>
            </CardContent>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, color, trend, description }: { title: string; value: string; icon: any; color: string; trend: { value: number; positive: boolean }; description: string }) {
  const colorClasses: Record<string, string> = {
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600',
    indigo: 'bg-indigo-100 text-indigo-600',
    red: 'bg-red-100 text-red-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-surface-500 truncate">{title}</p>
        <p className="text-2xl font-bold text-surface-900 truncate">{value}</p>
        <div className="flex items-center gap-1 mt-1">
          <span className={clsx('text-xs font-medium', trend.positive ? 'text-green-600' : 'text-red-600')}>
            {trend.positive ? '↑' : '↓'} {trend.value}%
          </span>
          <span className="text-xs text-surface-400">{description}</span>
        </div>
      </div>
    </Card>
  );
}

function KPICard({ title, value, icon: Icon, color, target, status }: { title: string; value: string; icon: any; color: string; target: string; status: 'good' | 'warning' | 'danger' }) {
  const colorClasses: Record<string, string> = {
    success: 'bg-green-100 text-green-600 border-green-200',
    warning: 'bg-yellow-100 text-yellow-600 border-yellow-200',
    danger: 'bg-red-100 text-red-600 border-red-200',
    blue: 'bg-blue-100 text-blue-600 border-blue-200',
    green: 'bg-green-100 text-green-600 border-green-200',
  };

  const statusIcons: Record<string, any> = {
    good: CheckCircle,
    warning: AlertTriangle,
    danger: XCircle,
  };
  const StatusIcon = statusIcons[status];

  return (
    <Card padding="md" className={clsx('border', colorClasses[color])}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="text-sm text-surface-500">{title}</p>
          <p className="text-3xl font-bold text-surface-900 mt-1">{value}</p>
          <p className="text-xs text-surface-500 mt-2">Target: {target}</p>
        </div>
        <div className={clsx('w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0', colorClasses[color].replace('bg-', '').replace('text-', 'bg-').replace('border-', ''))}>
          <StatusIcon className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

function HourlySalesChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center">
        <p className="text-surface-400">No sales data available</p>
      </div>
    );
  }

  const maxSales = Math.max(...data.map(d => Number(d.sales)));

  return (
    <div className="space-y-3 h-64">
      <div className="flex items-end justify-between h-[calc(100%-2rem)]">
        {data.map((item, index) => (
          <div key={index} className="flex-1 flex flex-col items-center justify-end gap-1 px-1">
            <div
              className="w-full bg-primary-500 rounded-t transition-all hover:bg-primary-600 cursor-pointer"
              style={{ height: `${(Number(item.sales) / maxSales) * 100}%`, minHeight: '4px' }}
              title={`${item.hour}: ${formatCurrency(Number(item.sales))} (${item.orders} orders)`}
            />
            <span className="text-xs text-surface-500 text-center w-16">{item.hour}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TopCategoriesChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No category data available</p>
      </div>
    );
  }

  const maxSales = Math.max(...data.map(d => Number(d.sales)));

  return (
    <div className="space-y-3">
      {data.map((category, index) => (
        <div key={index} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900 truncate pr-2">{category.name}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(Number(category.sales))}</span>
          </div>
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all bg-green-500"
              style={{ width: `${(Number(category.sales) / maxSales) * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-surface-500">{category.orders} orders</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function PaymentMethodsChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No payment data available</p>
      </div>
    );
  }

  const total = data.reduce((sum, d) => sum + Number(d.amount), 0);

  return (
    <div className="space-y-3">
      {data.map((method, index) => (
        <div key={index} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900">{method.method}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(Number(method.amount))}</span>
          </div>
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-500 rounded-full transition-all"
              style={{ width: `${(Number(method.amount) / total) * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-surface-500">{method.count} transactions</span>
            <span className="text-xs font-medium text-surface-600">{(Number(method.amount) / total * 100).toFixed(1)}%</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function RecentOrdersTable({ orders }: { orders: any[] }) {
  if (!orders || orders.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No recent orders</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <div key={order.id} className="flex items-center justify-between p-3 bg-surface-50 rounded-lg hover:bg-surface-100 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4 text-primary-600" aria-hidden="true" />
            </div>
            <div>
              <p className="font-medium text-surface-900">{order.customer_name}</p>
              <p className="text-xs text-surface-500">{order.items} items • {order.payment_method || 'N/A'}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-mono font-medium text-surface-900">{formatCurrency(Number(order.total))}</span>
            <Badge variant="success" className="text-xs">{order.order_status}</Badge>
            <span className="text-surface-500">{formatRelativeTime(order.created_at)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function AlertsList({ alerts }: { alerts: any[] }) {
  if (alerts.length === 0) {
    return <p className="text-surface-500 text-center py-4">No alerts at this time</p>;
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert, index) => (
        <div key={index} className={clsx('flex items-start gap-3 p-3 rounded-lg', {
          'bg-yellow-50 border border-yellow-200': alert.type === 'warning',
          'bg-blue-50 border border-blue-200': alert.type === 'info',
          'bg-green-50 border border-green-200': alert.type === 'success',
        })}>
          <div className={clsx('w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5', {
            'bg-yellow-100 text-yellow-600': alert.type === 'warning',
            'bg-blue-100 text-blue-600': alert.type === 'info',
            'bg-green-100 text-green-600': alert.type === 'success',
          })}>
            {alert.type === 'warning' && <AlertTriangle className="w-3 h-3" aria-hidden="true" />}
            {alert.type === 'info' && <Activity className="w-3 h-3" aria-hidden="true" />}
            {alert.type === 'success' && <CheckCircle className="w-3 h-3" aria-hidden="true" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-surface-900">{alert.message}</p>
            <p className="text-xs text-surface-500 mt-0.5">{formatRelativeTime(alert.time)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}