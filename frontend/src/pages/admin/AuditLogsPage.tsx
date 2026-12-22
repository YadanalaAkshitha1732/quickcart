import { useState, useMemo } from 'react';
import { useAuditLogs } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Modal } from '../../components/ui';
import {
  Search, Filter, Download, ChevronLeft, ChevronRight,
  Eye, AlertCircle, CheckCircle, User, Shield, Database,
  Server, Key, Mail, Phone, Globe, Clock, Loader2, FileText
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime, toISTDateBoundary } from '../../utils/format';

export function AuditLogsPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [viewingLog, setViewingLog] = useState<any>(null);

  // Convert date inputs to proper IST boundaries in UTC for backend
  const startDateUTC = startDate ? toISTDateBoundary(startDate, false) : undefined;
  const endDateUTC = endDate ? toISTDateBoundary(endDate, true) : undefined;

  const { data: auditData, isLoading, refetch } = useAuditLogs({
    page,
    page_size: pageSize,
    action: actionFilter !== 'all' ? actionFilter : undefined,
    entity_type: entityFilter !== 'all' ? entityFilter : undefined,
    store_id: storeFilter !== 'all' ? storeFilter : undefined,
    start_date: startDateUTC,
    end_date: endDateUTC,
  });

  const filteredLogs = useMemo(() => {
    if (!auditData?.items) return [];
    let items = [...auditData.items];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(log =>
        log.actor?.toLowerCase().includes(searchLower) ||
        log.action?.toLowerCase().includes(searchLower) ||
        log.entity_type?.toLowerCase().includes(searchLower) ||
        log.entity_id?.toLowerCase().includes(searchLower) ||
        log.correlation_id?.toLowerCase().includes(searchLower) ||
        log.metadata?.description?.toLowerCase().includes(searchLower)
      );
    }

    return items;
  }, [auditData, search]);

  const getActionIcon = (action: string) => {
    if (action.includes('login') || action.includes('auth')) return Key;
    if (action.includes('create')) return CheckCircle;
    if (action.includes('update') || action.includes('edit')) return Eye;
    if (action.includes('delete') || action.includes('remove')) return AlertCircle;
    if (action.includes('verify') || action.includes('scan')) return Shield;
    if (action.includes('payment') || action.includes('order')) return FileText;
    if (action.includes('user') || action.includes('role')) return User;
    if (action.includes('store')) return Globe;
    if (action.includes('product')) return Database;
    if (action.includes('system') || action.includes('health')) return Server;
    return FileText;
  };

  const getActionColor = (action: string) => {
    if (action.includes('login') || action.includes('auth')) return 'primary';
    if (action.includes('create')) return 'success';
    if (action.includes('update') || action.includes('edit')) return 'warning';
    if (action.includes('delete') || action.includes('remove')) return 'danger';
    if (action.includes('verify') || action.includes('scan')) return 'success';
    if (action.includes('failed') || action.includes('error') || action.includes('denied')) return 'danger';
    return 'default';
  };

  const handleExport = () => {
    if (!auditData?.items) return;

    const headers = ['Timestamp', 'Actor', 'Action', 'Entity Type', 'Entity ID', 'Store', 'Correlation ID', 'Description', 'IP Address'];
    const rows = filteredLogs.map(log => [
      formatDateTime(log.created_at),
      log.actor || 'System',
      log.action || 'N/A',
      log.entity_type || 'N/A',
      log.entity_id || 'N/A',
      log.store_id ? `Store #${log.store_id}` : 'Global',
      log.correlation_id,
      log.metadata?.description || 'N/A',
      log.metadata?.ip_address || 'N/A',
    ]);

    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);

    showToast({ type: 'success', title: 'Exported', message: `${filteredLogs.length} audit records exported to CSV` });
  };

  const totalPages = auditData?.total_pages || 1;
  const totalItems = auditData?.total || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Audit Logs
          </h1>
          <p className="text-surface-500">View and filter system audit trail</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filteredLogs.length === 0}>
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Events" value={totalItems} icon={FileText} color="primary" />
        <StatCard title="Today" value={auditData?.items?.filter((l: any) => {
          const today = new Date().toDateString();
          return new Date(l.created_at).toDateString() === today;
        }).length || 0} icon={Clock} color="blue" />
        <StatCard title="Errors" value={auditData?.items?.filter((l: any) =>
          l.action?.includes('failed') || l.action?.includes('error') || l.action?.includes('denied')
        ).length || 0} icon={AlertCircle} color="danger" />
        <StatCard title="Security" value={auditData?.items?.filter((l: any) =>
          l.action?.includes('verify') || l.action?.includes('login') || l.action?.includes('auth')
        ).length || 0} icon={Shield} color="green" />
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="lg:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
              <Input
                label="Search"
                placeholder="Search actor, action, entity, correlation ID..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-10"
              />
            </div>
            <div>
              <Select
                label="Action"
                value={actionFilter}
                onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Actions</SelectOption>
                <SelectOption value="login">Login</SelectOption>
                <SelectOption value="logout">Logout</SelectOption>
                <SelectOption value="create">Create</SelectOption>
                <SelectOption value="update">Update</SelectOption>
                <SelectOption value="delete">Delete</SelectOption>
                <SelectOption value="verify">Verify</SelectOption>
                <SelectOption value="payment">Payment</SelectOption>
                <SelectOption value="order">Order</SelectOption>
              </Select>
            </div>
            <div>
              <Select
                label="Entity Type"
                value={entityFilter}
                onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Types</SelectOption>
                <SelectOption value="user">User</SelectOption>
                <SelectOption value="role">Role</SelectOption>
                <SelectOption value="store">Store</SelectOption>
                <SelectOption value="product">Product</SelectOption>
                <SelectOption value="order">Order</SelectOption>
                <SelectOption value="payment">Payment</SelectOption>
                <SelectOption value="checkout_pass">Checkout Pass</SelectOption>
                <SelectOption value="device">Device</SelectOption>
              </Select>
            </div>
            <div>
              <Select
                label="Store"
                value={storeFilter}
                onChange={(e) => { setStoreFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Stores</SelectOption>
                <SelectOption value="1">Store #1</SelectOption>
                <SelectOption value="2">Store #2</SelectOption>
                <SelectOption value="3">Store #3</SelectOption>
              </Select>
            </div>
            <div>
              <Input
                label="From Date"
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                icon={<Clock className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
            </div>
            <div>
              <Input
                label="To Date"
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                icon={<Clock className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card padding="none" className="overflow-hidden">
        {filteredLogs.length === 0 && !isLoading ? (
          <div className="p-12 text-center">
            <FileText className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No audit logs found</h3>
            <p className="text-surface-500">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Timestamp</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actor</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Action</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Entity</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Store</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Correlation ID</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filteredLogs.map((log, index) => {
                    const ActionIcon = getActionIcon(log.action || '');
                    const actionColor = getActionColor(log.action || '');
                    return (
                      <tr key={log.id || index} className="hover:bg-surface-50 cursor-pointer" onClick={() => setViewingLog(log)}>
                        <td className="px-6 py-4 text-sm text-surface-900 whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                          <br />
                          <span className="text-xs text-surface-400">{formatRelativeTime(log.created_at)}</span>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-surface-900">{log.actor || 'System'}</span>
                            {log.metadata?.ip_address && (
                              <span className="text-xs text-surface-400">{log.metadata.ip_address}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={actionColor as any} className="flex items-center gap-1">
                            <ActionIcon className="w-3 h-3" aria-hidden="true" />
                            {log.action || 'N/A'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-sm text-surface-600">
                          {log.entity_type || 'N/A'}
                          {log.entity_id && <span className="font-mono ml-1">#{log.entity_id.slice(-8)}</span>}
                        </td>
                        <td className="px-6 py-4 text-sm text-surface-600">
                          {log.store_id ? `Store #${log.store_id}` : 'Global'}
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <span className="font-mono text-xs text-surface-500 truncate block max-w-xs">{log.correlation_id}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-surface-500 max-w-xs truncate">
                          {log.metadata?.description || 'No details'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-surface-200 flex items-center justify-between">
                <div className="text-sm text-surface-600">
                  Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} events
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

      {/* Log Detail Modal */}
      {viewingLog && (
        <AuditLogDetailModal
          log={viewingLog}
          isOpen={true}
          onClose={() => setViewingLog(null)}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: 'primary' | 'success' | 'danger' | 'blue' | 'green' }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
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

function AuditLogDetailModal({
  log,
  isOpen,
  onClose
}: {
  log: any;
  isOpen: boolean;
  onClose: () => void;
}) {
  const getActionConfig = (action: string) => {
    if (action.includes('login') || action.includes('auth')) return { color: 'primary', icon: Key };
    if (action.includes('create')) return { color: 'success', icon: CheckCircle };
    if (action.includes('update') || action.includes('edit')) return { color: 'warning', icon: Eye };
    if (action.includes('delete') || action.includes('remove')) return { color: 'danger', icon: AlertCircle };
    if (action.includes('verify') || action.includes('scan')) return { color: 'success', icon: Shield };
    if (action.includes('failed') || action.includes('error') || action.includes('denied')) return { color: 'danger', icon: AlertCircle };
    return { color: 'default', icon: FileText };
  };

  const config = getActionConfig(log.action || '');
  const ActionIcon = config.icon;

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Audit Log Details"
      size="lg"
      showCloseButton
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="p-4 bg-surface-50 rounded-lg">
          <div className="flex items-center gap-4">
            <div className={clsx('w-12 h-12 rounded-full flex items-center justify-center', `bg-${config.color}-100`)}>
              <ActionIcon className={clsx('w-6 h-6', `text-${config.color}-600`)} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-surface-900">{log.action || 'Unknown Action'}</h3>
              <p className="text-sm text-surface-500">{log.metadata?.description || 'No description'}</p>
            </div>
            <Badge variant={config.color as any}>{log.action || 'N/A'}</Badge>
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DetailSection title="Event Information" items={[
            { label: 'Timestamp', value: formatDateTime(log.created_at) },
            { label: 'Relative Time', value: formatRelativeTime(log.created_at) },
            { label: 'Actor', value: log.actor || 'System' },
            { label: 'Action', value: log.action || 'N/A' },
            { label: 'Correlation ID', value: log.correlation_id, monospace: true },
          ]} />

          <DetailSection title="Entity Details" items={[
            { label: 'Entity Type', value: log.entity_type || 'N/A' },
            { label: 'Entity ID', value: log.entity_id || 'N/A', monospace: true },
            { label: 'Store Scope', value: log.store_id ? `Store #${log.store_id}` : 'Global' },
            { label: 'IP Address', value: log.metadata?.ip_address || 'N/A', monospace: true },
            { label: 'User Agent', value: log.metadata?.user_agent || 'N/A', monospace: true, truncate: true },
          ]} />
        </div>

        {/* Metadata */}
        {log.metadata && Object.keys(log.metadata).length > 0 && (
          <div>
            <h4 className="font-medium text-surface-900 mb-3">Additional Metadata</h4>
            <div className="bg-surface-50 rounded-lg p-4 font-mono text-sm max-h-64 overflow-auto">
              <pre className="text-surface-700">{JSON.stringify(log.metadata, null, 2)}</pre>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function DetailSection({ title, items }: { title: string; items: { label: string; value: string; monospace?: boolean; truncate?: boolean }[] }) {
  return (
    <div className="bg-surface-50 rounded-lg p-4">
      <h4 className="font-medium text-surface-900 mb-3">{title}</h4>
      <dl className="space-y-3">
        {items.map((item, index) => (
          <div key={index} className="flex flex-col sm:flex-row sm:items-center gap-2">
            <dt className="text-sm text-surface-500 sm:w-32 flex-shrink-0">{item.label}</dt>
            <dd className={clsx('text-sm text-surface-900 font-medium', item.monospace && 'font-mono', item.truncate && 'truncate')}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}