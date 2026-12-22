import { useAuth } from '../../contexts/AuthContext';
import { useCurrentUser } from '../../hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent, Input, Button, Badge, Switch } from '../../components/ui';
import { User, Mail, Phone, Calendar, Settings, Save, AlertCircle, CheckCircle, Store } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../contexts/ToastContext';
import { formatDate } from '../../utils/format';
import { clsx } from 'clsx';

export function CustomerProfilePage() {
  const { user, refreshUser } = useAuth();
  const { data: currentUserData, isLoading, isFetching, refetch } = useCurrentUser();
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  // Sync form with user data when it loads
  const userData = currentUserData?.user || user;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // API endpoint for updating profile would go here
      // For now, we'll simulate a save
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Refresh user data from server
      await refetch();
      setIsEditing(false);
      showToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your profile has been saved successfully.',
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Save Failed',
        message: 'Failed to update profile. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Initialize form when user data loads
  if (userData && !isLoading && !isFetching) {
    if (formData.first_name === '' && userData.first_name) {
      setFormData({
        first_name: userData.first_name || '',
        last_name: userData.last_name || '',
        phone: userData.phone || '',
        email: userData.email || '',
      });
    }
  }

  if (isLoading || isFetching) {
    return (
      <div className="animate-pulse space-y-6">
        <Card className="h-32" />
        <Card className="h-64" />
        <Card className="h-48" />
      </div>
    );
  }

  const roles = userData?.roles?.map((r: any) => r.name).join(', ') || 'CUSTOMER';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Profile</h1>
          <p className="text-surface-500 mt-1">Manage your personal information and account settings</p>
        </div>
        {isEditing ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={isSaving}>
              <Save className="w-4 h-4" aria-hidden="true" />
              Save Changes
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            <Settings className="w-4 h-4" aria-hidden="true" />
            Edit Profile
          </Button>
        )}
      </div>

      {/* Profile Card */}
      <Card padding="lg">
        <div className="flex items-start gap-6">
          <div className="w-24 h-24 rounded-2xl bg-primary-100 flex items-center justify-center flex-shrink-0">
            <User className="w-12 h-12 text-primary-600" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            {isEditing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="first_name" className="form-label">First Name</label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e) => handleChange('first_name', e.target.value)}
                    placeholder="First name"
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label htmlFor="last_name" className="form-label">Last Name</label>
                  <Input
                    id="last_name"
                    value={formData.last_name}
                    onChange={(e) => handleChange('last_name', e.target.value)}
                    placeholder="Last name"
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="form-label">Email</label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="Email"
                    disabled // Email typically shouldn't be editable without verification
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="form-label">Phone Number</label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    placeholder="Phone number"
                    disabled={!isEditing}
                  />
                </div>
              </div>
            ) : (
              <div>
                <h2 className="text-2xl font-bold text-surface-900">{userData?.first_name} {userData?.last_name}</h2>
                <p className="text-surface-500 mt-1">{userData?.email}</p>
                {userData?.phone && (
                  <p className="text-surface-500 mt-1 flex items-center gap-2">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    {userData.phone}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Role Badges */}
        <div className="mt-6 flex flex-wrap gap-2">
          {userData?.roles?.map((role: any) => (
            <Badge key={role.id} variant="primary" className="gap-1">
              {role.name}
            </Badge>
          ))}
        </div>
      </Card>

      {/* Account Information */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">User ID</p>
              <p className="font-mono text-sm text-surface-900 truncate">{userData?.id}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Roles</p>
              <p className="text-sm text-surface-900">{roles}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Member Since</p>
              <p className="text-sm text-surface-900">{userData?.created_at ? formatDate(userData.created_at) : 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Last Updated</p>
              <p className="text-sm text-surface-900">{userData?.updated_at ? formatDate(userData.updated_at) : 'N/A'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Store Information */}
      {userData?.store_id && (
        <Card padding="md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="w-5 h-5 text-primary-600" aria-hidden="true" />
              Store Assignment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                <Store className="w-5 h-5 text-green-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-surface-900">Demo Store</p>
                <p className="text-sm text-surface-500">Store ID: {userData.store_id}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Account Status */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-primary-600" aria-hidden="true" />
            Account Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-surface-900">Account Active</p>
              <p className="text-sm text-surface-500">Your account is in good standing</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={userData?.is_active ? 'success' : 'danger'}>
                {userData?.is_active ? (
                  <>
                    <CheckCircle className="w-3 h-3" aria-hidden="true" />
                    Active
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" aria-hidden="true" />
                    Inactive
                  </>
                )}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Demo Mode Notice */}
      <div className="bg-primary-50 border border-primary-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-primary-700 font-bold text-sm">!</span>
          </div>
          <div>
            <h3 className="font-medium text-primary-900">Demo Mode Active</h3>
            <p className="text-sm text-primary-700 mt-1">
              This is a demonstration version. Profile changes are simulated and not persisted to the backend.
              In production, profile updates would require email verification for sensitive changes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}