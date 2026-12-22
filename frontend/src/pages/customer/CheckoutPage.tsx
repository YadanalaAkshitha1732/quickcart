import { useState, useEffect } from 'react';
import { useCart, useCheckout, useRetryPayment, useOrder } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge } from '../../components/ui';
import { CreditCard, Shield, CheckCircle, Clock, AlertTriangle, Package, Loader2, ShoppingCart } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function CheckoutPage() {
  const { storeId } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { orderId } = useParams<{ orderId: string }>();
  const checkoutMutation = useCheckout();
  const retryPaymentMutation = useRetryPayment();
  const { data: cart, isLoading: cartLoading, refetch: refetchCart } = useCart();
  const { data: order, isLoading: orderLoading } = useOrder(orderId && orderId !== 'new' ? orderId : '');
  const [selectedPayment, setSelectedPayment] = useState<'demo' | 'razorpay'>('demo');
  const [processing, setProcessing] = useState(false);

  // Determine if we're creating a new order from cart or showing existing order
  const isNewOrder = !orderId || orderId === 'new';

  const handlePayment = async () => {
    if (!storeId) return;
    if (isNewOrder) {
      if (!cart || cart.items.length === 0) {
        showToast({ type: 'error', title: 'Cart is empty', message: 'Add items to your cart first' });
        return;
      }
    } else {
      if (!order || processing) return;
    }
    setProcessing(true);
    try {
      if (isNewOrder) {
        // Create new order from cart
        const result = await checkoutMutation.mutateAsync({ store_id: storeId });
        navigate(`/customer/payment/${result.payment_id}`);
      } else {
        // Retry payment for existing order
        const result = await retryPaymentMutation.mutateAsync({
          orderId: orderId!,
          data: { store_id: storeId }
        });
        navigate(`/customer/payment/${result.payment_id}`);
      }
    } catch (error: any) {
      showToast({
        type: 'error',
        title: 'Checkout failed',
        message: error.response?.data?.detail || 'Could not proceed to payment'
      });
    } finally {
      setProcessing(false);
    }
  };

  // Loading states
  if (isNewOrder && cartLoading) {
    return (
      <div className="animate-pulse space-y-4 max-w-2xl mx-auto">
        <Card className="h-40" />
        <Card className="h-64" />
      </div>
    );
  }

  if (!isNewOrder && orderLoading) {
    return (
      <div className="animate-pulse space-y-4 max-w-2xl mx-auto">
        <Card className="h-40" />
        <Card className="h-64" />
      </div>
    );
  }

  if (!isNewOrder && !order) {
    return (
      <div className="text-center py-12 animate-fade-in max-w-2xl mx-auto">
        <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-surface-900 mb-2">Order Not Found</h2>
        <p className="text-surface-500 mb-6">Unable to load order details.</p>
        <Button onClick={() => navigate('/customer/cart')}>Back to Cart</Button>
      </div>
    );
  }

  if (!isNewOrder && order?.status === 'paid') {
    return (
      <div className="text-center py-12 animate-fade-in max-w-2xl mx-auto">
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-10 h-10 text-green-600" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold text-surface-900 mb-2">Order Already Paid</h2>
        <p className="text-surface-500 mb-6">This order has been completed.</p>
        <Button onClick={() => navigate(`/customer/orders/${order.id}`)} className="w-full sm:w-auto">
          View Order
        </Button>
      </div>
    );
  }

  // Use order data if existing order, otherwise use cart summary
  const summary = isNewOrder ? (cart?.summary ? {
    subtotal: cart.summary.subtotal,
    discount_total: cart.summary.discount_total,
    tax_total: cart.summary.estimated_tax, // Cart uses estimated_tax
    total: cart.summary.estimated_total,   // Cart uses estimated_total
    currency: cart.summary.currency,
    item_count: cart.summary.item_count,
  } : {
    subtotal: 0,
    discount_total: 0,
    tax_total: 0,
    total: 0,
    currency: 'INR',
    item_count: 0,
  }) : {
    subtotal: order!.subtotal,
    discount_total: order!.discount_total,
    tax_total: order!.tax_total,
    total: order!.total,
    currency: order!.currency,
    item_count: order!.items.length,
  };
  const items = isNewOrder ? (cart?.items || []) : order!.items;
  const orderNumber = isNewOrder ? 'New Order' : order!.order_number;

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="page-title flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-primary-600" aria-hidden="true" />
          </span>
          Checkout
        </h1>
        <p className="text-surface-500">Order {orderNumber}</p>
      </div>

      {/* Order Summary */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Order Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((item: any, index: number) => {
            const storeProduct = isNewOrder ? item.store_product : null;
            const product = isNewOrder ? storeProduct?.product : item;
            const discountPrice = isNewOrder && storeProduct?.discount_percent > 0
              ? storeProduct.price * (1 - storeProduct.discount_percent / 100)
              : (item.compare_at_price && item.compare_at_price > item.unit_price
                ? item.unit_price * (1 - (item.compare_at_price - item.unit_price) / item.compare_at_price)
                : null);
            const effectivePrice = discountPrice || (isNewOrder ? storeProduct?.price : item.unit_price);
            const lineTotal = effectivePrice * item.quantity;

            return (
              <div key={isNewOrder ? item.id : index} className="flex items-center gap-3 p-2 bg-surface-50 rounded-lg">
                <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center flex-shrink-0">
                  {product?.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-6 h-6 text-surface-300" aria-hidden="true" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-surface-900 truncate">{product?.name || item.product_name}</p>
                  <p className="text-sm text-surface-500">Qty: {item.quantity}</p>
                </div>
                <p className="font-medium text-surface-900">{formatCurrency(lineTotal)}</p>
              </div>
            );
          })}
          <div className="border-t border-surface-200 pt-3 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-surface-600">Subtotal</span>
              <span className="font-medium text-surface-900">{formatCurrency(summary.subtotal)}</span>
            </div>
            {summary.discount_total > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span className="font-medium">-{formatCurrency(summary.discount_total)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-surface-600">Tax</span>
              <span className="font-medium text-surface-900">{formatCurrency(summary.tax_total)}</span>
            </div>
            <div className="border-t border-surface-200 pt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCurrency(summary.total)} {summary.currency}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Method Selection */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Payment Method
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setSelectedPayment('demo')}
              className={clsx(
                'p-4 rounded-lg border-2 text-left transition-all',
                selectedPayment === 'demo'
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-surface-200 hover:border-surface-300'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center">
                  <span className="text-yellow-700 font-bold text-sm">DEMO</span>
                </div>
                <div>
                  <p className="font-medium text-surface-900">Demo Payment</p>
                  <p className="text-xs text-surface-500">Simulated payment for testing</p>
                </div>
              </div>
              <div className="mt-2 text-xs text-surface-500">
                Instant success • No real charges
              </div>
            </button>
            <button
              onClick={() => setSelectedPayment('razorpay')}
              disabled
              className="p-4 rounded-lg border-2 border-surface-200 bg-surface-50 text-left opacity-50 cursor-not-allowed"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-surface-200 flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-surface-400" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-surface-900">Razorpay (Coming Soon)</p>
                  <p className="text-xs text-surface-500">UPI, Cards, Net Banking</p>
                </div>
              </div>
            </button>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-yellow-800">
                <strong>Demo Mode:</strong> Payments are simulated. No real money is charged.
                Click "Pay Now" to instantly complete the order for testing.
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pay Button */}
      <Button
        className="w-full"
        size="lg"
        onClick={handlePayment}
        disabled={processing || checkoutMutation.isPending || (isNewOrder && (!cart || cart.items.length === 0))}
      >
        {processing || checkoutMutation.isPending ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            Processing...
          </>
        ) : (
          <>
            <CreditCard className="w-5 h-5" aria-hidden="true" />
            Pay {formatCurrency(summary.total)} {summary.currency}
          </>
        )}
      </Button>

      {/* Security Notice */}
      <div className="flex items-center gap-3 p-4 bg-surface-50 rounded-xl">
        <Shield className="w-6 h-6 text-primary-600" aria-hidden="true" />
        <div className="text-sm text-surface-600">
          <p className="font-medium text-surface-900">Secure Payment</p>
          <p>Your payment is processed securely. We don't store payment details.</p>
        </div>
      </div>
    </div>
  );
}