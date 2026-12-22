import { useOrder, useInvoice, useCheckoutPass } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Modal } from '../../components/ui';
import { Package, CreditCard, Clock, CheckCircle, AlertTriangle, X, QrCode, FileText, ArrowLeft, Loader2, Shield, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../../utils/format';

const statusConfig = {
  paid: { variant: 'success' as const, icon: CheckCircle, label: 'Paid' },
  pending: { variant: 'warning' as const, icon: Clock, label: 'Pending' },
  failed: { variant: 'danger' as const, icon: X, label: 'Failed' },
  cancelled: { variant: 'danger' as const, icon: X, label: 'Cancelled' },
  refunded: { variant: 'gray' as const, icon: AlertTriangle, label: 'Refunded' },
  partially_refunded: { variant: 'warning' as const, icon: AlertTriangle, label: 'Partially Refunded' },
};

export function OrderDetailPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { orderId } = useParams<{ orderId: string }>();

  const { data: order, isLoading } = useOrder(orderId!);
  const { data: invoice } = useInvoice(orderId!);
  const { data: checkoutPass } = useCheckoutPass(orderId!);

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <Card className="h-40" />
        <Card className="h-64" />
        <Card className="h-40" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Package className="w-12 h-12 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-surface-900 mb-2">Order Not Found</h2>
          <Button variant="outline" onClick={() => navigate('/customer/orders')}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Orders
          </Button>
        </div>
      </div>
    );
  }

  const config = statusConfig[order.status as keyof typeof statusConfig] || statusConfig.pending;
  const Icon = config.icon;

  // Determine if order is failed (for specific messaging)
  const isFailed = order.status === 'failed';

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate('/customer/orders')}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </Button>
        <div className="flex-1 text-center">
          <h1 className="page-title">Order Details</h1>
          <p className="text-surface-500">{order.order_number}</p>
        </div>
        <div className="w-20" />
      </div>

      {/* Status Card */}
      <Card padding="lg" className="text-center">
        <CardContent className="space-y-3">
          <div className={clsx(
            'w-20 h-20 rounded-full flex items-center justify-center mx-auto',
            config.variant === 'success' && 'bg-green-100',
            config.variant === 'warning' && 'bg-yellow-100',
            config.variant === 'danger' && 'bg-red-100',
            config.variant === 'gray' && 'bg-surface-100'
          )}>
            <Icon className={clsx('w-10 h-10',
              config.variant === 'success' && 'text-green-600',
              config.variant === 'warning' && 'text-yellow-600',
              config.variant === 'danger' && 'text-red-600',
              config.variant === 'gray' && 'text-surface-600'
            )} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-surface-900">
              {config.variant === 'success' && 'Order Confirmed'}
              {config.variant === 'warning' && 'Payment Pending'}
              {isFailed && 'Payment Failed'}
              {config.variant === 'danger' && !isFailed && 'Order Cancelled'}
              {config.variant === 'gray' && 'Order Refunded'}
            </h2>
            <p className="text-surface-500 mt-1">
              {config.variant === 'success' && 'Your payment has been processed successfully'}
              {config.variant === 'warning' && 'Complete payment to confirm your order'}
              {isFailed && 'Payment was not completed. You can retry or modify your cart.'}
              {config.variant === 'danger' && !isFailed && 'This order has been cancelled'}
              {config.variant === 'gray' && 'This order has been refunded'}
            </p>
          </div>
          <Badge variant={config.variant} className="text-base px-4 py-2">
            <Icon className="w-4 h-4" aria-hidden="true" />
            {config.label}
          </Badge>
        </CardContent>
      </Card>

      {/* Order Info */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Order Information
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-surface-500">Order Number</p>
            <p className="font-medium text-surface-900 font-mono">{order.order_number}</p>
          </div>
          <div>
            <p className="text-surface-500">Order Date</p>
            <p className="font-medium text-surface-900">{formatDateTime(order.created_at)}</p>
          </div>
          {order.paid_at && (
            <div>
              <p className="text-surface-500">Paid At</p>
              <p className="font-medium text-surface-900">{formatDateTime(order.paid_at)}</p>
            </div>
          )}
          <div>
            <p className="text-surface-500">Items</p>
            <p className="font-medium text-surface-900">{order.item_count} item{order.item_count !== 1 ? 's' : ''}</p>
          </div>
          <div className="col-span-2">
            <p className="text-surface-500">Total</p>
            <p className="text-2xl font-bold text-surface-900">{formatCurrency(order.total)} {order.currency}</p>
          </div>
        </CardContent>
      </Card>

      {/* Order Items */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Items ({order.item_count})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {order.items.map((item: any, index: number) => (
              <div key={index} className="flex items-center gap-4 p-3 bg-surface-50 rounded-lg">
                <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center flex-shrink-0">
                  <Package className="w-6 h-6 text-surface-300" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-surface-900">{item.product_name}</p>
                  <p className="text-sm text-surface-500">{item.product_sku} • Qty: {item.quantity}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-surface-900">{formatCurrency(item.line_total)}</p>
                  <p className="text-xs text-surface-500">{formatCurrency(item.unit_price)} each</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Price Breakdown */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Price Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-surface-600">Subtotal</span>
            <span className="font-medium text-surface-900">{formatCurrency(order.subtotal)}</span>
          </div>
          {order.discount_total > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount</span>
              <span className="font-medium">-{formatCurrency(order.discount_total)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-surface-600">Tax</span>
            <span className="font-medium text-surface-900">{formatCurrency(order.tax_total)}</span>
          </div>
          <div className="border-t border-surface-200 pt-2 flex justify-between text-lg font-bold">
            <span>Total</span>
            <span>{formatCurrency(order.total)} {order.currency}</span>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      {order.status === 'paid' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {invoice && (
            <Link to={`/customer/invoice/${order.id}`} className="btn btn-outline h-14 flex flex-col items-center gap-1">
              <FileText className="w-6 h-6" aria-hidden="true" />
              <span className="text-xs">View Invoice</span>
            </Link>
          )}
          {checkoutPass && (
            <Link to={`/customer/qr-pass/${order.id}`} className="btn btn-primary h-14 flex flex-col items-center gap-1">
              <QrCode className="w-6 h-6" aria-hidden="true" />
              <span className="text-xs">QR Checkout Pass</span>
            </Link>
          )}
          <Button variant="outline" className="h-14 flex flex-col items-center gap-1" onClick={() => navigate('/customer/orders')}>
            <Shield className="w-6 h-6" aria-hidden="true" />
            <span className="text-xs">Exit Verification</span>
          </Button>
        </div>
      )}

      {order.status === 'pending' && (
        <div className="flex gap-3">
          <Link to={`/customer/checkout/${order.id}`} className="btn btn-primary flex-1">
            <CreditCard className="w-4 h-4" aria-hidden="true" />
            Complete Payment
          </Link>
          <Button variant="outline" onClick={() => navigate('/customer/cart')}>
            Modify Cart
          </Button>
        </div>
      )}

      {order.status === 'failed' && (
        <div className="flex gap-3">
          <Link to={`/customer/checkout/${order.id}`} className="btn btn-primary flex-1">
            <CreditCard className="w-4 h-4" aria-hidden="true" />
            Retry Payment
          </Link>
          <Button variant="outline" onClick={() => navigate('/customer/cart')}>
            Modify Cart
          </Button>
        </div>
      )}
    </div>
  );
}