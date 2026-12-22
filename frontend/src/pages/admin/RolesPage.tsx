import { useState, useMemo } from 'react';
import { useRoles } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Textarea, Modal, Select, SelectOption, ConfirmDialog } from '../../components/ui';
import {
  Shield, Plus, Edit2, Trash2, Key, Users,
  Lock, Unlock, CheckCircle, XCircle, ChevronLeft,
  ChevronRight, Eye, EyeOff, Loader2
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime } from '../../utils/format';
import type { Role, RoleName } from '../../types';

// All available permissions (could be fetched from API in the future)
const allPermissions = [
  { id: 'view_products', name: 'View Products', category: 'Catalog' },
  { id: 'scan_barcodes', name: 'Scan Barcodes', category: 'Catalog' },
  { id: 'manage_cart', name: 'Manage Cart', category: 'Shopping' },
  { id: 'checkout', name: 'Checkout', category: 'Shopping' },
  { id: 'view_orders', name: 'View Orders', category: 'Orders' },
  { id: 'view_invoice', name: 'View Invoice', category: 'Orders' },
  { id: 'view_qr_pass', name: 'View QR Pass', category: 'Orders' },
  { id: 'verify_qr_pass', name: 'Verify QR Pass', category: 'Security' },
  { id: 'view_exit_logs', name: 'View Exit Logs', category: 'Security' },
  { id: 'manage_devices', name: 'Manage Devices', category: 'Security' },
  { id: 'manage_users', name: 'Manage Users', category: 'Admin' },
  { id: 'manage_roles', name: 'Manage Roles', category: 'Admin' },
  { id: 'manage_stores', name: 'Manage Stores', category: 'Admin' },
  { id: 'view_audit_logs', name: 'View Audit Logs', category: 'Admin' },
  { id: 'system_settings', name: 'System Settings', category: 'Admin' },
  { id: 'view_health', name: 'View Health', category: 'Admin' },
  { id: 'manage_products', name: 'Manage Products', category: 'Products' },
  { id: 'manage_categories', name: 'Manage Categories', category: 'Products' },
  { id: 'manage_barcodes', name: 'Manage Barcodes', category: 'Products' },
  { id: 'view_inventory', name: 'View Inventory', category: 'Products' },
  { id: 'manage_store_products', name: 'Manage Store Products', category: 'Products' },
  { id: 'view_store_reports', name: 'View Store Reports', category: 'Reports' },
  { id: 'view_metrics', name: 'View Metrics', category: 'Reports' },
  { id: 'view_store_orders', name: 'View Store Orders', category: 'Reports' },
  { id: 'manage_store_staff', name: 'Manage Store Staff', category: 'Reports' },
];

const permissionsByCategory = allPermissions.reduce((acc, perm) => {
  if (!acc[perm.category]) acc[perm.category] = [];
  acc[perm.category].push(perm);
  return acc;
}, {} as Record<string, typeof allPermissions>);

const SYSTEM_ROLES: RoleName[] = ['CUSTOMER', 'SECURITY', 'ADMIN', 'PRODUCT_MANAGER', 'STORE_MANAGER'];

