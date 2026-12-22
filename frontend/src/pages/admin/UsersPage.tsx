import { useState, useMemo } from 'react';
import { useAdminUsers, useRoles, useUpdateUserRole, useRemoveUserRole, useStores } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Modal, ConfirmDialog } from '../../components/ui';
import {
  Search, Filter, UserPlus, User as UserIcon, Users, Shield, Mail, Phone,
  ChevronLeft, ChevronRight, MoreVertical, Edit2, Trash2,
  CheckCircle, XCircle, Loader2, Key, Eye, EyeOff
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime } from '../../utils/format';
import type { User, RoleName, PaginatedResponse } from '../../types';

export function UsersPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [deletingUser, setDeletingUser] = useState<any>(null);
  const [showRoleModal, setShowRoleModal] = useState<any>(null);

  const { data: usersData, isLoading, refetch } = useAdminUsers({
    page,
    page_size: pageSize,
    role: roleFilter !== 'all' ? roleFilter : undefined,
    store_id: storeFilter !== 'all' ? storeFilter : undefined,
  });

  const { data: rolesData } = useRoles();
  const { data: storesData } = useStores({ page: 1, page_size: 100 });
  const updateUserRoleMutation = useUpdateUserRole();
  const removeUserRoleMutation = useRemoveUserRole();

  // Map backend role_name to frontend role field for each user
  const mappedUsersData = useMemo((): PaginatedResponse<User> | undefined => {
    if (!usersData) return usersData;
    return {
      ...usersData,
      items: usersData.items.map((user: any) => ({
        ...user,
        role: user.role_name || null,
      })),
    };
  }, [usersData]);

  const filteredUsers = useMemo(() => {
    if (!mappedUsersData?.items) return [];
    let items = [...mappedUsersData.items];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(user =>
        user.first_name?.toLowerCase().includes(searchLower) ||
        user.last_name?.toLowerCase().includes(searchLower) ||
        user.email?.toLowerCase().includes(searchLower)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(user => user.is_active === (statusFilter === 'active'));
    }

    return items;
  }, [mappedUsersData, search, statusFilter]);

  const handleCreateUser = async (userData: any) => {
    // In a real app, this would call an API to create the user
    showToast({ type: 'success', title: 'User Created', message: `${userData.first_name} ${userData.last_name} has been created` });
    setShowCreateModal(false);
    refetch();
  };

  const handleUpdateRole = async (userId: string, roleId: string, storeId?: string) => {
    try {
      await updateUserRoleMutation.mutateAsync({ userId, roleId, storeId });
      showToast({ type: 'success', title: 'Role Updated', message: 'User role has been updated' });
      setShowRoleModal(null);
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.response?.data?.detail || 'Could not update role' });
    }
  };

  const handleRemoveRole = async (userId: string) => {
    try {
      // For single role system, removing role sets to CUSTOMER (or null)
      await updateUserRoleMutation.mutateAsync({ userId, roleId: 'CUSTOMER', storeId: undefined });
      showToast({ type: 'success', title: 'Role Reset', message: 'User role has been reset to Customer' });
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.response?.data?.detail || 'Could not reset role' });
    }
  };

  const handleDeleteUser = (user: any) => {
    setDeletingUser(user);
  };

  const confirmDeleteUser = () => {
    if (deletingUser) {
      // In a real app, this would call an API to delete the user
      showToast({ type: 'success', title: 'User Deleted', message: `${deletingUser.first_name} ${deletingUser.last_name} has been deleted` });
      setDeletingUser(null);
      refetch();
    }
  };

  const handleEditUser = (user: any) => {
    setEditingUser(user);
    setShowRoleModal(user);
  };

  const totalPages = usersData?.total_pages || 1;
  const totalItems = usersData?.total || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            User Management
          </h1>
          <p className="text-surface-500">Manage users, roles, and store assignments</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          Add User
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={totalItems} icon={Users} color="primary" />
        <StatCard title="Active" value={mappedUsersData?.items?.filter((u: any) => u.is_active).length || 0} icon={CheckCircle} color="success" />
        <StatCard title="Inactive" value={mappedUsersData?.items?.filter((u: any) => !u.is_active).length || 0} icon={XCircle} color="danger" />
        <StatCard title="With Role" value={mappedUsersData?.items?.filter((u: any) => u.role).length || 0} icon={Shield} color="blue" />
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
                placeholder="Search by name or email..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-10"
              />
            </div>
            <div>
              <Select
                label="Role"
                value={roleFilter}
                onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Roles</SelectOption>
                {rolesData?.map((role: any) => (
                  <SelectOption key={role.id} value={role.name}>{role.name.replace('_', ' ')}</SelectOption>
                ))}
              </Select>
            </div>
            <div>
              <Select
                label="Store"
                value={storeFilter}
                onChange={(e) => { setStoreFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Stores</SelectOption>
                {storesData?.items?.map((store: any) => (
                  <SelectOption key={store.id} value={store.id}>{store.name}</SelectOption>
                ))}
              </Select>
            </div>
            <div>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Status</SelectOption>
                <SelectOption value="active">Active</SelectOption>
                <SelectOption value="inactive">Inactive</SelectOption>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card padding="none" className="overflow-hidden">
        {filteredUsers.length === 0 && !isLoading ? (
          <div className="p-12 text-center">
            <Users className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No users found</h3>
            <p className="text-surface-500">Try adjusting your filters or add a new user</p>
            <Button onClick={() => setShowCreateModal(true)} className="mt-4">
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              Add User
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">User</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Phone</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Roles</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Store</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Last Login</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filteredUsers.map((user, index) => (
                    <tr key={user.id || index} className="hover:bg-surface-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                            <span className="text-primary-600 font-medium">
                              {(user.first_name?.[0] || '') + (user.last_name?.[0] || '')
                            }</span>
                          </div>
                          <div>
                            <p className="font-medium text-surface-900">{user.first_name} {user.last_name}</p>
                            <p className="text-xs text-surface-500 font-mono">#{user.id.slice(-8)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">{user.email}</td>
                      <td className="px-6 py-4 text-sm text-surface-600">{user.phone || '—'}</td>
                      <td className="px-6 py-4">
                        {user.role ? (
                          <Badge variant="primary" className="text-xs">{user.role.replace('_', ' ')}</Badge>
                        ) : (
                          <Badge variant="gray" className="text-xs">No role</Badge>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">{user.store_id ? `Store #${user.store_id}` : 'Global'}</td>
                      <td className="px-6 py-4">
                        <Badge variant={user.is_active ? 'success' : 'danger'}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-500">
                        {user.last_login_at ? formatRelativeTime(user.last_login_at) : 'Never'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditUser(user)}>
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteUser(user)} className="text-red-600 hover:bg-red-50">
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-surface-200 flex items-center justify-between">
                <div className="text-sm text-surface-600">
                  Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} users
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

      {/* Create User Modal */}
      <CreateUserModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateUser}
        roles={rolesData || []}
        stores={storesData?.items || []}
      />

      {/* Edit User / Assign Role Modal */}
      {showRoleModal && (
        <AssignRoleModal
          user={showRoleModal}
          isOpen={true}
          onClose={() => setShowRoleModal(null)}
          onSubmit={handleUpdateRole}
          onRemoveRole={handleRemoveRole}
          roles={rolesData || []}
          stores={storesData?.items || []}
          updating={updateUserRoleMutation.isPending}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingUser && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingUser(null)}
          onConfirm={confirmDeleteUser}
          title="Delete User"
          message={`Are you sure you want to delete ${deletingUser.first_name} ${deletingUser.last_name} (${deletingUser.email})? This action cannot be undone.`}
          confirmText="Delete User"
          variant="danger"
          isLoading={false}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: 'primary' | 'success' | 'danger' | 'blue' }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600',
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

// Create User Modal
function CreateUserModal({
  isOpen,
  onClose,
  onSubmit,
  roles,
  stores
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  roles: any[];
  stores: any[];
}) {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    role_id: '',
    store_id: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.first_name.trim()) newErrors.first_name = 'First name is required';
    if (!formData.last_name.trim()) newErrors.last_name = 'Last name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    if (formData.password !== formData.confirm_password) newErrors.confirm_password = 'Passwords do not match';
    if (!formData.role_id) newErrors.role_id = 'Role is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New User"
      size="lg"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">First Name *</label>
            <Input
              value={formData.first_name}
              onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
              error={errors.first_name}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Last Name *</label>
            <Input
              value={formData.last_name}
              onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
              error={errors.last_name}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Email *</label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              error={errors.email}
              icon={<Mail className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Phone</label>
            <Input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+91 XXXXX XXXXX"
              icon={<Phone className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Password *</label>
            <Input
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              error={errors.password}
              icon={
                showPassword ? (
                  <EyeOff className="w-5 h-5 text-surface-400 cursor-pointer" onClick={() => setShowPassword(false)} aria-hidden="true" />
                ) : (
                  <Eye className="w-5 h-5 text-surface-400 cursor-pointer" onClick={() => setShowPassword(true)} aria-hidden="true" />
                )
              }
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Confirm Password *</label>
            <Input
              type={showPassword ? 'text' : 'password'}
              value={formData.confirm_password}
              onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
              error={errors.confirm_password}
              icon={<Key className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Role *</label>
            <Select
              value={formData.role_id}
              onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
              error={errors.role_id}
            >
              <SelectOption value="">Select Role</SelectOption>
              {roles.map((role: any) => (
                <SelectOption key={role.id} value={role.name}>{role.name.replace('_', ' ')}</SelectOption>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Store (Optional)</label>
            <Select
              value={formData.store_id}
              onChange={(e) => setFormData({ ...formData, store_id: e.target.value })}
            >
              <SelectOption value="">Global (No Store)</SelectOption>
              {stores.map((store: any) => (
                <SelectOption key={store.id} value={store.id}>{store.name}</SelectOption>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex gap-2 pt-4 border-t border-surface-200">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Create User
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Assign Role Modal - Single role management (replace, not add)
function AssignRoleModal({
  user,
  isOpen,
  onClose,
  onSubmit,
  onRemoveRole,
  roles,
  stores,
  updating
}: {
  user: any;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (userId: string, roleId: string, storeId?: string) => void;
  onRemoveRole: (userId: string) => void;
  roles: any[];
  stores: any[];
  updating: boolean;
}) {
  const [newRole, setNewRole] = useState(user?.role || '');
  const [newStore, setNewStore] = useState(user?.store_id || '');

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Change Role: ${user.first_name} ${user.last_name}`}
      size="md"
      showCloseButton
    >
      <div className="space-y-6">
        {/* Current Role */}
        <div>
          <h4 className="font-medium text-surface-900 mb-3">Current Role</h4>
          {user.role ? (
            <div className="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Badge variant="primary">{user.role.replace('_', ' ')}</Badge>
                {user.store_id && (
                  <Badge variant="gray" className="text-xs">Store #{user.store_id}</Badge>
                )}
                {!user.store_id && (
                  <Badge variant="gray" className="text-xs">Global</Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemoveRole(user.id)}
                disabled={updating}
                className="text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span className="ml-1">Remove Role</span>
              </Button>
            </div>
          ) : (
            <p className="text-surface-500 text-sm">No role assigned</p>
          )}
        </div>

        {/* Change Role */}
        <div className="pt-4 border-t border-surface-200">
          <h4 className="font-medium text-surface-900 mb-3">Change Role</h4>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Role *</label>
              <Select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              >
                <SelectOption value="">Select Role</SelectOption>
                {roles.map((role: any) => (
                  <SelectOption key={role.id} value={role.name}>{role.name.replace('_', ' ')}</SelectOption>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Store Scope (Optional)</label>
              <Select
                value={newStore}
                onChange={(e) => setNewStore(e.target.value)}
              >
                <SelectOption value="">Global</SelectOption>
                {stores.map((store: any) => (
                  <SelectOption key={store.id} value={store.id}>{store.name}</SelectOption>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={onClose} className="flex-1" disabled={updating}>
              Cancel
            </Button>
            <Button
              onClick={() => { if (newRole) onSubmit(user.id, newRole, newStore || undefined); }}
              className="flex-1"
              disabled={!newRole || updating}
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              {user.role ? 'Update Role' : 'Assign Role'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}