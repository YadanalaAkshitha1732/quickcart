import { useState } from 'react';
import { useAdminStores, useCreateAdminStore, useUpdateAdminStore, useDeleteAdminStore } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Modal, Select, SelectOption, ConfirmDialog } from '../../components/ui';
import {
  Store as StoreIcon, Plus, Edit2, Trash2, MapPin, Phone, Mail,
  Shield, CheckCircle, XCircle, Loader2, Building2,
  MapPin as MapPinIcon, Clock, Globe, Database
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime } from '../../utils/format';
import type { Store } from '../../types';

export function StoresPage() {
  const { showToast } = useToast();
  const { data: storesData, isLoading, refetch } = useAdminStores({ page: 1, page_size: 50 });
  const createStoreMutation = useCreateAdminStore();
  const updateStoreMutation = useUpdateAdminStore();
  const deleteStoreMutation = useDeleteAdminStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [deletingStore, setDeletingStore] = useState<Store | null>(null);

  const stores = storesData?.items || [];

  const handleCreateStore = async (storeData: Partial<Store>) => {
    try {
      await createStoreMutation.mutateAsync(storeData);
      showToast({ type: 'success', title: 'Store Created', message: `${storeData.name} has been created` });
      setShowCreateModal(false);
      refetch();
    } catch (error) {
      showToast({ type: 'error', title: 'Error', message: 'Failed to create store' });
    }
  };

  const handleUpdateStore = async (storeData: Partial<Store> & { id?: string }) => {
    try {
      const { id, ...data } = storeData;
      if (!id) {
        showToast({ type: 'error', title: 'Error', message: 'Store ID is required for update' });
        return;
      }
      await updateStoreMutation.mutateAsync({ storeId: id, data });
      showToast({ type: 'success', title: 'Store Updated', message: `${data.name || storeData.name} has been updated` });
      setEditingStore(null);
      refetch();
    } catch (error) {
      showToast({ type: 'error', title: 'Error', message: 'Failed to update store' });
    }
  };

  const handleDeleteStore = (store: Store) => {
    setDeletingStore(store);
  };

  const confirmDeleteStore = async () => {
    if (deletingStore) {
      try {
        await deleteStoreMutation.mutateAsync(deletingStore.id);
        showToast({ type: 'success', title: 'Store Deleted', message: `${deletingStore.name} has been deleted` });
        setDeletingStore(null);
        refetch();
      } catch (error) {
        showToast({ type: 'error', title: 'Error', message: 'Failed to delete store' });
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <StoreIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Store Management
          </h1>
          <p className="text-surface-500">Manage store locations and configurations</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Store
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Stores" value={storesData?.total || 0} icon={StoreIcon} color="primary" />
        <StatCard title="Active" value={stores.filter(s => s.status === 'active').length} icon={CheckCircle} color="success" />
        <StatCard title="Inactive" value={stores.filter(s => s.status !== 'active').length} icon={XCircle} color="danger" />
        <StatCard title="Cities" value={new Set(stores.map(s => s.city)).size} icon={Globe} color="blue" />
      </div>

      {/* Stores List */}
      <Card padding="none" className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto mb-4" aria-hidden="true" />
            <p className="text-surface-500">Loading stores...</p>
          </div>
        ) : stores.length === 0 ? (
          <div className="p-12 text-center">
            <StoreIcon className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No stores configured</h3>
            <p className="text-surface-500">Add your first store to get started</p>
            <Button onClick={() => setShowCreateModal(true)} className="mt-4">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Store
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-surface-200">
            {stores.map((store) => {
              const isEditing = editingStore?.id === store.id;

              return (
                <div key={store.id} className="p-4 lg:p-6 hover:bg-surface-50">
                  {isEditing ? (
                    <StoreEditForm
                      store={store}
                      onSave={handleUpdateStore}
                      onCancel={() => setEditingStore(null)}
                    />
                  ) : (
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
                          <Building2 className="w-7 h-7 text-primary-600" aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-surface-900">{store.name}</h3>
                          <p className="text-sm text-surface-500">
                            {store.address}, {store.city}, {store.state} - {store.postal_code}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="flex items-center gap-3 text-sm text-surface-600">
                          <Badge variant={store.status === 'active' ? 'success' : 'danger'}>
                            {store.status === 'active' ? 'Active' : 'Inactive'}
                          </Badge>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <MapPinIcon className="w-3 h-3" aria-hidden="true" />
                            {store.city}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-surface-400 hidden lg:flex">
                          <span>Code: {store.code}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setEditingStore(store)}>
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteStore(store)} className="text-red-600 hover:bg-red-50" disabled={deleteStoreMutation.isPending}>
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create Store Modal */}
      <StoreModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateStore}
        title="Create New Store"
        submitting={createStoreMutation.isPending}
      />

      {/* Edit Store Modal */}
      {editingStore && (
        <StoreModal
          isOpen={true}
          onClose={() => setEditingStore(null)}
          onSubmit={handleUpdateStore}
          title={`Edit ${editingStore.name}`}
          initialData={editingStore}
          submitting={updateStoreMutation.isPending}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingStore && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingStore(null)}
          onConfirm={confirmDeleteStore}
          title="Delete Store"
          message={`Are you sure you want to delete ${deletingStore.name}? This will also affect all products and orders associated with this store.`}
          confirmText="Delete Store"
          variant="danger"
          isLoading={deleteStoreMutation.isPending}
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

// Store Modal
function StoreModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  initialData,
  submitting
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Partial<Store> & { id?: string }) => void;
  title: string;
  initialData?: Store;
  submitting?: boolean;
}) {
  const [formData, setFormData] = useState<{
    name: string;
    code: string;
    address: string;
    city: string;
    state: string;
    postal_code: string;
    phone: string;
    email: string;
    gstin: string;
    status: 'active' | 'inactive';
    timezone: string;
  }>({
    name: initialData?.name || '',
    code: initialData?.code || '',
    address: initialData?.address || '',
    city: initialData?.city || '',
    state: initialData?.state || '',
    postal_code: initialData?.postal_code || '',
    phone: initialData?.phone || '',
    email: initialData?.email || '',
    gstin: (initialData?.settings?.gstin as string) || '',
    status: (initialData?.status as 'active' | 'inactive') || 'active',
    timezone: initialData?.timezone || 'Asia/Kolkata',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Store name is required';
    if (!formData.address.trim()) newErrors.address = 'Address is required';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!formData.state.trim()) newErrors.state = 'State is required';
    if (!formData.postal_code.trim()) newErrors.postal_code = 'Postal code is required';
    else if (!/^\d{6}$/.test(formData.postal_code)) newErrors.postal_code = 'Invalid postal code (6 digits)';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit({ ...formData, id: initialData?.id });
    }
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
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Store Name *</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={errors.name}
              icon={<Building2 className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Status</label>
            <Select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' })}
            >
              <SelectOption value="active">Active</SelectOption>
              <SelectOption value="inactive">Inactive</SelectOption>
            </Select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-surface-700 mb-1">Address *</label>
            <Input
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              error={errors.address}
              icon={<MapPin className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">City *</label>
            <Input
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              error={errors.city}
              icon={<MapPinIcon className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">State *</label>
            <Input
              value={formData.state}
              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              error={errors.state}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Postal Code *</label>
            <Input
              value={formData.postal_code}
              onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
              error={errors.postal_code}
              placeholder="400001"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Phone</label>
            <Input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+91 XX XXXX XXXX"
              icon={<Phone className="w-5 h-5 text-surface-400" aria-hidden="true" />}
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
            <label className="block text-sm font-medium text-surface-700 mb-1">GSTIN</label>
            <Input
              value={formData.gstin}
              onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
              placeholder="27AAAAA0000A1Z5"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Timezone</label>
            <Select
              value={formData.timezone}
              onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
            >
              <SelectOption value="Asia/Kolkata">Asia/Kolkata (IST)</SelectOption>
              <SelectOption value="Asia/Dubai">Asia/Dubai</SelectOption>
              <SelectOption value="UTC">UTC</SelectOption>
            </Select>
          </div>
        </div>

        <div className="flex gap-2 pt-4 border-t border-surface-200">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1" disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                {initialData ? 'Update Store' : 'Create Store'}
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Store Edit Form (inline)
function StoreEditForm({ store, onSave, onCancel }: { store: Store; onSave: (data: Partial<Store> & { id: string }) => void; onCancel: () => void }) {
  const [formData, setFormData] = useState<{
    name: string;
    address: string;
    city: string;
    state: string;
    postal_code: string;
    phone: string;
    email: string;
    gstin: string;
    status: 'active' | 'inactive';
    timezone: string;
  }>({
    name: store.name,
    address: store.address || '',
    city: store.city || '',
    state: store.state || '',
    postal_code: store.postal_code || '',
    phone: store.phone || '',
    email: store.email || '',
    gstin: (store.settings?.gstin as string) || '',
    status: (store.status as 'active' | 'inactive') || 'active',
    timezone: store.timezone || 'Asia/Kolkata',
  });

  return (
    <div className="flex-1 lg:flex-row lg:items-center lg:justify-between gap-4 w-full shrink-0">
      <div className="flex-1 space-y-3 lg:grid lg:grid-cols-4">
        <div>
          <label className="block text-xs text-surface-500 mb-1">Name</label>
          <Input
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            size="sm"
          />
        </div>
        <div>
          <label className="block text-xs text-surface-500 mb-1">City</label>
          <Input
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
            size="sm"
          />
        </div>
        <div>
          <label className="block text-xs text-surface-500 mb-1">Status</label>
          <Select
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' })}
            size="sm"
          >
            <SelectOption value="active">Active</SelectOption>
            <SelectOption value="inactive">Inactive</SelectOption>
          </Select>
        </div>
        <div>
          <label className="block text-xs text-surface-500 mb-1">Timezone</label>
          <Select
            value={formData.timezone}
            onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
            size="sm"
          >
            <SelectOption value="Asia/Kolkata">Asia/Kolkata</SelectOption>
            <SelectOption value="UTC">UTC</SelectOption>
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-2 lg:ml-4">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => onSave({ ...formData, id: store.id })}>
          Save
        </Button>
      </div>
    </div>
  );
}