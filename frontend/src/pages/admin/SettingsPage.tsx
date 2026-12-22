import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useAdminSettings, useUpdateAdminSettings } from '../../hooks/useApi';
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Select, SelectOption, Badge, Switch } from '../../components/ui';
import {
  Settings, Save, Bell, Shield, Database, Server, Globe,
  Key, Mail, Phone, Clock, Loader2, CheckCircle, AlertCircle,
  ToggleLeft, ToggleRight
} from 'lucide-react';
import { clsx } from 'clsx';

export function SettingsPage() {
  const { showToast } = useToast();
  const { data: settings, isLoading, refetch } = useAdminSettings();
  const updateSettingsMutation = useUpdateAdminSettings();
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'notifications' | 'integrations' | 'appearance'>('general');
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

  // Initialize form data from settings
  useEffect(() => {
    if (settings) {
      setFormData({
        // General
        app_name: settings.app_name || 'QuickCart',
        app_version: settings.app_version || '0.1.0',
        default_store_id: settings.default_store_id || '',
        default_currency: settings.default_currency || 'INR',
        timezone: settings.timezone || 'Asia/Kolkata',
        maintenance_mode: settings.maintenance_mode || false,
        debug_mode: settings.debug_mode || false,
        // Security
        password_min_length: settings.password_min_length || 8,
        password_require_uppercase: settings.password_require_uppercase !== false,
        password_require_lowercase: settings.password_require_lowercase !== false,
        password_require_numbers: settings.password_require_numbers !== false,
        password_require_symbols: settings.password_require_symbols !== false,
        session_timeout_minutes: settings.session_timeout_minutes || 15,
        refresh_token_days: settings.refresh_token_days || 7,
        max_login_attempts: settings.max_login_attempts || 5,
        lockout_duration_minutes: settings.lockout_duration_minutes || 15,
        require_2fa_for_admin: settings.require_2fa_for_admin || false,
        cors_origins: settings.cors_origins || '',
        // Notifications
        email_notifications: settings.email_notifications !== false,
        sms_notifications: settings.sms_notifications || false,
        push_notifications: settings.push_notifications !== false,
        order_confirmations: settings.order_confirmations !== false,
        payment_alerts: settings.payment_alerts !== false,
        low_stock_alerts: settings.low_stock_alerts !== false,
        system_alerts: settings.system_alerts !== false,
        marketing_emails: settings.marketing_emails || false,
        // Integrations
        payment_mode: settings.payment_mode || 'demo',
        razorpay_key_id: settings.razorpay_key_id || '',
        razorpay_key_secret: settings.razorpay_key_secret || '',
        razorpay_webhook_secret: settings.razorpay_webhook_secret || '',
        demo_payment_auto_success: settings.demo_payment_auto_success !== false,
        demo_payment_delay_seconds: settings.demo_payment_delay_seconds || 2,
        qr_pass_expiry_hours: settings.qr_pass_expiry_hours || 24,
        qr_pass_token_length: settings.qr_pass_token_length || 32,
        // Appearance
        theme: settings.theme || 'light',
        primary_color: settings.primary_color || '#3B82F6',
        logo_url: settings.logo_url || '',
        favicon_url: settings.favicon_url || '',
        compact_mode: settings.compact_mode || false,
        show_demo_banner: settings.show_demo_banner !== false,
      });
    }
  }, [settings]);

  const handleSave = async (section: string) => {
    setSaving(true);
    try {
      await updateSettingsMutation.mutateAsync({ ...formData });
      showToast({ type: 'success', title: 'Saved', message: `${section} settings have been updated` });
      refetch();
    } catch (error) {
      showToast({ type: 'error', title: 'Error', message: `Failed to save ${section} settings` });
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'integrations', label: 'Integrations', icon: Database },
    { id: 'appearance', label: 'Appearance', icon: Globe },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="p-12 text-center">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-500">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <Settings className="w-5 h-5 text-primary-600" aria-hidden="true" />
          </span>
          System Settings
        </h1>
        <p className="text-surface-500">Configure application settings and preferences</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-surface-200">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Settings tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={clsx(
                  'flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-white text-primary-600 border-b-2 border-primary-600'
                    : 'text-surface-500 hover:text-surface-700 hover:bg-surface-50'
                )}
                aria-selected={isActive}
                aria-controls={`${tab.id}-panel`}
                role="tab"
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-surface-600" aria-hidden="true" />
              General Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Application Name</label>
                <Input
                  value={formData.app_name}
                  onChange={(e) => setFormData({ ...formData, app_name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Version</label>
                <Input
                  value={formData.app_version}
                  onChange={(e) => setFormData({ ...formData, app_version: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Default Store</label>
                <Input
                  value={formData.default_store_id}
                  onChange={(e) => setFormData({ ...formData, default_store_id: e.target.value })}
                  placeholder="Store ID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Default Currency</label>
                <Select
                  value={formData.default_currency}
                  onChange={(e) => setFormData({ ...formData, default_currency: e.target.value })}
                >
                  <SelectOption value="INR">INR (₹)</SelectOption>
                  <SelectOption value="USD">USD ($)</SelectOption>
                  <SelectOption value="EUR">EUR (€)</SelectOption>
                </Select>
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

            <div className="space-y-4 pt-6 border-t border-surface-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Maintenance Mode</p>
                  <p className="text-sm text-surface-500">Disable customer access for maintenance</p>
                </div>
                <Switch
                  checked={formData.maintenance_mode}
                  onChange={(checked) => setFormData({ ...formData, maintenance_mode: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Debug Mode</p>
                  <p className="text-sm text-surface-500">Enable detailed error messages and logging</p>
                </div>
                <Switch
                  checked={formData.debug_mode}
                  onChange={(checked) => setFormData({ ...formData, debug_mode: checked })}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t border-surface-200">
              <Button onClick={() => handleSave('General')} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Save General Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Security Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Password Min Length</label>
                <Input
                  type="number"
                  value={formData.password_min_length}
                  onChange={(e) => setFormData({ ...formData, password_min_length: parseInt(e.target.value) })}
                  min={6}
                  max={32}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Session Timeout (minutes)</label>
                <Input
                  type="number"
                  value={formData.session_timeout_minutes}
                  onChange={(e) => setFormData({ ...formData, session_timeout_minutes: parseInt(e.target.value) })}
                  min={5}
                  max={1440}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Refresh Token Expiry (days)</label>
                <Input
                  type="number"
                  value={formData.refresh_token_days}
                  onChange={(e) => setFormData({ ...formData, refresh_token_days: parseInt(e.target.value) })}
                  min={1}
                  max={30}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Max Login Attempts</label>
                <Input
                  type="number"
                  value={formData.max_login_attempts}
                  onChange={(e) => setFormData({ ...formData, max_login_attempts: parseInt(e.target.value) })}
                  min={3}
                  max={20}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Lockout Duration (minutes)</label>
                <Input
                  type="number"
                  value={formData.lockout_duration_minutes}
                  onChange={(e) => setFormData({ ...formData, lockout_duration_minutes: parseInt(e.target.value) })}
                  min={5}
                  max={1440}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">CORS Origins (comma-separated)</label>
                <Input
                  value={formData.cors_origins}
                  onChange={(e) => setFormData({ ...formData, cors_origins: e.target.value })}
                  placeholder="http://localhost:5173,http://127.0.0.1:5173"
                />
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t border-surface-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Require Uppercase</p>
                  <p className="text-sm text-surface-500">Password must contain uppercase letters</p>
                </div>
                <Switch
                  checked={formData.password_require_uppercase}
                  onChange={(checked) => setFormData({ ...formData, password_require_uppercase: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Require Lowercase</p>
                  <p className="text-sm text-surface-500">Password must contain lowercase letters</p>
                </div>
                <Switch
                  checked={formData.password_require_lowercase}
                  onChange={(checked) => setFormData({ ...formData, password_require_lowercase: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Require Numbers</p>
                  <p className="text-sm text-surface-500">Password must contain numbers</p>
                </div>
                <Switch
                  checked={formData.password_require_numbers}
                  onChange={(checked) => setFormData({ ...formData, password_require_numbers: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Require Symbols</p>
                  <p className="text-sm text-surface-500">Password must contain special characters</p>
                </div>
                <Switch
                  checked={formData.password_require_symbols}
                  onChange={(checked) => setFormData({ ...formData, password_require_symbols: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Require 2FA for Admins</p>
                  <p className="text-sm text-surface-500">Enforce two-factor authentication for admin users</p>
                </div>
                <Switch
                  checked={formData.require_2fa_for_admin}
                  onChange={(checked) => setFormData({ ...formData, require_2fa_for_admin: checked })}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t border-surface-200">
              <Button onClick={() => handleSave('Security')} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Save Security Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Notification Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              {[
                { key: 'email_notifications', label: 'Email Notifications', desc: 'Enable email notifications' },
                { key: 'sms_notifications', label: 'SMS Notifications', desc: 'Enable SMS notifications' },
                { key: 'push_notifications', label: 'Push Notifications', desc: 'Enable push notifications' },
                { key: 'order_confirmations', label: 'Order Confirmations', desc: 'Send order confirmation notifications' },
                { key: 'payment_alerts', label: 'Payment Alerts', desc: 'Send payment alert notifications' },
                { key: 'low_stock_alerts', label: 'Low Stock Alerts', desc: 'Send low stock alert notifications' },
                { key: 'system_alerts', label: 'System Alerts', desc: 'Send system alert notifications' },
                { key: 'marketing_emails', label: 'Marketing Emails', desc: 'Send marketing emails' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-surface-900">{label}</p>
                    <p className="text-sm text-surface-500">{desc}</p>
                  </div>
                  <Switch
                    checked={formData[key]}
                    onChange={(checked) => setFormData({ ...formData, [key]: checked })}
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-4 border-t border-surface-200">
              <Button onClick={() => handleSave('Notification')} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Save Notification Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Integrations Tab */}
      {activeTab === 'integrations' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Integration Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Payment Mode</label>
                <Select
                  value={formData.payment_mode}
                  onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                >
                  <SelectOption value="demo">Demo Mode</SelectOption>
                  <SelectOption value="sandbox">Sandbox</SelectOption>
                  <SelectOption value="production">Production</SelectOption>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">QR Pass Expiry (hours)</label>
                <Input
                  type="number"
                  value={formData.qr_pass_expiry_hours}
                  onChange={(e) => setFormData({ ...formData, qr_pass_expiry_hours: parseInt(e.target.value) })}
                  min={1}
                  max={168}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">QR Token Length</label>
                <Input
                  type="number"
                  value={formData.qr_pass_token_length}
                  onChange={(e) => setFormData({ ...formData, qr_pass_token_length: parseInt(e.target.value) })}
                  min={16}
                  max={64}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Demo Payment Delay (seconds)</label>
                <Input
                  type="number"
                  value={formData.demo_payment_delay_seconds}
                  onChange={(e) => setFormData({ ...formData, demo_payment_delay_seconds: parseInt(e.target.value) })}
                  min={0}
                  max={30}
                />
              </div>
            </div>

            <div className="pt-6 border-t border-surface-200">
              <h4 className="font-medium text-surface-900 mb-4">Razorpay Configuration (Production)</h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">Key ID</label>
                  <Input
                    value={formData.razorpay_key_id}
                    onChange={(e) => setFormData({ ...formData, razorpay_key_id: e.target.value })}
                    placeholder="rzp_test_..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">Key Secret</label>
                  <Input
                    type="password"
                    value={formData.razorpay_key_secret}
                    onChange={(e) => setFormData({ ...formData, razorpay_key_secret: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">Webhook Secret</label>
                  <Input
                    type="password"
                    value={formData.razorpay_webhook_secret}
                    onChange={(e) => setFormData({ ...formData, razorpay_webhook_secret: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t border-surface-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Demo Payment Auto-Success</p>
                  <p className="text-sm text-surface-500">Automatically succeed demo payments after delay</p>
                </div>
                <Switch
                  checked={formData.demo_payment_auto_success}
                  onChange={(checked) => setFormData({ ...formData, demo_payment_auto_success: checked })}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t border-surface-200">
              <Button onClick={() => handleSave('Integration')} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Save Integration Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Appearance Tab */}
      {activeTab === 'appearance' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Appearance Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Theme</label>
                <Select
                  value={formData.theme}
                  onChange={(e) => setFormData({ ...formData, theme: e.target.value })}
                >
                  <SelectOption value="light">Light</SelectOption>
                  <SelectOption value="dark">Dark</SelectOption>
                  <SelectOption value="system">System</SelectOption>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Primary Color</label>
                <Input
                  type="color"
                  value={formData.primary_color}
                  onChange={(e) => setFormData({ ...formData, primary_color: e.target.value })}
                  className="h-10 w-full cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Logo URL</label>
                <Input
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Favicon URL</label>
                <Input
                  value={formData.favicon_url}
                  onChange={(e) => setFormData({ ...formData, favicon_url: e.target.value })}
                  placeholder="https://example.com/favicon.ico"
                />
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t border-surface-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Compact Mode</p>
                  <p className="text-sm text-surface-500">Reduce spacing for denser UI</p>
                </div>
                <Switch
                  checked={formData.compact_mode}
                  onChange={(checked) => setFormData({ ...formData, compact_mode: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Show Demo Banner</p>
                  <p className="text-sm text-surface-500">Display demo mode banner on all pages</p>
                </div>
                <Switch
                  checked={formData.show_demo_banner}
                  onChange={(checked) => setFormData({ ...formData, show_demo_banner: checked })}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t border-surface-200">
              <Button onClick={() => handleSave('Appearance')} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Save Appearance Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}