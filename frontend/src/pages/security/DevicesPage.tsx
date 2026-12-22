import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Modal } from '../../components/ui';
import { Cpu, Plus, Settings, Wifi, WifiOff, Trash2, Edit2, Eye, CheckCircle, X, Loader2, Shield, Key, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime } from '../../utils/format';

// Mock device data - replace with actual API call when backend endpoint is available
const mockDevices = [
  {
    id: 'dev-001',
    name: 'Main Entrance Scanner',
    device_id: 'SCANNER-ENT-001',
    store_id: '1',
    status: 'online',
    last_seen: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    paired_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    firmware_version: '1.2.3',
    ip_address: '192.168.1.100',
  },
  {
    id: 'dev-002',
    name: 'Exit Gate 1',
    device_id: 'GATE-EXIT-001',
    store_id: '1',
    status: 'online',
    last_seen: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    paired_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    firmware_version: '1.2.3',
    ip_address: '192.168.1.101',
  },
  {
    id: 'dev-003',
    name: 'Exit Gate 2',
    device_id: 'GATE-EXIT-002',
    store_id: '1',
    status: 'offline',
    last_seen: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    paired_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    firmware_version: '1.1.0',
    ip_address: '192.168.1.102',
  },
  {
    id: 'dev-004',
    name: 'Handheld Scanner A',
    device_id: 'HANDHELD-001',
    store_id: '1',
    status: 'online',
    last_seen: new Date(Date.now() - 30 * 1000).toISOString(),
    paired_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    firmware_version: '1.2.3',
    ip_address: '192.168.1.103',
  },
];

type Device = typeof mockDevices[0];

