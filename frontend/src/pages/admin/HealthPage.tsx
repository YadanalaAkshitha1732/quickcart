import { useState } from 'react';
import { useAdminHealthDetailed } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Progress } from '../../components/ui';
import {
  Activity, Database, Server, Wifi, CheckCircle, XCircle,
  AlertCircle, Loader2, RefreshCw, TrendingUp, TrendingDown,
  HardDrive, MemoryStick, Cpu, Network, Shield, Eye,
  ChevronDown, ChevronUp
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime } from '../../utils/format';

export function HealthPage() {
  const { showToast } = useToast();
  const [refreshKey, setRefreshKey] = useState(0);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    system: true,
    database: true,
    api: true,
    services: true,
    security: true,
    storage: true,
    network: true,
  });

  const { data: health, isLoading, refetch } = useAdminHealthDetailed();

  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
    refetch();
    showToast({ type: 'success', title: 'Refreshed', message: 'Health check completed' });
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const healthStatus = health?.status || 'unknown';

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'healthy':
        return { label: 'Healthy', color: 'success' as const, icon: CheckCircle, bg: 'bg-green-100', text: 'text-green-600', border: 'border-green-500' };
      case 'degraded':
        return { label: 'Degraded', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600', border: 'border-yellow-500' };
      case 'down':
        return { label: 'Down', color: 'danger' as const, icon: XCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-500' };
      default:
        return { label: 'Unknown', color: 'default' as const, icon: AlertCircle, bg: 'bg-surface-100', text: 'text-surface-600', border: 'border-surface-500' };
    }
  };

  const overallConfig = getStatusConfig(healthStatus);
  const OverallIcon = overallConfig.icon;

  // Extract sections from detailed health response
  const systemData = health?.system || {};
  const databaseData = health?.database || {};
  const apiData = health?.api || {};
  const servicesData = health?.services || {};
  const securityData = health?.security || {};
  const storageData = health?.storage || {};
  const networkData = health?.network || {};

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="p-12 text-center">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-500">Loading system health...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" key={refreshKey}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Activity className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            System Health
          </h1>
          <p className="text-surface-500">Monitor system health, performance, and service status</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Checking...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Refresh
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => {}}>
            <Eye className="w-4 h-4" aria-hidden="true" />
            View Metrics
          </Button>
        </div>
      </div>

      {/* Overall Status Banner */}
      <Card padding="md" className={clsx('border-l-4', overallConfig.border)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={clsx('w-14 h-14 rounded-full flex items-center justify-center', overallConfig.bg)}>
              <OverallIcon className={clsx('w-7 h-7', overallConfig.text)} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-surface-900">System Status: {overallConfig.label}</h3>
              <p className="text-sm text-surface-500">Last checked: {health?.timestamp ? formatRelativeTime(health.timestamp) : 'Just now'}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-surface-500">API Latency</span>
              <span className="font-mono font-medium text-surface-900">{apiData.latency_ms || health?.api_latency_ms || 'N/A'}ms</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-surface-500">DB Latency</span>
              <span className="font-mono font-medium text-surface-900">{databaseData.latency_ms || health?.database_latency_ms || 'N/A'}ms</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-surface-500">Uptime</span>
              <span className="font-mono font-medium text-surface-900">{systemData.uptime ? formatUptime(systemData.uptime) : 'N/A'}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <HealthStatCard
          title="CPU Usage"
          value={systemData.cpu_percent ? `${systemData.cpu_percent}%` : 'N/A'}
          icon={Cpu}
          color="blue"
          trend={{ value: systemData.cpu_trend || 0, positive: (systemData.cpu_trend || 0) <= 0 }}
        />
        <HealthStatCard
          title="Memory Usage"
          value={systemData.memory_percent ? `${systemData.memory_percent}%` : 'N/A'}
          icon={MemoryStick}
          color="purple"
          trend={{ value: systemData.memory_trend || 0, positive: (systemData.memory_trend || 0) <= 0 }}
        />
        <HealthStatCard
          title="Disk Usage"
          value={storageData.disk_percent ? `${storageData.disk_percent}%` : 'N/A'}
          icon={HardDrive}
          color="green"
          trend={{ value: storageData.disk_trend || 0, positive: (storageData.disk_trend || 0) <= 0 }}
        />
        <HealthStatCard
          title="Network I/O"
          value={networkData.io_mbps ? `${networkData.io_mbps} MB/s` : 'N/A'}
          icon={Network}
          color="indigo"
          trend={{ value: networkData.io_trend || 0, positive: (networkData.io_trend || 0) > 0 }}
        />
        <HealthStatCard
          title="Active Sessions"
          value={String(securityData.active_sessions || 'N/A')}
          icon={Shield}
          color="primary"
          trend={{ value: securityData.sessions_trend || 0, positive: (securityData.sessions_trend || 0) > 0 }}
        />
      </div>

      {/* Detailed Sections */}
      <div className="space-y-4">
        {[
          { key: 'system', title: 'System Information', icon: Server, data: systemData },
          { key: 'database', title: 'Database', icon: Database, data: databaseData },
          { key: 'api', title: 'API Performance', icon: Network, data: apiData },
          { key: 'services', title: 'Services', icon: Cpu, data: servicesData },
          { key: 'security', title: 'Security', icon: Shield, data: securityData },
          { key: 'storage', title: 'Storage', icon: HardDrive, data: storageData },
          { key: 'network', title: 'Network', icon: Wifi, data: networkData },
        ].map((section) => (
          <HealthSection
            key={section.key}
            title={section.title}
            icon={section.icon}
            data={section.data}
            isExpanded={expandedSections[section.key]}
            onToggle={() => toggleSection(section.key)}
          />
        ))}
      </div>
    </div>
  );
}

