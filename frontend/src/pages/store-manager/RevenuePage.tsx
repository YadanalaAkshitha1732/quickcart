import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input, Table, TableHeader, TableBody, TableRow, TableCell, TableHead, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  DollarSign, FileText, RefreshCw, Download, Filter, Calendar,
  ChevronLeft, ChevronRight, PieChart, BarChart3, Users, CreditCard,
  AlertTriangle, Clock
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreRevenueReport } from '../../hooks/useApi';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function RevenuePage() {
  const { showToast } = useToast();
  const { storeId } = useAuth();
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
    const yearStart = new Date(now.getFullYear(), 0, 1);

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
      case 'year':
        date_from = yearStart.toISOString();
        date_to = now.toISOString();
        break;
    }

    return { date_from, date_to };
  };

  const dateParams = useMemo(() => getDateParams(), [dateRange]);
  const { data, isLoading, error } = useStoreRevenueReport(storeId || '', dateParams);

  const overview = data?.overview;
  const dailyRevenue = data?.daily_revenue || [];
  const revenueByCategory = data?.revenue_by_category || [];
  const revenueByPaymentMethod = data?.revenue_by_payment_method || [];

  const grossRevenue = overview?.gross_revenue || 0;
  const netRevenue = overview?.net_revenue || 0;
  const refunds = overview?.refunds || 0;
  const taxCollected = overview?.tax_collected || 0;
  const avgDailyRevenue = overview?.avg_daily_revenue || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Revenue
          </h1>
          <p className="text-surface-500">Track store revenue, refunds, and financial performance</p>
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
          </Select>
          <Button variant="outline" onClick={() => {}}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button>
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Report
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
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <RevenueMetricCard
              title="Gross Revenue"
              value={formatCurrency(grossRevenue)}
              icon={DollarSign}
              color="green"
              description="Total sales before refunds and taxes"
            />
            <RevenueMetricCard
              title="Net Revenue"
              value={formatCurrency(netRevenue)}
              icon={FileText}
              color="blue"
              description="After refunds and taxes"
            />
            <RevenueMetricCard
              title="Refunds"
              value={formatCurrency(refunds)}
              icon={AlertTriangle}
              color="red"
              description="Total refunded amount"
            />
            <RevenueMetricCard
              title="Tax Collected"
              value={formatCurrency(taxCollected)}
              icon={CreditCard}
              color="purple"
              description="GST/VAT collected"
            />
            <RevenueMetricCard
              title="Avg Daily Revenue"
              value={formatCurrency(avgDailyRevenue)}
              icon={Clock}
              color="indigo"
              description="Per day in selected period"
            />
            <RevenueMetricCard
              title="Revenue per Order"
              value={formatCurrency(overview?.revenue_per_order || 0)}
              icon={Users}
              color="orange"
              description="Average order value"
            />
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onChange={setActiveTab}>
            <TabList className="w-full">
              <Tab value="overview" className="flex-1">Overview</Tab>
              <Tab value="breakdown" className="flex-1">Detailed Breakdown</Tab>
              <Tab value="targets" className="flex-1">Targets</Tab>
              <Tab value="forecast" className="flex-1">Forecast</Tab>
            </TabList>

            <TabPanel value="overview" className="space-y-6">
              {/* Revenue Trend Chart */}
              <Card padding="md">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Revenue Trend</span>
                    <Badge variant="primary" className="text-xs">{dateRange}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <RevenueTrendChart data={dailyRevenue} />
                </CardContent>
              </Card>

              {/* Gross vs Net */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Gross vs Net Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <RevenueComparisonChart gross={grossRevenue} net={netRevenue} refunds={refunds} />
                  </CardContent>
                </Card>

                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Revenue by Category</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryRevenueChart data={revenueByCategory} />
                  </CardContent>
                </Card>
              </div>

              {/* Revenue by Payment Method */}
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Revenue by Payment Method</CardTitle>
                </CardHeader>
                <CardContent>
                  <PaymentMethodRevenueChart data={revenueByPaymentMethod} />
                </CardContent>
              </Card>
            </TabPanel>

            <TabPanel value="breakdown" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Daily Revenue Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DailyRevenueTable data={dailyRevenue} />
                  </CardContent>
                </Card>

                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Category Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryRevenueTable data={revenueByCategory} />
                  </CardContent>
                </Card>

                <Card padding="md">
                  <CardHeader>
                    <CardTitle>Payment Method Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <PaymentMethodRevenueTable data={revenueByPaymentMethod} />
                  </CardContent>
                </Card>
              </div>
            </TabPanel>

            <TabPanel value="targets" className="space-y-6">
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Revenue Targets</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col lg:flex-row gap-6">
                    <div className="flex-1">
                      <p className="text-sm text-surface-500">Daily Revenue Target</p>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="w-24 h-4 bg-surface-200 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-primary-500" style={{ width: '70%' }} />
                        </div>
                        <span className="text-sm font-medium text-surface-900">70% of target</span>
                      </div>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-surface-500">Monthly Revenue Target</p>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="w-24 h-4 bg-surface-200 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-primary-500" style={{ width: '85%' }} />
                        </div>
                        <span className="text-sm font-medium text-surface-900">85% of target</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-surface-400">Revenue targets require configuration in the admin settings. Targets shown are illustrative placeholders.</p>
                </CardContent>
              </Card>
            </TabPanel>

            <TabPanel value="forecast" className="space-y-6">
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Revenue Forecast</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-surface-500">Revenue forecasting requires historical data analysis and machine learning models. This feature is not yet available.</p>
                </CardContent>
              </Card>
            </TabPanel>
          </Tabs>
        </>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-red-800 mb-1">Error loading revenue data</h3>
          <p className="text-sm text-red-600">{error.message || 'Unknown error'}</p>
        </div>
      )}
    </div>
  );
}

