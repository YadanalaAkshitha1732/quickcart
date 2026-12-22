import { useAuth } from '../../contexts/AuthContext';
import { Card, CardHeader, CardTitle, CardContent, Button, Switch, Badge } from '../../components/ui';
import { Bell, Shield, Palette, Smartphone, Moon, Sun, CreditCard, Trash2, AlertTriangle, Save, Clock, BarChart, Info, Mail, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../contexts/ToastContext';
import { clsx } from 'clsx';

export function CustomerSettingsPage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  // Settings state - in a real app, these would come from user preferences API
  const [settings, setSettings] = useState({
    // Notifications
    emailNotifications: true,
    pushNotifications: true,
    orderUpdates: true,
    promotionalEmails: false,
    securityAlerts: true,
    // Appearance
    theme: 'system' as 'light' | 'dark' | 'system',
    compactMode: false,
    // Payment
    savePaymentMethods: true,
    autoApplyCoupons: true,
    // Privacy & Security
    twoFactorEnabled: false,
    sessionTimeout: 30, // minutes
    // Data
    analyticsOptIn: true,
    crashReporting: true,
  });

  const handleSettingChange = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      // In a real app, this would call an API to save preferences
      await new Promise(resolve => setTimeout(resolve, 1000));
      showToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Your preferences have been updated successfully.',
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Save Failed',
        message: 'Failed to save settings. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDangerousAction = async (action: string) => {
    if (action === 'logout-all') {
      // Would call API to revoke all sessions
      showToast({
        type: 'success',
        title: 'Sessions Revoked',
        message: 'All other sessions have been logged out.',
      });
    } else if (action === 'delete-account') {
      showToast({
        type: 'error',
        title: 'Account Deletion',
        message: 'Account deletion requires contacting support. This is a demo.',
      });
    }
  };

  const themeOptions = [
    { value: 'light' as const, label: 'Light', icon: Sun, description: 'Always use light mode' },
    { value: 'dark' as const, label: 'Dark', icon: Moon, description: 'Always use dark mode' },
    { value: 'system' as const, label: 'System', icon: Smartphone, description: 'Match system preference' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="text-surface-500 mt-1">Manage your preferences, notifications, and account settings</p>
        </div>
        <Button onClick={handleSaveAll} loading={isSaving} className="whitespace-nowrap">
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" aria-hidden="true" />
              Save All Changes
            </>
          )}
        </Button>
      </div>

      {/* Demo Banner */}
      <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 mb-6">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-primary-700 font-bold text-sm">!</span>
          </div>
          <div>
            <h3 className="font-medium text-primary-900">Demo Mode</h3>
            <p className="text-sm text-primary-700 mt-1">
              Settings are stored locally in this demo and will reset on page refresh.
              In production, preferences would be synced to your account.
            </p>
          </div>
        </div>
      </div>

      {/* Notifications Section */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Mail className="w-5 h-5 text-blue-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Email Notifications</p>
                <p className="text-sm text-surface-500">Receive order confirmations and updates via email</p>
              </div>
            </div>
            <Switch
              checked={settings.emailNotifications}
              onChange={(checked) => handleSettingChange('emailNotifications', checked)}
              aria-label="Email notifications"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                <Smartphone className="w-5 h-5 text-purple-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Push Notifications</p>
                <p className="text-sm text-surface-500">Receive real-time alerts on your device</p>
              </div>
            </div>
            <Switch
              checked={settings.pushNotifications}
              onChange={(checked) => handleSettingChange('pushNotifications', checked)}
              aria-label="Push notifications"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <Bell className="w-5 h-5 text-green-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Order Updates</p>
                <p className="text-sm text-surface-500">Get notified about order status changes</p>
              </div>
            </div>
            <Switch
              checked={settings.orderUpdates}
              onChange={(checked) => handleSettingChange('orderUpdates', checked)}
              aria-label="Order updates"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                <Palette className="w-5 h-5 text-orange-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Promotional Emails</p>
                <p className="text-sm text-surface-500">Receive special offers and product recommendations</p>
              </div>
            </div>
            <Switch
              checked={settings.promotionalEmails}
              onChange={(checked) => handleSettingChange('promotionalEmails', checked)}
              aria-label="Promotional emails"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                <Shield className="w-5 h-5 text-red-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Security Alerts</p>
                <p className="text-sm text-surface-500">Get notified about suspicious account activity</p>
              </div>
            </div>
            <Switch
              checked={settings.securityAlerts}
              onChange={(checked) => handleSettingChange('securityAlerts', checked)}
              aria-label="Security alerts"
            />
          </div>
        </CardContent>
      </Card>

      {/* Appearance Section */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="form-label">Theme</label>
            <div className="grid grid-cols-3 gap-3">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = settings.theme === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => handleSettingChange('theme', option.value)}
                    className={clsx(
                      'p-4 rounded-xl border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-surface-200 hover:border-surface-300'
                    )}
                    aria-pressed={isSelected}
                  >
                    <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center mb-2', isSelected ? 'bg-primary-100' : 'bg-surface-100')}>
                      <Icon className={clsx('w-5 h-5', isSelected ? 'text-primary-600' : 'text-surface-600')} aria-hidden="true" />
                    </div>
                    <p className="font-medium text-surface-900">{option.label}</p>
                    <p className="text-xs text-surface-500 mt-1">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-surface-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-gray-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Compact Mode</p>
                <p className="text-sm text-surface-500">Reduce spacing for more content on screen</p>
              </div>
            </div>
            <Switch
              checked={settings.compactMode}
              onChange={(checked) => handleSettingChange('compactMode', checked)}
              aria-label="Compact mode"
            />
          </div>
        </CardContent>
      </Card>

      {/* Payment Preferences Section */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Payment Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <Save className="w-5 h-5 text-green-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Save Payment Methods</p>
                <p className="text-sm text-surface-500">Securely store payment details for faster checkout</p>
              </div>
            </div>
            <Switch
              checked={settings.savePaymentMethods}
              onChange={(checked) => handleSettingChange('savePaymentMethods', checked)}
              aria-label="Save payment methods"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Palette className="w-5 h-5 text-blue-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Auto-apply Coupons</p>
                <p className="text-sm text-surface-500">Automatically apply best available discounts</p>
              </div>
            </div>
            <Switch
              checked={settings.autoApplyCoupons}
              onChange={(checked) => handleSettingChange('autoApplyCoupons', checked)}
              aria-label="Auto-apply coupons"
            />
          </div>
        </CardContent>
      </Card>

      {/* Privacy & Security Section */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Privacy & Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                <Shield className="w-5 h-5 text-purple-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Two-Factor Authentication</p>
                <p className="text-sm text-surface-500">Add an extra layer of security to your account</p>
              </div>
            </div>
            <Switch
              checked={settings.twoFactorEnabled}
              onChange={(checked) => handleSettingChange('twoFactorEnabled', checked)}
              aria-label="Two-factor authentication"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-surface-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-orange-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Session Timeout</p>
                <p className="text-sm text-surface-500">Auto-logout after inactivity (minutes)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={settings.sessionTimeout}
                onChange={(e) => handleSettingChange('sessionTimeout', parseInt(e.target.value))}
                className="border border-surface-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={120}>2 hours</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data & Analytics Section */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Data & Analytics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <BarChart className="w-5 h-5 text-blue-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Usage Analytics</p>
                <p className="text-sm text-surface-500">Help improve QuickCart with anonymous usage data</p>
              </div>
            </div>
            <Switch
              checked={settings.analyticsOptIn}
              onChange={(checked) => handleSettingChange('analyticsOptIn', checked)}
              aria-label="Usage analytics"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-gray-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Crash Reporting</p>
                <p className="text-sm text-surface-500">Automatically send crash reports for debugging</p>
              </div>
            </div>
            <Switch
              checked={settings.crashReporting}
              onChange={(checked) => handleSettingChange('crashReporting', checked)}
              aria-label="Crash reporting"
            />
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card padding="md" className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-700">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-red-900">Log Out of All Devices</p>
              <p className="text-sm text-red-700">Revoke all active sessions except this one</p>
            </div>
            <Button
              variant="outline"
              onClick={() => handleDangerousAction('logout-all')}
              className="text-red-600 border-red-300 hover:bg-red-50"
            >
              Log Out All
            </Button>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-red-200">
            <div>
              <p className="font-medium text-red-900">Delete Account</p>
              <p className="text-sm text-red-700">Permanently delete your account and all data</p>
            </div>
            <Button
              variant="outline"
              onClick={() => handleDangerousAction('delete-account')}
              className="text-red-600 border-red-300 hover:bg-red-50"
            >
              Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* App Info */}
      <Card padding="md" className="bg-surface-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-primary-600" aria-hidden="true" />
            App Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-4 rounded-lg bg-white border border-surface-200">
              <p className="text-2xl font-bold text-primary-600">1.0.0</p>
              <p className="text-xs text-surface-500">Version</p>
            </div>
            <div className="p-4 rounded-lg bg-white border border-surface-200">
              <p className="text-2xl font-bold text-primary-600">Demo</p>
              <p className="text-xs text-surface-500">Build Type</p>
            </div>
            <div className="p-4 rounded-lg bg-white border border-surface-200">
              <p className="text-2xl font-bold text-primary-600">MIT</p>
              <p className="text-xs text-surface-500">License</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}