function HealthStatCard({
  title,
  value,
  icon: Icon,
  color,
  trend
}: {
  title: string;
  value: string;
  icon: any;
  color: 'blue' | 'purple' | 'green' | 'indigo' | 'primary';
  trend?: { value: number; positive: boolean };
}) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600',
    green: 'bg-green-100 text-green-600',
    indigo: 'bg-indigo-100 text-indigo-600',
    primary: 'bg-primary-100 text-primary-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="flex-1">
        <p className="text-sm text-surface-500">{title}</p>
        <p className="text-2xl font-bold text-surface-900">{value}</p>
        {trend && (
          <div className="flex items-center gap-1 mt-1">
            <span className={clsx('text-xs font-medium', trend.positive ? 'text-green-600' : 'text-red-600')}>
              {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </span>
            <span className="text-xs text-surface-400">vs 1h ago</span>
          </div>
        )}
      </div>
    </Card>
  );
}

function HealthSection({
  title,
  icon: Icon,
  data,
  isExpanded,
  onToggle
}: {
  title: string;
  icon: any;
  data: any;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const status = data?.status || 'unknown';
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'healthy':
        return { label: 'Healthy', color: 'success' as const, icon: CheckCircle, bg: 'bg-green-100', text: 'text-green-600' };
      case 'degraded':
        return { label: 'Degraded', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600' };
      case 'down':
        return { label: 'Down', color: 'danger' as const, icon: XCircle, bg: 'bg-red-100', text: 'text-red-600' };
      default:
        return { label: 'Unknown', color: 'default' as const, icon: AlertCircle, bg: 'bg-surface-100', text: 'text-surface-600' };
    }
  };

  const config = getStatusConfig(status);
  const StatusIcon = config.icon;

  return (
    <Card padding="none" className="overflow-hidden">
      <CardHeader className="px-6 py-4 cursor-pointer" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
              <Icon className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">{title}</h3>
              <Badge variant={config.color} className="flex items-center gap-1">
                <StatusIcon className="w-3 h-3" aria-hidden="true" />
                {config.label}
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {data?.latency_ms && (
              <span className="text-sm text-surface-500 font-mono">{data.latency_ms}ms</span>
            )}
            {data?.uptime && (
              <span className="text-sm text-surface-500">Uptime: {formatUptime(data.uptime)}</span>
            )}
            <span className={clsx('transition-transform', isExpanded ? 'rotate-180' : '')}>
              <ChevronDown className="w-5 h-5 text-surface-400" aria-hidden="true" />
            </span>
          </div>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="px-6 pb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-surface-200">
            {Object.entries(data || {}).filter(([key]) => key !== 'status').map(([key, value]) => (
              <div key={key} className="bg-surface-50 rounded-lg p-4">
                <p className="text-xs text-surface-500 uppercase tracking-wider mb-1">{formatKey(key)}</p>
                <p className="font-mono font-medium text-surface-900">{formatValue(key, value)}</p>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function formatKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function formatValue(key: string, value: any): string {
  if (typeof value === 'object' && value !== null) {
    return JSON.stringify(value);
  }
  if (typeof value === 'number' && key.includes('latency')) {
    return `${value}ms`;
  }
  if (typeof value === 'number' && key.includes('rate')) {
    return `${(value * 100).toFixed(2)}%`;
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  return String(value);
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}