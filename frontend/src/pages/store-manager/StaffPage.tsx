import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Select, SelectOption, Input, Table, TableHeader, TableBody, TableRow, TableCell, TableHead, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  Users, UserPlus, Clock, Filter, Search, Download, Plus,
  ChevronLeft, ChevronRight, Eye, Edit2, Trash2, Shield, AlertTriangle
} from 'lucide-react';
import { clsx } from 'clsx';
import { useStoreStaff } from '../../hooks/useApi';
import { formatDateTime } from '../../utils/format';

export function StaffPage() {
  const { showToast } = useToast();
  const { storeId, user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('list');
  const [dateRange, setDateRange] = useState<string>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const roles = [
    { value: '', label: 'All Roles' },
    { value: 'STORE_MANAGER', label: 'Store Manager' },
    { value: 'SECURITY', label: 'Security Staff' },
    { value: 'CASHIER', label: 'Cashier' },
    { value: 'CUSTOMER', label: 'Customer' },
  ];

  const statuses = [
    { value: '', label: 'All Statuses' },
    { value: 'ACTIVE', label: 'Active' },
    { value: 'INACTIVE', label: 'Inactive' },
    { value: 'SUSPENDED', label: 'Suspended' },
  ];

  const { data, isLoading, error } = useStoreStaff(storeId || '', {
    page,
    page_size: pageSize,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
    search: searchQuery || undefined,
  });

  const staff = data?.items || [];
  const total = data?.total || 0;
  const totalPages = data?.total_pages || 1;

  const activeCount = staff.filter((s: any) => s.status === 'ACTIVE').length;
  const onBreakCount = staff.filter((s: any) => s.status === 'ON_BREAK').length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Staff Management
          </h1>
          <p className="text-surface-500">Manage store staff, roles, shifts, and performance</p>
        </div>
        <div className="flex items-center gap-3">
          <Button>
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Add Staff Member
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <MetricCard title="Total Staff" value={total.toLocaleString()} icon={Users} color="blue" />
        <MetricCard title="Active" value={activeCount} icon={Shield} color="green" />
        <MetricCard title="On Break" value={onBreakCount} icon={Clock} color="yellow" />
        <MetricCard title="Security" value={staff.filter((s: any) => s.role_name === 'SECURITY').length} icon={Shield} color="indigo" />
        <MetricCard title="Cashiers" value={staff.filter((s: any) => s.role_name === 'CASHIER').length} icon={Users} color="purple" />
        <MetricCard title="Store Managers" value={staff.filter((s: any) => s.role_name === 'STORE_MANAGER').length} icon={UserPlus} color="orange" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={setActiveTab}>
        <TabList className="w-full">
          <Tab value="list" className="flex-1">Staff List</Tab>
          <Tab value="shifts" className="flex-1">Shifts</Tab>
          <Tab value="performance" className="flex-1">Performance</Tab>
        </TabList>

        <TabPanel value="list" className="space-y-6">
          {/* Filters */}
          <Card padding="md">
            <CardContent className="pt-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Search</label>
                  <Input
                    placeholder="Name, email, employee ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Role</label>
                  <Select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as any)}
                  >
                    {roles.map(r => (
                      <SelectOption key={r.value} value={r.value}>{r.label}</SelectOption>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-surface-500 uppercase">Status</label>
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
                  <label className="text-xs font-medium text-surface-500 uppercase">Store</label>
                  <Select disabled>
                    <SelectOption value="">Current Store Only</SelectOption>
                  </Select>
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
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Staff Table */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Staff Members ({total})</span>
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
              ) : staff.length === 0 ? (
                <div className="text-center py-12">
                  <AlertTriangle className="w-12 h-12 text-surface-200 mx-auto mb-4" aria-hidden="true" />
                  <h3 className="text-lg font-medium text-surface-900 mb-2">No staff found</h3>
                  <p className="text-surface-500">Try adjusting your filters or date range.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full" role="table">
                    <thead className="bg-surface-50 border-b border-surface-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Employee ID</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Contact</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Role</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Store</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Hire Date</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Last Login</th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {staff.map((member: any) => (
                        <tr key={member.id} className="hover:bg-surface-50">
                          <td className="px-6 py-4 font-medium text-surface-900 text-sm font-mono">
                            {member.id.toString().slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <div>
                              <p className="font-medium text-surface-900">{member.first_name} {member.last_name}</p>
                              <p className="text-xs text-surface-500">{member.email}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            {member.phone || 'N/A'}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <Badge variant={getRoleVariant(member.role_name)}>
                              {member.role_name.replace(/_/g, ' ')}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            Store #{member.store_id?.toString().slice(-4) || 'N/A'}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <Badge variant={getStatusVariant(member.status)}>
                              {member.status.replace(/_/g, ' ')}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            {formatDateTime(member.created_at)}
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">
                            N/A
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center gap-1.5">
                              <Button variant="ghost" size="sm" onClick={() => {}}>
                                <Eye className="w-3 h-3" aria-hidden="true" />
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => {}}>
                                <Edit2 className="w-3 h-3" aria-hidden="true" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => {}} className="text-red-600 hover:bg-red-50">
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </Button>
                            </div>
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
              <h3 className="text-sm font-medium text-red-800 mb-1">Error loading staff</h3>
              <p className="text-sm text-red-600">{error.message || 'Unknown error'}</p>
            </div>
          )}
        </TabPanel>

        <TabPanel value="shifts" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Shift Management</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-surface-500">Shift tracking requires shift scheduling data which is not yet implemented in the backend.</p>
              <div className="mt-4 p-4 bg-surface-50 rounded-lg border border-surface-200">
                <h4 className="text-sm font-medium text-surface-900 mb-2">Available Staff</h4>
                <div className="space-y-2">
                  {staff.map((member: any) => (
                    <div key={member.id} className="flex items-center justify-between p-3 bg-white rounded border border-surface-200">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                          <Users className="w-4 h-4 text-primary-600" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-surface-900">{member.first_name} {member.last_name}</p>
                          <p className="text-xs text-surface-500">{member.role_name.replace(/_/g, ' ')}</p>
                        </div>
                      </div>
                      <Badge variant={member.status === 'ACTIVE' ? 'success' : 'gray'} className="text-xs">
                        {member.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="performance" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Staff Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-surface-500">Performance metrics require order attribution data which is not yet implemented in the backend.</p>
            </CardContent>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: any; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    indigo: 'bg-indigo-100 text-indigo-600',
    purple: 'bg-purple-100 text-purple-600',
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
      </div>
    </Card>
  );
}

function getRoleVariant(role: string): BadgeVariant {
  switch (role) {
    case 'STORE_MANAGER':
      return 'primary';
    case 'SECURITY':
      return 'info';
    case 'CASHIER':
      return 'gray';
    default:
      return 'default';
  }
}

function getStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'INACTIVE':
      return 'gray';
    case 'SUSPENDED':
    case 'ON_BREAK':
      return 'warning';
    default:
      return 'default';
  }
}

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'gray' | 'primary' | 'blue' | 'green' | 'orange' | 'purple';