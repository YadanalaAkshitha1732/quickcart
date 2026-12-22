import { useState, useMemo } from 'react';
import { useExitLogs } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption } from '../../components/ui';
import { Search, Filter, Download, ChevronLeft, ChevronRight, AlertCircle, CheckCircle, X, Clock, Shield, User, Cpu, MoreVertical, Calendar, TrendingUp } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime, toISTDateBoundary } from '../../utils/format';

export function HistoryPage() {
  const { storeId } = useAuth();
  const { showToast } = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Convert date inputs to proper IST boundaries in UTC for backend
  const startDateUTC = startDate ? toISTDateBoundary(startDate, false) : undefined;
  const endDateUTC = endDate ? toISTDateBoundary(endDate, true) : undefined;

  const { data: exitLogs, isLoading, refetch } = useExitLogs({
    page,
    page_size: pageSize,
    result: resultFilter !== 'all' ? resultFilter : undefined,
    start_date: startDateUTC,
    end_date: endDateUTC,
  });

  const filteredLogs = useMemo(() => {
    if (!exitLogs?.items) return [];
    let items = [...exitLogs.items];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(log =>
        log.order_number?.toLowerCase().includes(searchLower) ||
        log.correlation_id?.toLowerCase().includes(searchLower) ||
        log.customer_name?.toLowerCase().includes(searchLower) ||
        log.token_provided?.toString().includes(searchLower)
      );
    }

    return items;
  }, [exitLogs, search]);

  const getResultConfig = (result: string) => {
    const upperResult = result?.toUpperCase();
    switch (upperResult) {
      case 'AUTHORIZED':
        return { label: 'Authorized', color: 'success' as const, icon: CheckCircle };
      case 'DENIED_INVALID':
        return { label: 'Invalid', color: 'danger' as const, icon: AlertCircle };
      case 'DENIED_EXPIRED':
        return { label: 'Expired', color: 'warning' as const, icon: Clock };
      case 'DENIED_USED':
        return { label: 'Already Used', color: 'danger' as const, icon: X };
      case 'DENIED_REVOKED':
        return { label: 'Revoked', color: 'danger' as const, icon: Shield };
      case 'DENIED_UNPAID':
        return { label: 'Unpaid', color: 'warning' as const, icon: AlertCircle };
      case 'DENIED_CANCELLED':
        return { label: 'Cancelled', color: 'warning' as const, icon: X };
      case 'DENIED_STORE_MISMATCH':
        return { label: 'Store Mismatch', color: 'danger' as const, icon: AlertCircle };
      case 'ERROR':
        return { label: 'Error', color: 'danger' as const, icon: AlertCircle };
      default:
        return { label: result, color: 'default' as const, icon: AlertCircle };
    }
  };

  const handleExport = () => {
    if (!exitLogs?.items) return;

    const headers = ['Date/Time', 'Order Number', 'Customer', 'Result', 'Reason', 'Staff', 'Device', 'Correlation ID'];
    const rows = filteredLogs.map(log => [
      formatDateTime(log.created_at),
      log.order_number || 'N/A',
      log.customer_name || 'N/A',
      getResultConfig(log.result).label,
      log.reason,
      log.staff_name || 'N/A',
      log.device_id || 'N/A',
      log.correlation_id,
    ]);

    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `exit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);

    showToast({ type: 'success', title: 'Exported', message: `${filteredLogs.length} records exported to CSV` });
  };

  if (isLoading && page === 1) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-600">Loading verification history...</p>
        </div>
      </div>
    );
  }

  const totalPages = exitLogs?.total_pages || 1;
  const totalItems = exitLogs?.total || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Verification History
          </h1>
          <p className="text-surface-500">View all exit verification attempts and their results</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filteredLogs.length === 0}>
            <Download className="w-4 h-4" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Scans"
          value={totalItems}
          icon={TrendingUp}
          color="primary"
        />
        <StatCard
          title="Authorized"
          value={exitLogs?.items?.filter((l: any) => l.result?.toUpperCase() === 'AUTHORIZED').length || 0}
          icon={CheckCircle}
          color="success"
        />
        <StatCard
          title="Denied"
          value={exitLogs?.items?.filter((l: any) => l.result?.toUpperCase() !== 'AUTHORIZED' && l.result?.toUpperCase() !== 'ERROR').length || 0}
          icon={X}
          color="danger"
        />
        <StatCard
          title="Errors"
          value={exitLogs?.items?.filter((l: any) => l.result?.toUpperCase() === 'ERROR').length || 0}
          icon={AlertCircle}
          color="warning"
        />
      </div>

      {/* Filters */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
              <Input
                label="Search"
                placeholder="Search order, customer, correlation ID..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-10"
              />
            </div>
            <div>
              <Select
                label="Result"
                value={resultFilter}
                onChange={(e) => { setResultFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Results</SelectOption>
                <SelectOption value="AUTHORIZED">Authorized</SelectOption>
                <SelectOption value="DENIED_INVALID">Invalid Token</SelectOption>
                <SelectOption value="DENIED_EXPIRED">Expired</SelectOption>
                <SelectOption value="DENIED_USED">Already Used</SelectOption>
                <SelectOption value="DENIED_REVOKED">Revoked</SelectOption>
                <SelectOption value="DENIED_UNPAID">Unpaid Order</SelectOption>
                <SelectOption value="DENIED_CANCELLED">Cancelled Order</SelectOption>
                <SelectOption value="DENIED_STORE_MISMATCH">Store Mismatch</SelectOption>
                <SelectOption value="ERROR">Error</SelectOption>
              </Select>
            </div>
            <div>
              <Input
                label="From Date"
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                icon={<Calendar className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
            </div>
            <div>
              <Input
                label="To Date"
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                icon={<Calendar className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card padding="none" className="overflow-hidden">
        {filteredLogs.length === 0 && !isLoading ? (
          <div className="p-12 text-center">
            <Clock className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No verification logs found</h3>
            <p className="text-surface-500">Try adjusting your filters or wait for verification attempts</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Date/Time</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Order</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Customer</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Result</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Reason</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Staff</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Device</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Correlation ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filteredLogs.map((log) => {
                    const config = getResultConfig(log.result);
                    const ResultIcon = config.icon;
                    return (
                      <tr key={log.id} className="hover:bg-surface-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-surface-900 whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                          <br />
                          <span className="text-xs text-surface-400">{formatRelativeTime(log.created_at)}</span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className="font-mono font-medium text-surface-900">{log.order_number || 'N/A'}</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-surface-600">{log.customer_name || 'N/A'}</td>
                        <td className="px-4 py-3">
                          <Badge variant={config.color} className="flex items-center gap-1">
                            <ResultIcon className="w-3 h-3" aria-hidden="true" />
                            {config.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm text-surface-600 max-w-xs truncate">{log.reason}</td>
                        <td className="px-4 py-3 text-sm text-surface-600">
                          <div className="flex items-center gap-1">
                            <User className="w-3 h-3 text-surface-400" aria-hidden="true" />
                            {log.staff_name || 'N/A'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-surface-600">
                          <div className="flex items-center gap-1">
                            <Cpu className="w-3 h-3 text-surface-400" aria-hidden="true" />
                            {log.device_id || 'Manual'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className="font-mono text-xs text-surface-500 truncate block max-w-xs">{log.correlation_id}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-surface-200 flex items-center justify-between">
                <div className="text-sm text-surface-600">
                  Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} results
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm text-surface-600 px-2">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: 'primary' | 'success' | 'danger' | 'warning' }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    warning: 'bg-yellow-100 text-yellow-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm text-surface-500">{title}</p>
        <p className="text-2xl font-bold text-surface-900">{value.toLocaleString()}</p>
      </div>
    </Card>
  );
}