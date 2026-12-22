import { useState, useEffect } from 'react';
import { usePaymentStatus, useDemoPayment, useOrder, useCheckoutPass, useInvoice } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Modal } from '../../components/ui';
import { CreditCard, CheckCircle, Clock, AlertCircle, AlertTriangle, Loader2, ArrowRight, QrCode, FileText, X, Shield } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function PaymentPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { paymentId } = useParams<{ paymentId: string }>();

  const { data: payment, isLoading: paymentLoading } = usePaymentStatus(paymentId!);
  const { data: order, isLoading: orderLoading } = useOrder(payment?.order_id || '');
  const demoPaymentMutation = useDemoPayment();
  const { data: checkoutPass } = useCheckoutPass(payment?.order_id || '');
  const { data: invoice } = useInvoice(payment?.order_id || '');

  const [showDemoModal, setShowDemoModal] = useState(false);
  const [polling, setPolling] = useState(true);

  // Handle demo payment
  const handleDemoPayment = (success: boolean) => {
    demoPaymentMutation.mutate(
      { payment_id: paymentId!, success },
      {
        onSuccess: () => {
          showToast({
            type: success ? 'success' : 'error',
            title: success ? 'Payment successful!' : 'Payment failed',
            message: success ? 'Your order has been confirmed.' : 'Demo payment was declined.'
          });
          setShowDemoModal(false);
        },
        onError: () => {
          showToast({ type: 'error', title: 'Error', message: 'Could not process demo payment' });
        }
      }
    );
  };

  // Stop polling when payment is complete
  useEffect(() => {
    if (payment && ['succeeded', 'failed', 'cancelled', 'refunded'].includes(payment.status)) {
      setPolling(false);
    }
  }, [payment]);

  // Refetch order when payment succeeds
  useEffect(() => {
    if (payment?.status === 'succeeded') {
      // The query will auto-refetch due to cache invalidation
    }
  }, [payment]);

  if (paymentLoading || orderLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-600 mx-auto mb-4" aria-hidden="true" />
          <p className="text-surface-600">Processing payment...</p>
        </div>
      </div>
    );
  }

  if (!payment || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-surface-900 mb-2">Payment Not Found</h2>
          <p className="text-surface-500 mb-4">Unable to load payment details.</p>
          <Button onClick={() => navigate('/customer/orders')}>Back to Orders</Button>
        </div>
      </div>
    );
  }

  const isPending = payment.status === 'pending';
  const isSuccess = payment.status === 'succeeded';
  const isFailed = ['failed', 'cancelled'].includes(payment.status);

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-2xl mx-auto py-12 px-4 animate-fade-in">
        {/* Status Header */}
        <div className="text-center mb-8">
          <div className={clsx(
            'w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4',
            isPending && 'bg-yellow-100',
            isSuccess && 'bg-green-100',
            isFailed && 'bg-red-100'
          )}>
            {isPending && <Loader2 className="w-10 h-10 text-yellow-600 animate-spin" aria-hidden="true" />}
            {isSuccess && <CheckCircle className="w-10 h-10 text-green-600" aria-hidden="true" />}
            {isFailed && <AlertCircle className="w-10 h-10 text-red-600" aria-hidden="true" />}
          </div>
          <h1 className="text-2xl font-bold text-surface-900 mb-1">
            {isPending && 'Payment Pending'}
            {isSuccess && 'Payment Successful!'}
            {isFailed && 'Payment Failed'}
          </h1>
          <p className="text-surface-500">
            {isPending && 'Please complete the payment to confirm your order'}
            {isSuccess && `Order ${order.order_number} confirmed`}
            {isFailed && 'Please try again or contact support'}
          </p>
        </div>

        {/* Order Summary */}
        <Card padding="lg" className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Order {order.order_number}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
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
            <div className="border-t border-surface-200 pt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCurrency(order.total)} {order.currency}</span>
            </div>
          </CardContent>
        </Card>

        {/* Demo Payment Controls */}
        {isPending && (
          <Card padding="lg" className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-yellow-600" aria-hidden="true" />
                Demo Payment Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-sm text-yellow-800">
                    <strong>Demo Mode Active</strong>
                    <p className="mt-1">Use the buttons below to simulate payment success or failure for testing.</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="danger"
                  className="h-14"
                  onClick={() => handleDemoPayment(false)}
                  disabled={demoPaymentMutation.isPending}
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Fail Payment</p>
                    <p className="text-xs">Simulate decline</p>
                  </div>
                </Button>
                <Button
                  className="h-14"
                  onClick={() => handleDemoPayment(true)}
                  disabled={demoPaymentMutation.isPending}
                >
                  <CheckCircle className="w-5 h-5" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Complete Payment</p>
                    <p className="text-xs">Simulate success</p>
                  </div>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success Actions */}
        {isSuccess && (
          <div className="space-y-3 mb-6">
            <Card padding="lg">
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-medium text-green-900">Payment confirmed!</p>
                    <p className="text-sm text-green-700">Invoice and QR checkout pass have been generated.</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {invoice && (
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/customer/invoice/${order.id}`)}
                      className="h-14 flex flex-col items-center gap-1"
                    >
                      <FileText className="w-6 h-6" aria-hidden="true" />
                      <span className="text-xs">View Invoice</span>
                    </Button>
                  )}
                  {checkoutPass && (
                    <Button
                      onClick={() => navigate(`/customer/qr-pass/${order.id}`)}
                      className="h-14 flex flex-col items-center gap-1"
                    >
                      <QrCode className="w-6 h-6" aria-hidden="true" />
                      <span className="text-xs">QR Checkout Pass</span>
                    </Button>
                  )}
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate(`/customer/orders/${order.id}`)}
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  View Order Details
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Failure Actions */}
        {isFailed && (
          <div className="space-y-3 mb-6">
            <Card padding="lg">
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg">
                  <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-medium text-red-900">Payment was not completed</p>
                    <p className="text-sm text-red-700">
                      {payment.failure_reason || 'The payment was declined or cancelled.'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate(`/customer/checkout/${order.id}`)}
                  >
                    Try Again
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => navigate('/customer/cart')}
                  >
                    Back to Cart
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Payment Details */}
        <Card padding="lg">
          <CardHeader>
            <CardTitle>Payment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <div><span className="text-surface-500">Payment ID</span><p className="font-mono text-xs">{payment.payment_id || payment.id}</p></div>
              <div><span className="text-surface-500">Provider</span><p>{payment.provider}</p></div>
              <div><span className="text-surface-500">Status</span><p><Badge variant={
                isSuccess ? 'success' : isFailed ? 'danger' : 'warning'
              }>{payment.status}</Badge></p></div>
              <div><span className="text-surface-500">Amount</span><p className="font-medium">{formatCurrency(payment.amount)} {payment.currency}</p></div>
              {payment.initiated_at && (
                <div className="col-span-2"><span className="text-surface-500">Initiated</span><p>{formatDateTime(payment.initiated_at)}</p></div>
              )}
              {(payment.paid_at || payment.completed_at) && (
                <div className="col-span-2"><span className="text-surface-500">Completed</span><p>{formatDateTime(payment.paid_at || payment.completed_at!)}</p></div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}