import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Switch, Tabs, TabList, Tab, TabPanel, Textarea, Label } from '../../components/ui';
import {
  Store, User, Bell, Shield, CreditCard, Printer,
  Globe, Palette, Key, Save, Loader2, Check, AlertTriangle,
  Building2, MapPin, Phone, Mail, Clock, Wifi, Barcode,
  DollarSign, Truck, Package, Settings as SettingsIcon,
  Smartphone
} from 'lucide-react';
import { clsx } from 'clsx';
import { useUpdateStoreSettings, useStore } from '../../hooks/useApi';

export function SettingsPage() {
  const { showToast } = useToast();
  const { storeId } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('general');
  const [isSaving, setIsSaving] = useState(false);
  const [savedTab, setSavedTab] = useState<string | null>(null);

  // Fetch current store data
  const { data: storeData, isLoading: storeLoading } = useStore(storeId || '');

  const { mutate: updateStoreSettings, isPending: isUpdating } = useUpdateStoreSettings(storeId || '');

  // Form states - initialized with defaults, will be populated from API
  const [generalSettings, setGeneralSettings] = useState({
    storeName: '',
    storeCode: '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    language: 'en',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '24h',
  });

  const [storeSettings, setStoreSettings] = useState({
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    openingTime: '08:00',
    closingTime: '22:00',
    isOpenSundays: true,
    isOpenHolidays: false,
  });

  // Populate form from store data when loaded
  useEffect(() => {
    if (storeData) {
      setGeneralSettings(prev => ({
        ...prev,
        storeName: storeData.name || '',
        storeCode: storeData.code || '',
        timezone: storeData.timezone || 'Asia/Kolkata',
        currency: storeData.currency || 'INR',
      }));
      setStoreSettings(prev => ({
        ...prev,
        address: storeData.address || '',
        city: storeData.city || '',
        state: storeData.state || '',
        postalCode: storeData.postal_code || '',
        country: storeData.country || 'India',
        phone: storeData.phone || '',
        email: storeData.email || '',
      }));
    }
  }, [storeData]);

  const [notificationSettings, setNotificationSettings] = useState({
    emailOrders: true,
    emailLowStock: true,
    emailPaymentFailures: true,
    emailDailySummary: false,
    smsOrders: false,
    smsLowStock: true,
    smsPaymentFailures: true,
    pushOrders: true,
    pushLowStock: true,
    pushPaymentFailures: true,
    lowStockThreshold: 10,
    dailySummaryTime: '09:00',
  });

  const [paymentSettings, setPaymentSettings] = useState({
    acceptCash: true,
    acceptCard: true,
    acceptUPI: true,
    acceptNetBanking: true,
    acceptWallet: true,
    defaultPaymentProvider: 'razorpay',
    upiId: 'quickcart@upi',
    cardSurcharge: 0,
    minCardAmount: 100,
    refundPolicyDays: 7,
    autoRefundFailed: true,
  });

  const [receiptSettings, setReceiptSettings] = useState({
    printReceipts: true,
    emailReceipts: true,
    smsReceipts: false,
    showGSTIN: true,
    showPAN: true,
    showTerms: true,
    footerText: 'Thank you for shopping at QuickCart!',
    logoUrl: '',
    headerText: 'QuickCart - Smart Shopping',
    copies: 1,
    paperSize: '80mm',
  });

  const [integrationSettings, setIntegrationSettings] = useState({
    posEnabled: true,
    posApiKey: '',
    inventorySync: true,
    inventorySyncInterval: 15,
    barcodeScannerEnabled: true,
    barcodeFormat: 'EAN13',
    loyaltyEnabled: true,
    loyaltyApiKey: '',
    analyticsEnabled: true,
    analyticsTrackingId: '',
  });

  const [securitySettings, setSecuritySettings] = useState({
    requirePinForRefund: true,
    requirePinForVoid: true,
    sessionTimeout: 30,
    maxLoginAttempts: 5,
    lockoutDuration: 15,
    passwordMinLength: 8,
    passwordRequireSpecial: true,
    twoFactorEnabled: false,
    auditLogRetention: 365,
    apiRateLimit: 1000,
  });

  const handleSave = async (tab: string) => {
    setIsSaving(true);
    setSavedTab(tab);

    try {
      const updateData: any = {};

      if (tab === 'general') {
        updateData.name = generalSettings.storeName;
        updateData.timezone = generalSettings.timezone;
        updateData.currency = generalSettings.currency;
        updateData.settings = {
          ...(storeData?.settings || {}),
          language: generalSettings.language,
          dateFormat: generalSettings.dateFormat,
          timeFormat: generalSettings.timeFormat,
        };
      } else if (tab === 'store') {
        updateData.address = storeSettings.address;
        updateData.city = storeSettings.city;
        updateData.state = storeSettings.state;
        updateData.postal_code = storeSettings.postalCode;
        updateData.country = storeSettings.country;
        updateData.phone = storeSettings.phone;
        updateData.email = storeSettings.email;
      } else if (tab === 'notifications') {
        updateData.settings = {
          ...(storeData?.settings || {}),
          notifications: {
            email: {
              orders: notificationSettings.emailOrders,
              lowStock: notificationSettings.emailLowStock,
              paymentFailures: notificationSettings.emailPaymentFailures,
              dailySummary: notificationSettings.emailDailySummary,
            },
            sms: {
              orders: notificationSettings.smsOrders,
              lowStock: notificationSettings.smsLowStock,
              paymentFailures: notificationSettings.smsPaymentFailures,
            },
            push: {
              orders: notificationSettings.pushOrders,
              lowStock: notificationSettings.pushLowStock,
              paymentFailures: notificationSettings.pushPaymentFailures,
            },
            lowStockThreshold: notificationSettings.lowStockThreshold,
            dailySummaryTime: notificationSettings.dailySummaryTime,
          },
        };
      } else if (tab === 'payment') {
        updateData.settings = {
          ...(storeData?.settings || {}),
          payment: {
            acceptCash: paymentSettings.acceptCash,
            acceptCard: paymentSettings.acceptCard,
            acceptUPI: paymentSettings.acceptUPI,
            acceptNetBanking: paymentSettings.acceptNetBanking,
            acceptWallet: paymentSettings.acceptWallet,
            defaultPaymentProvider: paymentSettings.defaultPaymentProvider,
            upiId: paymentSettings.upiId,
            cardSurcharge: paymentSettings.cardSurcharge,
            minCardAmount: paymentSettings.minCardAmount,
            refundPolicyDays: paymentSettings.refundPolicyDays,
            autoRefundFailed: paymentSettings.autoRefundFailed,
          },
        };
      } else if (tab === 'receipt') {
        updateData.settings = {
          ...(storeData?.settings || {}),
          receipt: {
            printReceipts: receiptSettings.printReceipts,
            emailReceipts: receiptSettings.emailReceipts,
            smsReceipts: receiptSettings.smsReceipts,
            showGSTIN: receiptSettings.showGSTIN,
            showPAN: receiptSettings.showPAN,
            showTerms: receiptSettings.showTerms,
            footerText: receiptSettings.footerText,
            logoUrl: receiptSettings.logoUrl,
            headerText: receiptSettings.headerText,
            copies: receiptSettings.copies,
            paperSize: receiptSettings.paperSize,
          },
        };
      } else if (tab === 'integrations') {
        updateData.settings = {
          ...(storeData?.settings || {}),
          integrations: {
            pos: {
              enabled: integrationSettings.posEnabled,
              apiKey: integrationSettings.posApiKey,
              inventorySync: integrationSettings.inventorySync,
              inventorySyncInterval: integrationSettings.inventorySyncInterval,
            },
            barcodeScanner: {
              enabled: integrationSettings.barcodeScannerEnabled,
              format: integrationSettings.barcodeFormat,
            },
            loyalty: {
              enabled: integrationSettings.loyaltyEnabled,
              apiKey: integrationSettings.loyaltyApiKey,
            },
            analytics: {
              enabled: integrationSettings.analyticsEnabled,
              trackingId: integrationSettings.analyticsTrackingId,
            },
          },
        };
      } else if (tab === 'security') {
        updateData.settings = {
          ...(storeData?.settings || {}),
          security: {
            requirePinForRefund: securitySettings.requirePinForRefund,
            requirePinForVoid: securitySettings.requirePinForVoid,
            sessionTimeout: securitySettings.sessionTimeout,
            maxLoginAttempts: securitySettings.maxLoginAttempts,
            lockoutDuration: securitySettings.lockoutDuration,
            passwordMinLength: securitySettings.passwordMinLength,
            passwordRequireSpecial: securitySettings.passwordRequireSpecial,
            twoFactorEnabled: securitySettings.twoFactorEnabled,
            auditLogRetention: securitySettings.auditLogRetention,
            apiRateLimit: securitySettings.apiRateLimit,
          },
        };
      }

      await updateStoreSettings(updateData);
      showToast({ type: 'success', title: 'Settings Saved', message: `${tab.charAt(0).toUpperCase() + tab.slice(1)} settings have been updated` });
    } catch (error: any) {
      showToast({ type: 'error', title: 'Save Failed', message: error.message || 'Failed to save settings' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setSavedTab(null), 3000);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: SettingsIcon },
    { id: 'store', label: 'Store Info', icon: Building2 },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'payment', label: 'Payment', icon: CreditCard },
    { id: 'receipt', label: 'Receipt', icon: Printer },
    { id: 'integrations', label: 'Integrations', icon: Wifi },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <SettingsIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Store Settings
          </h1>
          <p className="text-surface-500">Configure store preferences, notifications, and integrations</p>
        </div>
        <Button onClick={() => handleSave(activeTab)} disabled={isSaving || isUpdating} className="lg:hidden">
          <Save className="w-4 h-4" aria-hidden="true" />
          {isSaving || isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={setActiveTab} className="space-y-4">
        <TabList className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2" role="tablist">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <Tab key={tab.id} value={tab.id} className="flex items-center gap-2 px-4 py-3">
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{tab.label}</span>
              </Tab>
            );
          })}
        </TabList>

        <div className="lg:sticky lg:top-8">
          <Button
            onClick={() => handleSave(activeTab)}
            disabled={isSaving || isUpdating}
            className="w-full lg:w-auto"
            size="lg"
          >
            {savedTab === activeTab && (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Saved!
              </>
            )}
            {isSaving || isUpdating && activeTab !== savedTab && (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            )}
            {!isSaving && savedTab !== activeTab && (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                Save Changes
              </>
            )}
          </Button>
        </div>

        <TabPanel value="general" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-surface-600" aria-hidden="true" />
                General Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <Label>Store Name</Label>
                  <Input
                    value={generalSettings.storeName}
                    onChange={e => setGeneralSettings({ ...generalSettings, storeName: e.target.value })}
                    placeholder="QuickCart Main Store"
                  />
                </div>
                <div>
                  <Label>Store Code</Label>
                  <Input
                    value={generalSettings.storeCode}
                    onChange={e => setGeneralSettings({ ...generalSettings, storeCode: e.target.value })}
                    placeholder="QC001"
                  />
                </div>
                <div>
                  <Label>Timezone</Label>
                  <Select
                    value={generalSettings.timezone}
                    onChange={e => setGeneralSettings({ ...generalSettings, timezone: e.target.value })}
                  >
                    <SelectOption value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</SelectOption>
                    <SelectOption value="Asia/Dubai">Asia/Dubai (UTC+4:00)</SelectOption>
                    <SelectOption value="Asia/Singapore">Asia/Singapore (UTC+8:00)</SelectOption>
                    <SelectOption value="UTC">UTC</SelectOption>
                  </Select>
                </div>
                <div>
                  <Label>Currency</Label>
                  <Select
                    value={generalSettings.currency}
                    onChange={e => setGeneralSettings({ ...generalSettings, currency: e.target.value })}
                  >
                    <SelectOption value="INR">INR - Indian Rupee (₹)</SelectOption>
                    <SelectOption value="USD">USD - US Dollar ($)</SelectOption>
                    <SelectOption value="EUR">EUR - Euro (€)</SelectOption>
                    <SelectOption value="GBP">GBP - British Pound (£)</SelectOption>
                  </Select>
                </div>
                <div>
                  <Label>Language</Label>
                  <Select
                    value={generalSettings.language}
                    onChange={e => setGeneralSettings({ ...generalSettings, language: e.target.value })}
                  >
                    <SelectOption value="en">English</SelectOption>
                    <SelectOption value="hi">Hindi</SelectOption>
                    <SelectOption value="ta">Tamil</SelectOption>
                    <SelectOption value="te">Telugu</SelectOption>
                    <SelectOption value="mr">Marathi</SelectOption>
                  </Select>
                </div>
                <div>
                  <Label>Date Format</Label>
                  <Select
                    value={generalSettings.dateFormat}
                    onChange={e => setGeneralSettings({ ...generalSettings, dateFormat: e.target.value })}
                  >
                    <SelectOption value="DD/MM/YYYY">DD/MM/YYYY</SelectOption>
                    <SelectOption value="MM/DD/YYYY">MM/DD/YYYY</SelectOption>
                    <SelectOption value="YYYY-MM-DD">YYYY-MM-DD</SelectOption>
                  </Select>
                </div>
                <div>
                  <Label>Time Format</Label>
                  <Select
                    value={generalSettings.timeFormat}
                    onChange={e => setGeneralSettings({ ...generalSettings, timeFormat: e.target.value })}
                  >
                    <SelectOption value="24h">24 Hour (14:30)</SelectOption>
                    <SelectOption value="12h">12 Hour (2:30 PM)</SelectOption>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="store" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Store Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="sm:col-span-2">
                  <Label>Store Address</Label>
                  <Textarea
                    value={storeSettings.address}
                    onChange={e => setStoreSettings({ ...storeSettings, address: e.target.value })}
                    rows={2}
                    placeholder="123 Main Street, Area"
                  />
                </div>
                <div>
                  <Label>City</Label>
                  <Input
                    value={storeSettings.city}
                    onChange={e => setStoreSettings({ ...storeSettings, city: e.target.value })}
                    placeholder="Mumbai"
                  />
                </div>
                <div>
                  <Label>State</Label>
                  <Input
                    value={storeSettings.state}
                    onChange={e => setStoreSettings({ ...storeSettings, state: e.target.value })}
                    placeholder="Maharashtra"
                  />
                </div>
                <div>
                  <Label>Postal Code</Label>
                  <Input
                    value={storeSettings.postalCode}
                    onChange={e => setStoreSettings({ ...storeSettings, postalCode: e.target.value })}
                    placeholder="400058"
                  />
                </div>
                <div>
                  <Label>Country</Label>
                  <Select
                    value={storeSettings.country}
                    onChange={e => setStoreSettings({ ...storeSettings, country: e.target.value })}
                  >
                    <SelectOption value="India">India</SelectOption>
                    <SelectOption value="United Arab Emirates">United Arab Emirates</SelectOption>
                    <SelectOption value="Singapore">Singapore</SelectOption>
                  </Select>
                </div>
                <div>
                  <Label>Phone Number</Label>
                  <Input
                    value={storeSettings.phone}
                    onChange={e => setStoreSettings({ ...storeSettings, phone: e.target.value })}
                    placeholder="+91 22 1234 5678"
                    icon={<Phone className="w-5 h-5 text-surface-400" />}
                  />
                </div>
                <div>
                  <Label>Email Address</Label>
                  <Input
                    type="email"
                    value={storeSettings.email}
                    onChange={e => setStoreSettings({ ...storeSettings, email: e.target.value })}
                    placeholder="mainstore@quickcart.com"
                    icon={<Mail className="w-5 h-5 text-surface-400" />}
                  />
                </div>
                <div>
                  <Label>GSTIN</Label>
                  <Input
                    value={storeSettings.gstin}
                    onChange={e => setStoreSettings({ ...storeSettings, gstin: e.target.value })}
                    placeholder="27ABCDE1234F1Z5"
                  />
                </div>
                <div>
                  <Label>PAN</Label>
                  <Input
                    value={storeSettings.pan}
                    onChange={e => setStoreSettings({ ...storeSettings, pan: e.target.value })}
                    placeholder="ABCDE1234F"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Operating Hours</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div>
                    <Label>Opening Time</Label>
                    <Input
                      type="time"
                      value={storeSettings.openingTime}
                      onChange={e => setStoreSettings({ ...storeSettings, openingTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Closing Time</Label>
                    <Input
                      type="time"
                      value={storeSettings.closingTime}
                      onChange={e => setStoreSettings({ ...storeSettings, closingTime: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Open on Sundays</Label>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={storeSettings.isOpenSundays}
                          onChange={checked => setStoreSettings({ ...storeSettings, isOpenSundays: checked })}
                        />
                        <span className="text-sm text-surface-600">Yes, open on Sundays</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Open on Holidays</Label>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={storeSettings.isOpenHolidays}
                          onChange={checked => setStoreSettings({ ...storeSettings, isOpenHolidays: checked })}
                        />
                        <span className="text-sm text-surface-600">Yes, open on holidays</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="notifications" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-surface-900 mb-4">Email Notifications</h4>
                <div className="space-y-3">
                  <NotificationToggle
                    label="New Orders"
                    description="Receive email when a new order is placed"
                    checked={notificationSettings.emailOrders}
                    onChange={checked => setNotificationSettings({ ...notificationSettings, emailOrders: checked })}
                  />
                  <NotificationToggle
                    label="Low Stock Alerts"
                    description="Get notified when inventory falls below threshold"
                    checked={notificationSettings.emailLowStock}
                    onChange={checked => setNotificationSettings({ ...notificationSettings, emailLowStock: checked })}
                  />
                  <NotificationToggle
                    label="Payment Failures"
                    description="Alert when customer payment fails"
                    checked={notificationSettings.emailPaymentFailures}
                    onChange={checked => setNotificationSettings({ ...notificationSettings, emailPaymentFailures: checked })}
                  />
                  <NotificationToggle
                    label="Daily Summary"
                    description="Receive end-of-day sales summary"
                    checked={notificationSettings.emailDailySummary}
                    onChange={checked => setNotificationSettings({ ...notificationSettings, emailDailySummary: checked })}
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">SMS Notifications</h4>
                <div className="space-y-3">
                  <NotificationToggle label="New Orders" checked={notificationSettings.smsOrders} onChange={checked => setNotificationSettings({ ...notificationSettings, smsOrders: checked })} />
                  <NotificationToggle label="Low Stock Alerts" checked={notificationSettings.smsLowStock} onChange={checked => setNotificationSettings({ ...notificationSettings, smsLowStock: checked })} />
                  <NotificationToggle label="Payment Failures" checked={notificationSettings.smsPaymentFailures} onChange={checked => setNotificationSettings({ ...notificationSettings, smsPaymentFailures: checked })} />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Push Notifications</h4>
                <div className="space-y-3">
                  <NotificationToggle label="New Orders" checked={notificationSettings.pushOrders} onChange={checked => setNotificationSettings({ ...notificationSettings, pushOrders: checked })} />
                  <NotificationToggle label="Low Stock Alerts" checked={notificationSettings.pushLowStock} onChange={checked => setNotificationSettings({ ...notificationSettings, pushLowStock: checked })} />
                  <NotificationToggle label="Payment Failures" checked={notificationSettings.pushPaymentFailures} onChange={checked => setNotificationSettings({ ...notificationSettings, pushPaymentFailures: checked })} />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Thresholds & Timing</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <Label>Low Stock Threshold</Label>
                    <Input
                      type="number"
                      value={notificationSettings.lowStockThreshold}
                      onChange={e => setNotificationSettings({ ...notificationSettings, lowStockThreshold: parseInt(e.target.value) })}
                      min={1}
                      max={100}
                    />
                  </div>
                  <div>
                    <Label>Daily Summary Time</Label>
                    <Input
                      type="time"
                      value={notificationSettings.dailySummaryTime}
                      onChange={e => setNotificationSettings({ ...notificationSettings, dailySummaryTime: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="payment" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Payment Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-surface-900 mb-4">Accepted Payment Methods</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <PaymentMethodToggle
                    label="Cash"
                    icon={<DollarSign className="w-5 h-5 text-primary-600" />}
                    checked={paymentSettings.acceptCash}
                    onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, acceptCash: checked })}
                  />
                  <PaymentMethodToggle
                    label="Credit/Debit Card"
                    icon={<CreditCard className="w-5 h-5 text-primary-600" />}
                    checked={paymentSettings.acceptCard}
                    onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, acceptCard: checked })}
                  />
                  <PaymentMethodToggle
                    label="UPI"
                    icon={<Smartphone className="w-5 h-5 text-primary-600" />}
                    checked={paymentSettings.acceptUPI}
                    onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, acceptUPI: checked })}
                  />
                  <PaymentMethodToggle
                    label="Net Banking"
                    icon={<Building2 className="w-5 h-5 text-primary-600" />}
                    checked={paymentSettings.acceptNetBanking}
                    onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, acceptNetBanking: checked })}
                  />
                  <PaymentMethodToggle
                    label="Digital Wallet"
                    icon={<Package className="w-5 h-5 text-primary-600" />}
                    checked={paymentSettings.acceptWallet}
                    onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, acceptWallet: checked })}
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Payment Configuration</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <Label>Default Payment Provider</Label>
                    <Select
                      value={paymentSettings.defaultPaymentProvider}
                      onChange={e => setPaymentSettings({ ...paymentSettings, defaultPaymentProvider: e.target.value })}
                    >
                      <SelectOption value="razorpay">Razorpay</SelectOption>
                      <SelectOption value="stripe">Stripe</SelectOption>
                      <SelectOption value="phonepe">PhonePe</SelectOption>
                      <SelectOption value="paytm">Paytm</SelectOption>
                      <SelectOption value="cashfree">Cashfree</SelectOption>
                    </Select>
                  </div>
                  <div>
                    <Label>UPI ID</Label>
                    <Input
                      value={paymentSettings.upiId}
                      onChange={e => setPaymentSettings({ ...paymentSettings, upiId: e.target.value })}
                      placeholder="quickcart@upi"
                    />
                  </div>
                  <div>
                    <Label>Card Surcharge (%)</Label>
                    <Input
                      type="number"
                      value={paymentSettings.cardSurcharge}
                      onChange={e => setPaymentSettings({ ...paymentSettings, cardSurcharge: parseFloat(e.target.value) })}
                      min={0}
                      max={10}
                      step={0.1}
                    />
                  </div>
                  <div>
                    <Label>Minimum Card Amount (₹)</Label>
                    <Input
                      type="number"
                      value={paymentSettings.minCardAmount}
                      onChange={e => setPaymentSettings({ ...paymentSettings, minCardAmount: parseInt(e.target.value) })}
                      min={0}
                      step={10}
                    />
                  </div>
                  <div>
                    <Label>Refund Policy (Days)</Label>
                    <Input
                      type="number"
                      value={paymentSettings.refundPolicyDays}
                      onChange={e => setPaymentSettings({ ...paymentSettings, refundPolicyDays: parseInt(e.target.value) })}
                      min={1}
                      max={90}
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Auto Refund Failed Payments</Label>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={paymentSettings.autoRefundFailed}
                          onChange={(checked: boolean) => setPaymentSettings({ ...paymentSettings, autoRefundFailed: checked })}
                        />
                        <span className="text-sm text-surface-600">Automatically refund failed transactions</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="receipt" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Receipt Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-surface-900 mb-4">Receipt Delivery</h4>
                <div className="space-y-3">
                  <NotificationToggle
                    label="Print Receipts"
                    description="Automatically print receipt after payment"
                    checked={receiptSettings.printReceipts}
                    onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, printReceipts: checked })}
                  />
                  <NotificationToggle
                    label="Email Receipts"
                    description="Send digital receipt to customer email"
                    checked={receiptSettings.emailReceipts}
                    onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, emailReceipts: checked })}
                  />
                  <NotificationToggle
                    label="SMS Receipts"
                    description="Send receipt link via SMS"
                    checked={receiptSettings.smsReceipts}
                    onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, smsReceipts: checked })}
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Receipt Content</h4>
                <div className="space-y-3">
                  <NotificationToggle label="Show GSTIN" checked={receiptSettings.showGSTIN} onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, showGSTIN: checked })} />
                  <NotificationToggle label="Show PAN" checked={receiptSettings.showPAN} onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, showPAN: checked })} />
                  <NotificationToggle label="Show Terms & Conditions" checked={receiptSettings.showTerms} onChange={(checked: boolean) => setReceiptSettings({ ...receiptSettings, showTerms: checked })} />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Customization</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <Label>Header Text</Label>
                    <Input
                      value={receiptSettings.headerText}
                      onChange={e => setReceiptSettings({ ...receiptSettings, headerText: e.target.value })}
                      placeholder="QuickCart - Smart Shopping"
                    />
                  </div>
                  <div>
                    <Label>Footer Text</Label>
                    <Input
                      value={receiptSettings.footerText}
                      onChange={e => setReceiptSettings({ ...receiptSettings, footerText: e.target.value })}
                      placeholder="Thank you for shopping at QuickCart!"
                    />
                  </div>
                  <div>
                    <Label>Logo URL</Label>
                    <Input
                      value={receiptSettings.logoUrl}
                      onChange={e => setReceiptSettings({ ...receiptSettings, logoUrl: e.target.value })}
                      placeholder="https://example.com/logo.png"
                    />
                  </div>
                  <div>
                    <Label>Copies to Print</Label>
                    <Input
                      type="number"
                      value={receiptSettings.copies}
                      onChange={e => setReceiptSettings({ ...receiptSettings, copies: parseInt(e.target.value) })}
                      min={1}
                      max={5}
                    />
                  </div>
                  <div>
                    <Label>Paper Size</Label>
                    <Select
                      value={receiptSettings.paperSize}
                      onChange={e => setReceiptSettings({ ...receiptSettings, paperSize: e.target.value })}
                    >
                      <SelectOption value="80mm">80mm (Standard Thermal)</SelectOption>
                      <SelectOption value="58mm">58mm (Compact)</SelectOption>
                      <SelectOption value="A4">A4 (Full Page)</SelectOption>
                    </Select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="integrations" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Integrations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-surface-900 mb-4">POS System</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Enable POS Integration</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={integrationSettings.posEnabled} onChange={checked => setIntegrationSettings({ ...integrationSettings, posEnabled: checked })} />
                        <span className="text-sm text-surface-600">Connect with POS system</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label>POS API Key</Label>
                    <Input
                      type="password"
                      value={integrationSettings.posApiKey}
                      onChange={e => setIntegrationSettings({ ...integrationSettings, posApiKey: e.target.value })}
                      placeholder="pk_test_••••••••••••••••"
                      icon={<Key className="w-5 h-5 text-surface-400" />}
                    />
                  </div>
                  <div>
                    <Label>Sync Interval (min)</Label>
                    <Input
                      type="number"
                      value={integrationSettings.inventorySyncInterval}
                      onChange={e => setIntegrationSettings({ ...integrationSettings, inventorySyncInterval: parseInt(e.target.value) })}
                      min={5}
                      max={1440}
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Auto Sync Inventory</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={integrationSettings.inventorySync} onChange={checked => setIntegrationSettings({ ...integrationSettings, inventorySync: checked })} />
                        <span className="text-sm text-surface-600">Sync inventory automatically</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Barcode Scanner</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Enable Barcode Scanner</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={integrationSettings.barcodeScannerEnabled} onChange={checked => setIntegrationSettings({ ...integrationSettings, barcodeScannerEnabled: checked })} />
                        <span className="text-sm text-surface-600">Allow camera-based scanning</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label>Default Barcode Format</Label>
                    <Select
                      value={integrationSettings.barcodeFormat}
                      onChange={e => setIntegrationSettings({ ...integrationSettings, barcodeFormat: e.target.value })}
                    >
                      <SelectOption value="EAN13">EAN-13</SelectOption>
                      <SelectOption value="UPC-A">UPC-A</SelectOption>
                      <SelectOption value="EAN8">EAN-8</SelectOption>
                      <SelectOption value="CODE128">Code 128</SelectOption>
                      <SelectOption value="QR">QR Code</SelectOption>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Loyalty Program</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Enable Loyalty Program</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={integrationSettings.loyaltyEnabled} onChange={(checked: boolean) => setIntegrationSettings({ ...integrationSettings, loyaltyEnabled: checked })} />
                        <span className="text-sm text-surface-600">Customer loyalty integration</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label>Loyalty API Key</Label>
                    <Input
                      type="password"
                      value={integrationSettings.loyaltyApiKey}
                      onChange={e => setIntegrationSettings({ ...integrationSettings, loyaltyApiKey: e.target.value })}
                      placeholder="sk_test_••••••••••••••••"
                      icon={<Key className="w-5 h-5 text-surface-400" />}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Analytics</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Enable Analytics</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={integrationSettings.analyticsEnabled} onChange={(checked: boolean) => setIntegrationSettings({ ...integrationSettings, analyticsEnabled: checked })} />
                        <span className="text-sm text-surface-600">Track store analytics</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label>Tracking ID</Label>
                    <Input
                      value={integrationSettings.analyticsTrackingId}
                      onChange={e => setIntegrationSettings({ ...integrationSettings, analyticsTrackingId: e.target.value })}
                      placeholder="GA-•••••••••"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="security" className="space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Security Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold text-surface-900 mb-4">PIN Protection</h4>
                <div className="space-y-3">
                  <NotificationToggle
                    label="Require PIN for Refunds"
                    description="Staff must enter PIN to process refunds"
                    checked={securitySettings.requirePinForRefund}
                    onChange={(checked: boolean) => setSecuritySettings({ ...securitySettings, requirePinForRefund: checked })}
                  />
                  <NotificationToggle
                    label="Require PIN for Void"
                    description="Staff must enter PIN to void transactions"
                    checked={securitySettings.requirePinForVoid}
                    onChange={(checked: boolean) => setSecuritySettings({ ...securitySettings, requirePinForVoid: checked })}
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Session & Login Security</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <Label>Session Timeout (minutes)</Label>
                    <Input
                      type="number"
                      value={securitySettings.sessionTimeout}
                      onChange={e => setSecuritySettings({ ...securitySettings, sessionTimeout: parseInt(e.target.value) })}
                      min={5}
                      max={480}
                    />
                  </div>
                  <div>
                    <Label>Max Login Attempts</Label>
                    <Input
                      type="number"
                      value={securitySettings.maxLoginAttempts}
                      onChange={e => setSecuritySettings({ ...securitySettings, maxLoginAttempts: parseInt(e.target.value) })}
                      min={3}
                      max={10}
                    />
                  </div>
                  <div>
                    <Label>Lockout Duration (minutes)</Label>
                    <Input
                      type="number"
                      value={securitySettings.lockoutDuration}
                      onChange={e => setSecuritySettings({ ...securitySettings, lockoutDuration: parseInt(e.target.value) })}
                      min={5}
                      max={60}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Password Policy</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <Label>Minimum Password Length</Label>
                    <Input
                      type="number"
                      value={securitySettings.passwordMinLength}
                      onChange={e => setSecuritySettings({ ...securitySettings, passwordMinLength: parseInt(e.target.value) })}
                      min={6}
                      max={32}
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <Label>Require Special Characters</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={securitySettings.passwordRequireSpecial} onChange={(checked: boolean) => setSecuritySettings({ ...securitySettings, passwordRequireSpecial: checked })} />
                        <span className="text-sm text-surface-600">Must include special characters</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Two-Factor Authentication</h4>
                <div className="flex items-center gap-2">
                  <Switch checked={securitySettings.twoFactorEnabled} onChange={(checked: boolean) => setSecuritySettings({ ...securitySettings, twoFactorEnabled: checked })} />
                  <div>
                    <p className="font-medium text-surface-900">Enable 2FA for staff accounts</p>
                    <p className="text-sm text-surface-500">Requires authenticator app for login</p>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-surface-200">
                <h4 className="font-semibold text-surface-900 mb-4">Data Retention & API</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <Label>Audit Log Retention (days)</Label>
                    <Input
                      type="number"
                      value={securitySettings.auditLogRetention}
                      onChange={e => setSecuritySettings({ ...securitySettings, auditLogRetention: parseInt(e.target.value) })}
                      min={30}
                      max={2555}
                    />
                  </div>
                  <div>
                    <Label>API Rate Limit (req/min)</Label>
                    <Input
                      type="number"
                      value={securitySettings.apiRateLimit}
                      onChange={e => setSecuritySettings({ ...securitySettings, apiRateLimit: parseInt(e.target.value) })}
                      min={100}
                      max={10000}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function NotificationToggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
      <div className="flex-1">
        <p className="font-medium text-surface-900">{label}</p>
        {description && <p className="text-sm text-surface-500">{description}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function PaymentMethodToggle({ label, icon: Icon, checked, onChange }: any) {
  return (
    <div className="flex items-center justify-between p-4 border border-surface-200 rounded-lg hover:border-primary-300 transition-colors">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
          <Icon className="w-5 h-5 text-primary-600" aria-hidden="true" />
        </div>
        <p className="font-medium text-surface-900">{label}</p>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}