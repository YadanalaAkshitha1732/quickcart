import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Badge } from '../../components/ui';
import { User, Shield, Key, Mail, Phone, Calendar, Save, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime } from '../../utils/format';

export function ProfilePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'activity'>('profile');

  // Profile form state
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const handleSaveProfile = () => {
    // In a real app, this would call an API to update the profile
    showToast({ type: 'success', title: 'Profile Updated', message: 'Your profile has been saved successfully' });
  };

  const handleChangePassword = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showToast({ type: 'error', title: 'Missing Fields', message: 'Please fill in all password fields' });
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast({ type: 'error', title: 'Passwords Mismatch', message: 'New passwords do not match' });
      return;
    }

    if (newPassword.length < 8) {
      showToast({ type: 'error', title: 'Weak Password', message: 'Password must be at least 8 characters' });
      return;
    }

    // In a real app, this would call an API to change the password
    showToast({ type: 'success', title: 'Password Changed', message: 'Your password has been updated successfully' });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStrength(0);
  };

  const calculatePasswordStrength = (password: string) => {
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (password.length >= 12) strength += 1;
    if (/[A-Z]/.test(password)) strength += 1;
    if (/[a-z]/.test(password)) strength += 1;
    if (/[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;
    return Math.min(strength, 4);
  };

  const getStrengthConfig = () => {
    switch (passwordStrength) {
      case 0: return { label: 'Enter password', color: 'default' as const, width: 0 };
      case 1: return { label: 'Very Weak', color: 'danger' as const, width: 25 };
      case 2: return { label: 'Weak', color: 'danger' as const, width: 40 };
      case 3: return { label: 'Fair', color: 'warning' as const, width: 60 };
      case 4: return { label: 'Good', color: 'success' as const, width: 80 };
      default: return { label: 'Strong', color: 'success' as const, width: 100 };
    }
  };

  const strengthConfig = getStrengthConfig();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <User className="w-5 h-5 text-primary-600" aria-hidden="true" />
          </span>
          Profile Settings
        </h1>
        <p className="text-surface-500">Manage your security staff account and preferences</p>
      </div>

      {/* User Avatar & Role */}
      <Card padding="md" className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-2xl bg-primary-100 flex items-center justify-center flex-shrink-0">
          <Shield className="w-10 h-10 text-primary-600" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold text-surface-900">{firstName || user?.first_name} {lastName || user?.last_name}</h2>
          <p className="text-surface-500">{email || user?.email}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <Badge variant="primary">Security Staff</Badge>
            {user?.store_id && <Badge variant="gray">Store #{user.store_id}</Badge>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm text-surface-500">Member since</p>
          <p className="font-medium text-surface-900">{user?.created_at ? formatDateTime(user.created_at).split(' ')[0] : 'N/A'}</p>
        </div>
      </Card>

      {/* Tabs */}
      <div className="border-b border-surface-200">
        <nav className="flex gap-1" aria-label="Profile tabs">
          {[
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'security', label: 'Security', icon: Key },
            { id: 'activity', label: 'Activity', icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={clsx(
                  'flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-t-lg transition-colors',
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

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Profile Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">First Name</label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  icon={<User className="w-5 h-5 text-surface-400" aria-hidden="true" />}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Last Name</label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  icon={<User className="w-5 h-5 text-surface-400" aria-hidden="true" />}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Email Address</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={<Mail className="w-5 h-5 text-surface-400" aria-hidden="true" />}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Phone Number</label>
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  icon={<Phone className="w-5 h-5 text-surface-400" aria-hidden="true" />}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-surface-200">
              <Button onClick={handleSaveProfile}>
                <Save className="w-4 h-4" aria-hidden="true" />
                Save Changes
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
              <Key className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Current Password</label>
                <Input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  icon={
                    showCurrentPassword ? (
                      <EyeOff className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowCurrentPassword(false)} aria-hidden="true" />
                    ) : (
                      <Eye className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowCurrentPassword(true)} aria-hidden="true" />
                    )
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">New Password</label>
                <Input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordStrength(calculatePasswordStrength(e.target.value));
                  }}
                  icon={
                    showNewPassword ? (
                      <EyeOff className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowNewPassword(false)} aria-hidden="true" />
                    ) : (
                      <Eye className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowNewPassword(true)} aria-hidden="true" />
                    )
                  }
                />
                {newPassword && (
                  <div className="mt-2">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="flex-1 h-2 bg-surface-200 rounded-full overflow-hidden">
                        <div
                          className={clsx('h-full transition-all duration-300',
                            strengthConfig.color === 'success' ? 'bg-green-500' :
                            strengthConfig.color === 'warning' ? 'bg-yellow-500' :
                            strengthConfig.color === 'danger' ? 'bg-red-500' : 'bg-surface-300'
                          )}
                          style={{ width: `${strengthConfig.width}%` }}
                        />
                      </div>
                      <span className={clsx('text-xs font-medium',
                        strengthConfig.color === 'success' ? 'text-green-600' :
                        strengthConfig.color === 'warning' ? 'text-yellow-600' :
                        strengthConfig.color === 'danger' ? 'text-red-600' : 'text-surface-500'
                      )}>
                        {strengthConfig.label}
                      </span>
                    </div>
                    <p className="text-xs text-surface-500">
                      Must be at least 8 characters with uppercase, lowercase, number, and special character
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Confirm New Password</label>
                <Input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  icon={
                    showConfirmPassword ? (
                      <EyeOff className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowConfirmPassword(false)} aria-hidden="true" />
                    ) : (
                      <Eye className="w-5 h-5 text-surface-400 cursor-pointer"
                        onClick={() => setShowConfirmPassword(true)} aria-hidden="true" />
                    )
                  }
                />
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                    Passwords do not match
                  </p>
                )}
                {confirmPassword && newPassword === confirmPassword && newPassword.length > 0 && (
                  <p className="mt-1 text-sm text-green-600 flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" aria-hidden="true" />
                    Passwords match
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-surface-200">
              <Button onClick={handleChangePassword} disabled={!currentPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword}>
                <Key className="w-4 h-4" aria-hidden="true" />
                Update Password
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Activity Tab */}
      {activeTab === 'activity' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { action: 'Verified QR pass', detail: 'Order #ORD-20241019-001 - Authorized', time: '2 hours ago', type: 'success' as const },
                { action: 'Verified QR pass', detail: 'Order #ORD-20241019-002 - Denied (Already Used)', time: '3 hours ago', type: 'warning' as const },
                { action: 'Verified QR pass', detail: 'Order #ORD-20241019-003 - Authorized', time: '5 hours ago', type: 'success' as const },
                { action: 'Device paired', detail: 'Handheld Scanner A (HANDHELD-001)', time: '1 day ago', type: 'info' as const },
                { action: 'Login', detail: 'Signed in from Chrome on Windows', time: '2 days ago', type: 'info' as const },
              ].map((activity, index) => (
                <ActivityItem key={index} {...activity} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ActivityItem({ action, detail, time, type }: { action: string; detail: string; time: string; type: 'success' | 'warning' | 'info' }) {
  const typeConfig = {
    success: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-100' },
    warning: { icon: AlertCircle, color: 'text-yellow-600', bg: 'bg-yellow-100' },
    info: { icon: Shield, color: 'text-primary-600', bg: 'bg-primary-100' },
  };

  const config = typeConfig[type];
  const Icon = config.icon;

  return (
    <div className="flex items-start gap-3 p-3 bg-surface-50 rounded-lg">
      <div className={clsx('w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0', config.bg)}>
        <Icon className={clsx('w-5 h-5', config.color)} aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-surface-900">{action}</p>
        <p className="text-sm text-surface-600">{detail}</p>
      </div>
      <span className="text-sm text-surface-400 whitespace-nowrap">{time}</span>
    </div>
  );
}