function RevenueMetricCard({ title, value, icon: Icon, color, description }: { title: string; value: string; icon: any; color: string; description: string }) {
  const colorClasses: Record<string, string> = {
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600',
    orange: 'bg-orange-100 text-orange-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-surface-500 truncate">{title}</p>
        <p className="text-2xl font-bold text-surface-900 truncate">{value}</p>
        <p className="text-xs text-surface-400 mt-1">{description}</p>
      </div>
    </Card>
  );
}

function RevenueTrendChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center">
        <p className="text-surface-400">No revenue data available</p>
      </div>
    );
  }

  const values = data.map(d => Number(d.gross));
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const range = maxVal - minVal || 1;

  const areaPathData = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 760 + 20;
    const y = 268 - ((d.gross - minVal) / range) * 240;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ') + ' L 780 268 L 20 268 Z';

  const linePathData = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 760 + 20;
    const y = 268 - ((d.gross - minVal) / range) * 240;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  return (
    <div className="h-72 relative">
      <svg viewBox="0 0 800 288" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPathData} fill="url(#revenueGradient)" />
        <path d={linePathData} stroke="#3b82f6" strokeWidth="2" fill="none" />
        {data.map((d, i) => (
          <circle
            key={i}
            cx={(i / (data.length - 1)) * 760 + 20}
            cy={268 - ((d.gross - minVal) / range) * 240}
            r="3"
            fill="#3b82f6"
          />
        ))}
        {data.filter((_, i) => i % 2 === 0).map((d, i) => (
          <text
            key={i}
            x={(i * 2 / (data.length - 1)) * 760 + 20}
            y={280}
            textAnchor="middle"
            fontSize="10"
            fill="#9ca3af"
          >
            {d.date}
          </text>
        ))}
      </svg>
    </div>
  );
}

function RevenueComparisonChart({ gross, net, refunds }: { gross: number; net: number; refunds: number }) {
  const maxVal = Math.max(gross, net, refunds);

  return (
    <div className="space-y-6">
      {[{
        label: 'Gross Revenue',
        value: gross,
        color: 'bg-primary-500',
      }, {
        label: 'Net Revenue',
        value: net,
        color: 'bg-green-500',
      }, {
        label: 'Refunds',
        value: refunds,
        color: 'bg-red-500',
      }].map((item, index) => (
        <div key={index} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900">{item.label}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(item.value)}</span>
          </div>
          <div className="h-3 bg-surface-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${item.color}`}
              style={{ width: `${(item.value / maxVal) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryRevenueChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No category data available</p>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.map(d => Number(d.revenue)));

  return (
    <div className="space-y-3">
      {data.map((category, index) => (
        <div key={index} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900 truncate pr-2">{category.category}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(Number(category.revenue))}</span>
          </div>
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all bg-green-500"
              style={{ width: `${(Number(category.revenue) / maxRevenue) * 100}%` }}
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

function PaymentMethodRevenueChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-surface-400 text-center py-4">No payment method data available</p>
      </div>
    );
  }

  const total = data.reduce((sum, d) => sum + Number(d.revenue), 0);

  return (
    <div className="space-y-3">
      {data.map((method, index) => (
        <div key={index} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-surface-900">{method.method}</span>
            <span className="text-sm font-mono text-surface-600">{formatCurrency(Number(method.revenue))}</span>
          </div>
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all bg-primary-500"
              style={{ width: `${(Number(method.revenue) / total) * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-surface-500">{method.percentage}% of revenue</span>
            <span className="text-xs font-medium text-surface-600">Net: {formatCurrency(Number(method.net_revenue))}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function DailyRevenueTable({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return <p className="text-surface-400 text-center py-4">No daily revenue data</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Date</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Gross</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Net</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Orders</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Tax</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {[...data].reverse().map((day, index) => (
            <tr key={day.date || index} className="hover:bg-surface-50">
              <td className="px-6 py-4 text-sm text-surface-600">{day.date}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(day.gross))}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(day.net))}</td>
              <td className="px-6 py-4 text-sm text-surface-600">{day.orders}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-600">{formatCurrency(Number(day.tax))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryRevenueTable({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return <p className="text-surface-400 text-center py-4">No category revenue data</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Category</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Revenue</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Orders</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {data.map((category, index) => (
            <tr key={index} className="hover:bg-surface-50">
              <td className="px-6 py-4 font-medium text-surface-900">{category.category}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(category.revenue))}</td>
              <td className="px-6 py-4 text-sm text-surface-600">{category.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentMethodRevenueTable({ data }: { data: any[] }) {
  if (!data || data.length === 0) {
    return <p className="text-surface-400 text-center py-4">No payment method data</p>;
  }

  const total = data.reduce((sum, d) => sum + Number(d.revenue), 0);

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead className="bg-surface-50 border-b border-surface-200">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Method</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Revenue</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">%</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Fee</th>
            <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Net</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {data.map((method, index) => (
            <tr key={index} className="hover:bg-surface-50">
              <td className="px-6 py-4 font-medium text-surface-900">{method.method}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(method.revenue))}</td>
              <td className="px-6 py-4 text-sm text-surface-600">{method.percentage}%</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-600">{formatCurrency(Number(method.fee))}</td>
              <td className="px-6 py-4 text-sm font-mono text-surface-900">{formatCurrency(Number(method.net_revenue))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}