export function DevicesPage() {
  const { storeId } = useAuth();
  const { showToast } = useToast();

  const [devices] = useState<Device[]>(mockDevices);
  const [showPairModal, setShowPairModal] = useState(false);
  const [pairingCode, setPairingCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [deletingDevice, setDeletingDevice] = useState<Device | null>(null);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'online':
        return { label: 'Online', color: 'success' as const, icon: Wifi, bg: 'bg-green-100', text: 'text-green-600' };
      case 'offline':
        return { label: 'Offline', color: 'danger' as const, icon: WifiOff, bg: 'bg-red-100', text: 'text-red-600' };
      case 'pairing':
        return { label: 'Pairing', color: 'warning' as const, icon: RefreshCw, bg: 'bg-yellow-100', text: 'text-yellow-600' };
      default:
        return { label: status, color: 'default' as const, icon: Wifi, bg: 'bg-surface-100', text: 'text-surface-600' };
    }
  };

  const handlePairDevice = () => {
    if (!deviceName.trim() || !pairingCode.trim()) {
      showToast({ type: 'error', title: 'Missing Information', message: 'Please enter both device name and pairing code' });
      return;
    }

    // Simulate pairing
    const newDevice: Device = {
      id: `dev-${Date.now()}`,
      name: deviceName.trim(),
      device_id: pairingCode.trim().toUpperCase(),
      store_id: storeId || '1',
      status: 'online',
      last_seen: new Date().toISOString(),
      paired_at: new Date().toISOString(),
      firmware_version: '1.2.3',
      ip_address: '192.168.1.' + Math.floor(Math.random() * 255),
    };

    setShowPairModal(false);
    setDeviceName('');
    setPairingCode('');
    showToast({ type: 'success', title: 'Device Paired', message: `${newDevice.name} has been successfully paired` });
  };

  const handleDeleteDevice = (device: Device) => {
    setDeletingDevice(device);
  };

  const confirmDeleteDevice = () => {
    if (deletingDevice) {
      showToast({ type: 'success', title: 'Device Removed', message: `${deletingDevice.name} has been removed` });
      setDeletingDevice(null);
    }
  };

  const handleEditDevice = (device: Device) => {
    setEditingDevice(device);
  };

  const saveEditDevice = () => {
    if (editingDevice) {
      showToast({ type: 'success', title: 'Device Updated', message: `${editingDevice.name} has been updated` });
      setEditingDevice(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Cpu className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Registered Devices
          </h1>
          <p className="text-surface-500">Manage QR scanners and exit gate devices for this store</p>
        </div>
        <Button onClick={() => setShowPairModal(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Pair New Device
        </Button>
      </div>

      {/* Device Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Devices"
          value={devices.length}
          icon={Cpu}
          color="primary"
        />
        <StatCard
          title="Online"
          value={devices.filter(d => d.status === 'online').length}
          icon={Wifi}
          color="success"
        />
        <StatCard
          title="Offline"
          value={devices.filter(d => d.status === 'offline').length}
          icon={WifiOff}
          color="danger"
        />
        <StatCard
          title="Pairing"
          value={devices.filter(d => d.status === 'pairing').length}
          icon={RefreshCw}
          color="warning"
        />
      </div>

      {/* Devices List */}
      <Card padding="none" className="overflow-hidden">
        {devices.length === 0 ? (
          <div className="p-12 text-center">
            <Cpu className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No devices registered</h3>
            <p className="text-surface-500 mb-4">Pair your first scanner or exit gate to get started</p>
            <Button onClick={() => setShowPairModal(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Pair New Device
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-surface-200">
            {devices.map((device) => {
              const config = getStatusConfig(device.status);
              const StatusIcon = config.icon;
              const isEditing = editingDevice?.id === device.id;

              return (
                <div key={device.id} className="p-4 lg:p-6 hover:bg-surface-50 transition-colors">
                  {isEditing ? (
                    <DeviceEditForm
                      device={device}
                      onSave={saveEditDevice}
                      onCancel={() => setEditingDevice(null)}
                    />
                  ) : (
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className={clsx('w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0', config.bg)}>
                          <StatusIcon className={clsx('w-7 h-7', config.text)} aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-surface-900">{device.name}</h3>
                          <p className="text-sm text-surface-500 font-mono">{device.device_id}</p>
                        </div>
                      </div>

                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="flex items-center gap-3 text-sm text-surface-600">
                          <Badge variant={config.color} className="flex items-center gap-1">
                            <StatusIcon className="w-3 h-3" aria-hidden="true" />
                            {config.label}
                          </Badge>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Shield className="w-3 h-3" aria-hidden="true" />
                            v{device.firmware_version}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-surface-400 hidden lg:flex">
                          <span>Last seen: {formatRelativeTime(device.last_seen)}</span>
                          <span>•</span>
                          <span>Paired: {formatDateTime(device.paired_at).split(' ')[0]}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditDevice(device)}>
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteDevice(device)} className="text-red-600 hover:bg-red-50">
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

      {/* Pair Device Modal */}
      <Modal
        isOpen={showPairModal}
        onClose={() => setShowPairModal(false)}
        title="Pair New Device"
        size="md"
        showCloseButton
      >
        <div className="space-y-4">
          <p className="text-surface-600">Enter the device pairing code displayed on the scanner/gate screen.</p>

          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Device Name</label>
            <Input
              placeholder="e.g., Main Entrance Scanner"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              icon={<Cpu className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Pairing Code</label>
            <Input
              placeholder="e.g., SCANNER-ENT-001"
              value={pairingCode}
              onChange={(e) => setPairingCode(e.target.value.toUpperCase())}
              icon={<Key className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>

          <div className="p-3 bg-primary-50 border border-primary-200 rounded-lg">
            <p className="text-sm text-primary-800 flex items-center gap-2">
              <Shield className="w-4 h-4" aria-hidden="true" />
              Pairing codes are displayed on the device screen during initial setup.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowPairModal(false)} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handlePairDevice} className="flex-1">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Pair Device
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      {deletingDevice && (
        <Modal
          isOpen={true}
          onClose={() => setDeletingDevice(null)}
          title="Remove Device"
          size="md"
          showCloseButton
        >
          <div className="space-y-4">
            <p className="text-surface-600">Are you sure you want to remove <strong>{deletingDevice.name}</strong> ({deletingDevice.device_id})?</p>
            <p className="text-sm text-surface-500">This will unpair the device and it will no longer be able to verify QR passes.</p>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setDeletingDevice(null)} className="flex-1">
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDeleteDevice} className="flex-1">
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Remove Device
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Device Modal */}
      {editingDevice && (
        <Modal
          isOpen={true}
          onClose={() => setEditingDevice(null)}
          title={`Edit ${editingDevice.name}`}
          size="md"
          showCloseButton
        >
          <DeviceEditForm
            device={editingDevice}
            onSave={saveEditDevice}
            onCancel={() => setEditingDevice(null)}
          />
        </Modal>
      )}
    </div>
  );
}

function DeviceEditForm({ device, onSave, onCancel }: { device: Device; onSave: () => void; onCancel: () => void }) {
  const [name, setName] = useState(device.name);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-surface-700 mb-1">Device Name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          icon={<Cpu className="w-5 h-5 text-surface-400" aria-hidden="true" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-surface-500">Device ID</span>
          <p className="font-mono font-medium text-surface-900">{device.device_id}</p>
        </div>
        <div>
          <span className="text-surface-500">Status</span>
          <Badge variant={device.status === 'online' ? 'success' : 'danger'}>
            {device.status === 'online' ? 'Online' : 'Offline'}
          </Badge>
        </div>
        <div>
          <span className="text-surface-500">Firmware</span>
          <p className="font-medium text-surface-900">v{device.firmware_version}</p>
        </div>
        <div>
          <span className="text-surface-500">IP Address</span>
          <p className="font-mono text-surface-900">{device.ip_address}</p>
        </div>
        <div className="col-span-2">
          <span className="text-surface-500">Last Seen</span>
          <p className="font-medium text-surface-900">{formatDateTime(device.last_seen)} ({formatRelativeTime(device.last_seen)})</p>
        </div>
        <div className="col-span-2">
          <span className="text-surface-500">Paired On</span>
          <p className="font-medium text-surface-900">{formatDateTime(device.paired_at)}</p>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button onClick={onSave} className="flex-1">
          Save Changes
        </Button>
      </div>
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