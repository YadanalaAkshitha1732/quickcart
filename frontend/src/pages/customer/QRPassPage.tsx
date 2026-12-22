import { useState, useEffect } from 'react';
import { useGetOrCreateCheckoutPass, useOrder, useGetCheckoutPassToken } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge } from '../../components/ui';
import { QrCode, Clock, AlertCircle, CheckCircle, Download, Shield, X, Copy, Check } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatDateTime, formatCurrency, getISTNow } from '../../utils/format';

type BadgeVariant = 'success' | 'warning' | 'info' | 'danger' | 'default' | 'gray';

const statusColorMap: Record<string, BadgeVariant> = {
  success: 'success',
  warning: 'warning',
  default: 'default',
  danger: 'danger',
  gray: 'gray',
};

export function QRPassPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { orderId } = useParams<{ orderId: string }>();

  const { data: checkoutPass, isLoading: passLoading, refetch: refetchPass } = useGetOrCreateCheckoutPass(orderId!);
  const { data: order, isLoading: orderLoading } = useOrder(orderId!);

  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);

  const getTokenMutation = useGetCheckoutPassToken();

  // Countdown timer
  useEffect(() => {
    if (!checkoutPass?.expires_at) return;

    const updateCountdown = () => {
      const now = getISTNow();
      const expiry = new Date(checkoutPass.expires_at);
      const diff = expiry.getTime() - now.getTime();

      if (diff <= 0) {
        setCountdown('Expired');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdown(`${hours}h ${minutes}m ${seconds}s`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [checkoutPass?.expires_at]);

  // Copy token to clipboard - fetches token securely from backend
  const handleCopyToken = async () => {
    if (!orderId) return;
    setTokenLoading(true);
    try {
      const response = await getTokenMutation.mutateAsync(orderId);
      const token = response.token;
      if (!token) {
        showToast({ type: 'error', title: 'Failed', message: 'Token not found in response' });
        return;
      }
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showToast({ type: 'success', title: 'Copied!', message: 'QR token copied to clipboard' });
    } catch (error: any) {
      const status = error?.response?.status;
      const detail = error?.response?.data?.detail;
      if (status === 400 || status === 422) {
        showToast({ type: 'warning', title: 'Token Not Available', message: detail || 'The checkout token is only available for passes created after encryption was added.' });
      } else if (status === 404) {
        showToast({ type: 'error', title: 'Not Found', message: 'Checkout pass not found' });
      } else if (status === 403) {
        showToast({ type: 'error', title: 'Access Denied', message: 'You do not have permission to access this token' });
      } else {
        showToast({ type: 'error', title: 'Failed', message: 'Could not copy token to clipboard' });
      }
    } finally {
      setTokenLoading(false);
    }
  };

  // Download QR code as image using the backend-provided base64 PNG data URL
  const handleDownloadQR = () => {
    if (!checkoutPass?.qr_code_url) {
      showToast({ type: 'error', title: 'Failed', message: 'QR code not available for download' });
      return;
    }
    try {
      const link = document.createElement('a');
      link.href = checkoutPass.qr_code_url;
      link.download = `quickcart-qr-pass-${order?.order_number || orderId}.png`;
      link.click();
      showToast({ type: 'success', title: 'Downloaded', message: 'QR code saved as PNG' });
    } catch {
      showToast({ type: 'error', title: 'Failed', message: 'Could not download QR code' });
    }
  };

  if (passLoading || orderLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-600">Loading QR pass...</p>
        </div>
      </div>
    );
  }

  if (!checkoutPass || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-surface-900 mb-2">QR Pass Not Found</h2>
          <p className="text-surface-500 mb-4">Unable to load checkout pass details.</p>
          <Button onClick={() => navigate('/customer/orders')}>Back to Orders</Button>
        </div>
      </div>
    );
  }

  const isActive = checkoutPass.status === 'active';
  const isUsed = checkoutPass.status === 'used';
  const isExpired = checkoutPass.status === 'expired';
  const isRevoked = checkoutPass.status === 'revoked';

  const getStatusConfig = () => {
    if (isActive) return { label: 'Active', color: 'success' as BadgeVariant, icon: CheckCircle, bg: 'bg-green-100', text: 'text-green-600' };
    if (isUsed) return { label: 'Used', color: 'default' as BadgeVariant, icon: CheckCircle, bg: 'bg-blue-100', text: 'text-blue-600' };
    if (isExpired) return { label: 'Expired', color: 'warning' as BadgeVariant, icon: Clock, bg: 'bg-yellow-100', text: 'text-yellow-600' };
    if (isRevoked) return { label: 'Revoked', color: 'danger' as BadgeVariant, icon: X, bg: 'bg-red-100', text: 'text-red-600' };
    return { label: checkoutPass.status, color: 'default' as BadgeVariant, icon: AlertCircle, bg: 'bg-surface-100', text: 'text-surface-600' };
  };

  const statusConfig = getStatusConfig();
  const StatusIcon = statusConfig.icon;

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-xl mx-auto py-12 px-4 animate-fade-in">
        {/* Status Header */}
        <div className="text-center mb-8">
          <div className={clsx('w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4', statusConfig.bg)}>
            <StatusIcon className={clsx('w-10 h-10', statusConfig.text)} aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-surface-900 mb-1">QR Checkout Pass</h1>
          <p className="text-surface-500">Order {order.order_number}</p>
          <Badge variant={statusConfig.color} className="mt-2 text-sm">
            {statusConfig.label}
          </Badge>
        </div>

        {/* QR Code */}
        <Card padding="lg" className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 justify-center">
              <QrCode className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Scan at Store Exit
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="relative">
              {checkoutPass.qr_code_url && (
                <img
                  src={checkoutPass.qr_code_url}
                  alt="QR Checkout Pass"
                  width={256}
                  height={256}
                  className="mx-auto"
                />
              )}
              <div className="absolute inset-0 border-2 border-dashed border-surface-200 rounded-lg pointer-events-none" />
            </div>

            <div className="text-center w-full">
              <p className="text-sm text-surface-500 mb-2">Show this QR code to security staff at the exit</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={handleDownloadQR} className="flex items-center gap-2">
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download
                </Button>
                <Button variant="outline" onClick={handleCopyToken} className="flex items-center gap-2" disabled={tokenLoading || getTokenMutation.isPending}>
                  {tokenLoading || getTokenMutation.isPending ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                      Loading...
                    </>
                  ) : copied ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      Copy Token
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pass Details */}
        <Card padding="lg" className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Pass Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <div><span className="text-surface-500">Pass ID</span><p className="font-mono text-xs truncate">{checkoutPass.id}</p></div>
              <div><span className="text-surface-500">Order</span><p className="font-medium">{order.order_number}</p></div>
              <div><span className="text-surface-500">Status</span><p><Badge variant={statusConfig.color}>{statusConfig.label}</Badge></p></div>
              <div><span className="text-surface-500">Total</span><p className="font-medium">{formatCurrency(order.total)} {order.currency}</p></div>
              <div className="col-span-2"><span className="text-surface-500">Expires</span><p>{formatDateTime(checkoutPass.expires_at)}</p></div>
              {checkoutPass.used_at && (
                <div className="col-span-2"><span className="text-surface-500">Used At</span><p>{formatDateTime(checkoutPass.used_at)}</p></div>
              )}
              {checkoutPass.revoked_at && (
                <div className="col-span-2"><span className="text-surface-500">Revoked At</span><p>{formatDateTime(checkoutPass.revoked_at)}</p></div>
              )}
              {checkoutPass.revoked_reason && (
                <div className="col-span-2"><span className="text-surface-500">Revocation Reason</span><p className="text-red-600">{checkoutPass.revoked_reason}</p></div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Countdown for active passes */}
        {isActive && countdown && countdown !== 'Expired' && (
          <Card padding="lg" className="mb-6 bg-yellow-50 border-yellow-200">
            <CardContent className="flex items-center justify-center gap-2">
              <Clock className="w-5 h-5 text-yellow-600" aria-hidden="true" />
              <span className="text-yellow-800 font-medium">Expires in: {countdown}</span>
            </CardContent>
          </Card>
        )}

        {/* Used/Expired/Revoked notice */}
        {(isUsed || isExpired || isRevoked) && (
          <Card padding="lg" className="mb-6">
            <CardContent className="text-center">
              <div className={clsx('flex items-center justify-center gap-2 p-3 rounded-lg',
                isUsed && 'bg-blue-50 text-blue-800',
                isExpired && 'bg-yellow-50 text-yellow-800',
                isRevoked && 'bg-red-50 text-red-800'
              )}>
                {isUsed && <CheckCircle className="w-5 h-5" aria-hidden="true" />}
                {isExpired && <Clock className="w-5 h-5" aria-hidden="true" />}
                {isRevoked && <X className="w-5 h-5" aria-hidden="true" />}
                <span className="font-medium">
                  {isUsed && 'This pass has been used for exit verification.'}
                  {isExpired && 'This pass has expired and can no longer be used for exit.'}
                  {isRevoked && 'This pass has been revoked and cannot be used.'}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Order Summary */}
        <Card padding="lg" className="mb-6">
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {order.items.slice(0, 5).map((item: any) => (
              <div key={item.id} className="flex justify-between text-sm py-1 border-b border-surface-100 last:border-0">
                <span className="text-surface-600 truncate pr-2">{item.product_name} × {item.quantity}</span>
                <span className="font-medium text-surface-900">{formatCurrency(item.line_total)}</span>
              </div>
            ))}
            {order.items.length > 5 && (
              <div className="text-center text-sm text-surface-500 py-2">
                +{order.items.length - 5} more items
              </div>
            )}
            <div className="border-t border-surface-200 pt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCurrency(order.total)} {order.currency}</span>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => navigate(`/customer/orders/${order.id}`)}>
            View Order Details
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => navigate('/customer/orders')}>
            All Orders
          </Button>
        </div>
      </div>
    </div>
  );
}