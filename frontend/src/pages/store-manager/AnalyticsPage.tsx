import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  BarChart3, TrendingUp, TrendingDown, DollarSign, ShoppingCart,
  Users, Package, CreditCard, Download, Filter, Calendar,
  ChevronLeft, ChevronRight, Eye, FileText, PieChart
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreDashboard, useStoreOrdersReport, useStoreRevenueReport } from '../../hooks/useApi';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function AnalyticsPage() {
  const { showToast } = useToast();
  const { storeId } = useAuth();
  const [dateRange, setDateRange] = useState<string>('month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [metric, setMetric] = useState<string>('sales');
  const [activeTab, setActiveTab] = useState<string>('overview');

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
  const { data: dashboardData, isLoading: dashboardLoading } = useStoreDashboard(storeId || '', dateParams);
  const ordersParams = useMemo(() => ({
    page: 1,
    page_size: 100,
    date_from: dateParams.date_from,
    date_to: dateParams.date_to,
  }), [dateParams.date_from, dateParams.date_to]);
  const { data: ordersData, isLoading: ordersLoading } = useStoreOrdersReport(storeId || '', ordersParams);
  const { data: revenueData, isLoading: revenueLoading } = useStoreRevenueReport(storeId || '', dateParams);

  const isLoading = dashboardLoading || ordersLoading || revenueLoading;

  const kpis = dashboardData?.kpis;
  const topCategories = dashboardData?.top_categories || [];
  const paymentMethods = dashboardData?.payment_methods || [];
  const dailyRevenue = revenueData?.daily_revenue || [];
  const revenueOverview = revenueData?.overview;
  const revenueByCategory = revenueData?.revenue_by_category || [];
  const revenueByPaymentMethod = revenueData?.revenue_by_payment_method || [];

  const totalSales = kpis?.total_sales || 0;
  const totalOrders = kpis?.total_orders || 0;
  const customersServed = kpis?.customers_served || 0;
  const itemsSold = kpis?.items_sold || 0;
  const avgOrderValue = kpis?.avg_order_value || 0;

  const dailySalesChart = dailyRevenue.map((d: any) => ({
    date: d.date,
    sales: Number(d.gross),
    orders: d.orders,
    customers: 0, // Not available from revenue endpoint
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Analytics
          </h1>
          <p className="text-surface-500">Deep insights into store performance, customer behavior, and sales trends</p>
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
            <SelectOption value="year">This Year</SelectOption>
            <SelectOption value="custom">Custom Range</SelectOption>
          </Select>
          {dateRange === 'custom' && (
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                placeholder="Start"
                className="w-36"
              />
              <span className="text-surface-400">to</span>
              <Input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                placeholder="End"
                className="w-36"
              />
            </div>
          )}
          <Select
            value="previous_period"
            onChange={() => {}}
            className="w-48"
            disabled
          >
            <SelectOption value="none">No Comparison</SelectOption>
            <SelectOption value="previous_period">Previous Period</SelectOption>
            <SelectOption value="same_period_last_year">Same Period Last Year</SelectOption>
          </Select>
          <Button variant="outline" disabled>
            <Download className="w-4 h-4" aria-hidden="true" />
            Export
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="h-24" />
            ))}
          </div>
        </div>
      )}

      {!isLoading && (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <MetricCard
              title="Total Sales"
              value={formatCurrency(totalSales)}
              icon={DollarSign}
              color="green"
              trend={{ value: 0, positive: true }}
            />
            <MetricCard
              title="Total Orders"
              value={totalOrders.toLocaleString()}
              icon={ShoppingCart}
              color="blue"
              trend={{ value: 0, positive: true }}
            />
            <MetricCard
              title="Customers"
              value={customersServed.toLocaleString()}
              icon={Users}
              color="purple"
              trend={{ value: 0, positive: true }}
            />
            <MetricCard
              title="Items Sold"
              value={itemsSold.toLocaleString()}
              icon={Package}
              color="orange"
              trend={{ value: 0, positive: true }}
            />
            <MetricCard
              title="Avg Order Value"
              value={formatCurrency(avgOrderValue)}
              icon={CreditCard}
              color="indigo"
              trend={{ value: 0, positive: true }}
            />
            <MetricCard
              title="Conversion Rate"
              value="N/A"
              icon={TrendingUp}
              color="red"
              trend={{ value: 0, positive: true }}
            />
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onChange={setActiveTab}>
            <TabList className="w-full">
              <Tab value="overview" className="flex-1">Overview</Tab>
              <Tab value="sales" className="flex-1">Sales</Tab>
              <Tab value="customers" className="flex-1">Customers</Tab>
              <Tab value="products" className="flex-1">Products</Tab>
              <Tab value="payments" className="flex-1">Payments</Tab>
            </TabList>

            <TabPanel value="overview" className="space-y-6">
              {/* Sales Trend Chart */}
              <Card padding="md">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Sales Trend</span>
                    <Select value={metric} onChange={(e) => setMetric(e.target.value as any)} className="w-40" disabled>
                      <SelectOption value="sales">Sales</SelectOption>
                      <SelectOption value="orders">Orders</SelectOption>
                      <SelectOption value="customers">Customers</SelectOption>
                    </Select>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SalesTrendChart data={dailySalesChart} metric={metric} />
                </CardContent>
              </Card>

              {/* Category Performance & Hourly Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Top Categories</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryPerformanceChart data={revenueByCategory} />
                  </CardContent>
                </Card>

                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Hourly Traffic Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-surface-500 text-center py-8">Hourly distribution data not available from current API.</p>
                  </CardContent>
                </Card>
              </div>
            </TabPanel>

            <TabPanel value="sales" className="space-y-6">
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Daily Sales Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <DailySalesTable data={dailySalesChart} />
                </CardContent>
              </Card>
            </TabPanel>

            <TabPanel value="customers" className="space-y-6">
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Customer Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="p-4 bg-surface-50 rounded-lg">
                      <p className="text-sm text-surface-500">Total Customers Served</p>
                      <p className="text-2xl font-bold text-surface-900">{customersServed}</p>
                    </div>
                    <div className="p-4 bg-surface-50 rounded-lg">
                      <p className="text-sm text-surface-500">Revenue per Customer</p>
                      <p className="text-2xl font-bold text-surface-900">{formatCurrency(revenueOverview?.revenue_per_customer || 0)}</p>
                    </div>
                  </div>
                  <p className="text-surface-500 mt-4">Detailed customer segmentation requires additional analytics data.</p>
                </CardContent>
              </Card>
            </TabPanel>

            <TabPanel value="products" className="space-y-6">
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Category Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <CategoryPerformanceTable data={revenueByCategory} />
                </CardContent>
              </Card>
            </TabPanel>

            <TabPanel value="payments" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Payment Methods</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <PaymentMethodsChart data={paymentMethods} />
                  </CardContent>
                </Card>

                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Payment Method Details</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <PaymentMethodsTable data={revenueByPaymentMethod} />
                  </CardContent>
                </Card>
              </div>
            </TabPanel>
          </Tabs>
        </>
      )}
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, color, trend }: { title: string; value: string; icon: any; color: string; trend: { value: number; positive: boolean } }) {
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
            {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}%
          </span>
          <span className="text-xs text-surface-400">vs previous period</span>
        </div>
      </div>
    </Card>
  );
}

function SalesTrendChart({ data, metric }: { data: any[]; metric: string }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center">
        <p className="text-surface-400">No sales data available</p>
      </div>
    );
  }

  const values = data.map(d => d[metric]);
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const range = maxVal - minVal || 1;

  const areaPathData = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 760 + 20;
    const y = 268 - ((d[metric] - minVal) / range) * 240;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ') + ' L 780 268 L 20 268 Z';

  const linePathData = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 760 + 20;
    const y = 268 - ((d[metric] - minVal) / range) * 240;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  return (
    <div className="h-72 relative">
      <svg viewBox="0 0 800 288" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPathData} fill="url(#gradient)" />
        <path d={linePathData} stroke="#3b82f6" strokeWidth="2" fill="none" />
        {data.map((d, i) => (
          <circle
            key={i}
            cx={(i / (data.length - 1)) * 760 + 20}
            cy={268 - ((d[metric] - minVal) / range) * 240}
            r="3"
            fill="#3b82f6"
          />
        ))}
        {data.filter((_, i) => i % 3 === 0).map((d, i) => (
          <text
            key={i}
            x={(i * 3 / (data.length - 1)) * 760 + 20}
            y={280}
            textAnchor="middle"
            fontSize="10"
            fill="#9ca3af"
          >
            {new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </text>
        ))}
      </svg>
    </div>
  );
}

function CategoryPerformanceChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No category data available</p>
      </div>
    );
  }

  const sorted = [...data].sort((a, b) => Number(b.revenue) - Number(a.revenue));
  const maxSales = Math.max(...sorted.map(d => Number(d.revenue)));

  return (
    <div className="space-y-3">
      {sorted.map((category, index) => (
        <div key={index} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900 truncate pr-2 w-40">{category.category}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(Number(category.revenue))}</span>
          </div>
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all bg-green-500"
              style={{ width: `${(Number(category.revenue) / maxSales) * 100}%` }}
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

function HourlyDistributionChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center">
        <p className="text-surface-400">No hourly data available</p>
      </div>
    );
  }

  const maxPct = Math.max(...data.map(d => d.percentage));

  return (
    <div className="h-72 flex items-end justify-between px-2">
      {data.map((item, index) => (
        <div key={index} className="flex-1 flex flex-col items-center justify-end gap-1 px-1">
          <div
            className="w-full bg-primary-500 rounded-t transition-all hover:bg-primary-600 cursor-pointer"
            style={{ height: `${(item.percentage / maxPct) * 100}%`, minHeight: '4px' }}
            title={`${item.hour}: ${item.percentage}%`}
          />
          <span className="text-xs text-surface-500 text-center w-16">{item.hour}</span>
        </div>
      ))}
    </div>
  );
}

function DailySalesTable({ data }: { data: any[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Date</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Sales</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Orders</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Avg Order Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {[...data].reverse().map((day, index) => (
            <tr key={day.date || index} className="hover:bg-surface-50">
              <td className="px-6 py-4 text-sm text-surface-600">{formatDateTime(day.date).split(' ')[0]}</td>
              <td className="px-6 py-4 text-sm font-mono font-medium text-surface-900">{formatCurrency(day.sales)}</td>
              <td className="px-6 py-4 text-sm text-surface-600">{day.orders}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-600">{formatCurrency(day.orders > 0 ? day.sales / day.orders : 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomerSegmentsChart({ data }: { data: any[] }) {
  return (
    <div className="h-64 flex items-center justify-center">
      <p className="text-surface-400">Customer segmentation data not available from current API.</p>
    </div>
  );
}

function CustomerSegmentsTable({ data }: { data: any[] }) {
  return (
    <div className="space-y-3">
      <p className="text-surface-400 text-center py-4">Customer segment data not available from current API.</p>
    </div>
  );
}

function CategoryPerformanceTable({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="overflow-x-auto">
        <p className="text-surface-400 text-center py-4">No category data available</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Category</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Revenue</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Orders</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Revenue/Order</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {data.map((category, index) => (
            <tr key={index} className="hover:bg-surface-50">
              <td className="px-6 py-4 font-medium text-surface-900">{category.category}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(category.revenue))}</td>
              <td className="px-6 py-4 text-sm text-surface-600">{category.orders}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-600">{formatCurrency(category.orders > 0 ? Number(category.revenue) / category.orders : 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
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

function PaymentMethodsTable({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="overflow-x-auto">
        <p className="text-surface-400 text-center py-4">No payment data available</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Method</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Revenue</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Percentage</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Net Revenue</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {data.map((method, index) => (
            <tr key={index} className="hover:bg-surface-50">
              <td className="px-6 py-4 font-medium text-surface-900">{method.method}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(method.revenue))}</td>
              <td className="px-6 py-4 text-sm font-medium text-surface-600">{method.percentage}%</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-600">{formatCurrency(Number(method.net_revenue))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}