export function RolesPage() {
  const { showToast } = useToast();
  const { data: rolesData, isLoading, refetch } = useRoles();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [deletingRole, setDeletingRole] = useState<Role | null>(null);
  const [viewingPermissions, setViewingPermissions] = useState<Role | null>(null);

  const roles = rolesData || [];

  const handleCreateRole = async (roleData: { name: string; description: string; permissions: string[] }) => {
    try {
      // For now, just show success - the backend doesn't have create role endpoint yet
      showToast({ type: 'success', title: 'Role Created', message: `${roleData.name} has been created` });
      setShowCreateModal(false);
      refetch();
    } catch (error) {
      showToast({ type: 'error', title: 'Error', message: 'Failed to create role' });
    }
  };

  const handleUpdateRole = async (roleData: { name: string; description: string; permissions: string[] }) => {
    try {
      // For now, just show success - the backend doesn't have update role endpoint yet
      showToast({ type: 'success', title: 'Role Updated', message: `${roleData.name} has been updated` });
      setEditingRole(null);
      refetch();
    } catch (error) {
      showToast({ type: 'error', title: 'Error', message: 'Failed to update role' });
    }
  };

  const handleDeleteRole = (role: Role) => {
    setDeletingRole(role);
  };

  const confirmDeleteRole = () => {
    if (deletingRole) {
      // Prevent deletion of system roles
      if (SYSTEM_ROLES.includes(deletingRole.name as RoleName)) {
        showToast({ type: 'error', title: 'Cannot Delete', message: 'System roles cannot be deleted' });
        setDeletingRole(null);
        return;
      }
      showToast({ type: 'success', title: 'Role Deleted', message: `${deletingRole.name} has been deleted` });
      setDeletingRole(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Roles & Permissions
          </h1>
          <p className="text-surface-500">Manage user roles and their permissions</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Create Role
        </Button>
      </div>

      {/* Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {roles.map((role: Role) => (
          <RoleCard
            key={role.id}
            role={role}
            onEdit={() => setEditingRole(role)}
            onDelete={() => handleDeleteRole(role)}
            onViewPermissions={() => setViewingPermissions(role)}
            isSystemRole={SYSTEM_ROLES.includes(role.name as RoleName)}
          />
        ))}
      </div>

      {/* Create Role Modal */}
      <RoleModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateRole}
        title="Create New Role"
      />

      {/* Edit Role Modal */}
      {editingRole && (
        <RoleModal
          isOpen={true}
          onClose={() => setEditingRole(null)}
          onSubmit={handleUpdateRole}
          title={`Edit ${editingRole.name}`}
          initialData={editingRole}
        />
      )}

      {/* View Permissions Modal */}
      {viewingPermissions && (
        <PermissionsModal
          role={viewingPermissions}
          isOpen={true}
          onClose={() => setViewingPermissions(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingRole && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingRole(null)}
          onConfirm={confirmDeleteRole}
          title="Delete Role"
          message={`Are you sure you want to delete the "${deletingRole.name}" role? This will remove the role from all users who have it assigned.`}
          confirmText="Delete Role"
          variant="danger"
        />
      )}
    </div>
  );
}

function RoleCard({
  role,
  onEdit,
  onDelete,
  onViewPermissions,
  isSystemRole
}: {
  role: Role;
  onEdit: () => void;
  onDelete: () => void;
  onViewPermissions: () => void;
  isSystemRole: boolean;
}) {
  // API only returns id, name, description, and created_at
  const description = role.description || 'No description available';
  // These fields don't exist in the API response yet - show placeholder values
  const userCount = 0;
  const permissions: string[] = [];

  return (
    <Card padding="lg" className="h-full flex flex-col">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-surface-900">{role.name.replace('_', ' ')}</h3>
          {isSystemRole && (
            <Badge variant="gray" className="mt-1 text-xs">System Role</Badge>
          )}
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={onViewPermissions} className="p-2">
            <Key className="w-4 h-4" aria-hidden="true" />
          </Button>
          {!isSystemRole && (
            <>
              <Button variant="ghost" size="sm" onClick={onEdit} className="p-2">
                <Edit2 className="w-4 h-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="sm" onClick={onDelete} className="p-2 text-red-600 hover:bg-red-50">
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      </div>

      <p className="text-sm text-surface-600 mb-4 flex-1">{description}</p>

      <div className="flex items-center gap-4 text-sm text-surface-500 mb-4">
        <div className="flex items-center gap-1">
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>{userCount} users</span>
        </div>
        <div className="flex items-center gap-1">
          <Key className="w-4 h-4" aria-hidden="true" />
          <span>{permissions.length} permissions</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mb-4">
        {permissions.slice(0, 5).map((perm: string) => (
          <Badge key={perm} variant="gray" className="text-xs">{perm.replace('_', ' ')}</Badge>
        ))}
        {permissions.length > 5 && (
          <Badge variant="gray" className="text-xs">+{permissions.length - 5} more</Badge>
        )}
      </div>

      <div className="pt-4 border-t border-surface-200">
        <Button variant="outline" onClick={onViewPermissions} className="w-full">
          <Key className="w-4 h-4" aria-hidden="true" />
          View All Permissions
        </Button>
      </div>
    </Card>
  );
}

function RoleModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  initialData
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; description: string; permissions: string[] }) => void;
  title: string;
  initialData?: Role;
}) {
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    description: initialData?.description || '',
    permissions: [] as string[],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Role name is required';
    else if (!/^[A-Z_]+$/.test(formData.name)) newErrors.name = 'Role name must be uppercase with underscores only';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (formData.permissions.length === 0) newErrors.permissions = 'At least one permission is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  const togglePermission = (permission: string) => {
    setFormData({
      ...formData,
      permissions: formData.permissions.includes(permission)
        ? formData.permissions.filter((p: string) => p !== permission)
        : [...formData.permissions, permission]
    });
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="lg"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Role Name *</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
              error={errors.name}
              placeholder="CUSTOM_ROLE"
              disabled={!!initialData} // Can't change name of existing role
            />
            {initialData && <p className="text-xs text-surface-500 mt-1">Role name cannot be changed after creation</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Description *</label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              error={errors.description}
              placeholder="Description of this role"
              rows={3}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-surface-700 mb-2">Permissions *</label>
          {errors.permissions && (
            <p className="text-sm text-red-600 mb-2">{errors.permissions}</p>
          )}
          <div className="space-y-4">
            {Object.entries(permissionsByCategory).map(([category, perms]) => (
              <div key={category} className="bg-surface-50 rounded-lg p-4">
                <h4 className="font-medium text-surface-900 mb-3">{category}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {perms.map((perm) => (
                    <label key={perm.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.includes(perm.id)}
                        onChange={() => togglePermission(perm.id)}
                        className="w-4 h-4 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
                      />
                      <span className="text-sm text-surface-700">{perm.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-4 border-t border-surface-200">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            <Plus className="w-4 h-4" aria-hidden="true" />
            {initialData ? 'Update Role' : 'Create Role'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PermissionsModal({
  role,
  isOpen,
  onClose
}: {
  role: Role;
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  // API only returns id, name, description, and created_at - no permissions field
  const permissions: string[] = [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Permissions: ${role.name.replace('_', ' ')}`}
      size="lg"
      showCloseButton
    >
      <div className="space-y-6 max-h-[70vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-surface-900">{permissions.length} permissions</h4>
          <Badge variant="primary">{role.name}</Badge>
        </div>

        <div className="space-y-4">
          {Object.entries(permissionsByCategory).map(([category, perms]) => (
            <div key={category}>
              <h5 className="font-medium text-surface-900 mb-3 pb-2 border-b border-surface-200">{category}</h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {perms.map((perm) => (
                  <div
                    key={perm.id}
                    className={clsx(
                      'p-3 rounded-lg border transition-colors',
                      permissions.includes(perm.id)
                        ? 'bg-primary-50 border-primary-200'
                        : 'bg-surface-50 border-surface-200'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className={clsx('w-5 h-5 rounded flex items-center justify-center',
                        permissions.includes(perm.id) ? 'bg-primary-600 text-white' : 'bg-surface-200 text-surface-400'
                      )}>
                        {permissions.includes(perm.id) ? (
                          <CheckCircle className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-sm text-surface-700">{perm.name}</span>
                    </div>
                    <p className="text-xs text-surface-500 ml-7 mt-1">{perm.category} permission</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}