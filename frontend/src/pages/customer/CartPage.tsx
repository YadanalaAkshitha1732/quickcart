import { useState } from 'react';
import { useCart, useUpdateCartItem, useRemoveFromCart, useClearCart } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input, Modal, ConfirmDialog } from '../../components/ui';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, AlertCircle, CheckCircle, X, Package, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency } from '../../utils/format';
import { toast } from 'sonner';

export function CartPage() {
  const { storeId } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data: cart, isLoading, refetch } = useCart();
  const updateCartMutation = useUpdateCartItem();
  const removeCartMutation = useRemoveFromCart();
  const clearCartMutation = useClearCart();
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleQuantityChange = (itemId: string, quantity: number, availableQty: number) => {
    if (quantity > availableQty) {
      toast.error(`Only ${availableQty} units available`);
      return;
    }
    updateCartMutation.mutate(
      { itemId, quantity },
      {
        onError: () => {
          showToast({ type: 'error', title: 'Update failed', message: 'Could not update quantity' });
          refetch();
        }
      }
    );
  };

  const handleRemove = (itemId: string) => {
    removeCartMutation.mutate(itemId, {
      onSuccess: () => showToast({ type: 'success', title: 'Removed', message: 'Item removed from cart' }),
      onError: () => showToast({ type: 'error', title: 'Failed', message: 'Could not remove item' })
    });
  };

  const handleClearCart = () => {
    clearCartMutation.mutate(undefined, {
      onSuccess: () => showToast({ type: 'success', title: 'Cart cleared', message: 'All items removed' }),
      onError: () => showToast({ type: 'error', title: 'Failed', message: 'Could not clear cart' })
    });
    setShowClearConfirm(false);
  };

  const handleCheckout = () => {
    if (!storeId) return;
    // Navigate to checkout page - the order will be created when user confirms payment
    navigate('/customer/checkout/new');
  };

  if (!storeId) {
    return (
      <div className="text-center py-12">
        <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-surface-900 mb-2">No store selected</h2>
        <p className="text-surface-500 mb-4">Please select a store to view your cart</p>
        <Link to="/customer" className="btn btn-primary">Go to Home</Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <Card className="h-40" />
        <Card className="h-64" />
        <Card className="h-32" />
      </div>
    );
  }

  const items = cart?.items || [];
  const summary = cart?.summary;
  const isEmpty = items.length === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Shopping Cart
          </h1>
          <p className="text-surface-500">{summary?.item_count ?? items.length} item{summary?.item_count !== 1 ? 's' : ''} in your cart</p>
        </div>
        {!isEmpty && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowClearConfirm(true)} size="sm">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Clear Cart
            </Button>
          </div>
        )}
      </div>

      {/* Cart Items */}
      {isEmpty ? (
        <Card className="text-center py-16" padding="lg">
          <ShoppingCart className="w-20 h-20 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-xl font-semibold text-surface-900 mb-2">Your cart is empty</h3>
          <p className="text-surface-500 mb-6">Add some products to get started</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/customer/catalog" className="btn btn-primary">
              <Package className="w-4 h-4" aria-hidden="true" />
              Browse Catalog
            </Link>
            <Link to="/customer/scan" className="btn btn-outline">
              <Package className="w-4 h-4" aria-hidden="true" />
              Scan Barcode
            </Link>
          </div>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-surface-200">
            {items.map((item: any) => {
              const storeProduct = item.store_product;
              const product = storeProduct.product;
              const discountPrice = storeProduct.discount_percent > 0
                ? storeProduct.price * (1 - storeProduct.discount_percent / 100)
                : null;
              const effectivePrice = discountPrice || storeProduct.price;
              const lineTotal = effectivePrice * item.quantity;

              return (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row gap-4">
                  <div className="w-20 h-20 rounded-lg bg-surface-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-8 h-8 text-surface-300" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-medium text-surface-900 line-clamp-1">{product.name}</h3>
                        <p className="text-sm text-surface-500">{product.sku}</p>
                      </div>
                      <button
                        onClick={() => handleRemove(item.id)}
                        className="p-1 text-surface-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-2 border border-surface-300 rounded-lg">
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantity - 1, storeProduct.available_quantity ?? 0)}
                          disabled={item.quantity <= 1 || updateCartMutation.isPending}
                          className="p-2 text-surface-600 hover:bg-surface-100 rounded-l-lg disabled:opacity-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <span className="px-3 font-medium text-surface-900 w-10 text-center">{item.quantity}</span>
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantity + 1, storeProduct.available_quantity ?? 0)}
                          disabled={item.quantity >= (storeProduct.available_quantity ?? 0) || updateCartMutation.isPending}
                          className="p-2 text-surface-600 hover:bg-surface-100 rounded-r-lg disabled:opacity-50"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-surface-900">{formatCurrency(lineTotal)}</p>
                        <p className="text-xs text-surface-500">{formatCurrency(effectivePrice)} each</p>
                      </div>
                    </div>
                    {storeProduct.discount_percent > 0 && (
                      <Badge variant="danger" className="mt-2 inline-flex">
                        {storeProduct.discount_percent}% off
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Order Summary */}
      {!isEmpty && summary && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Order Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-surface-600">Subtotal ({summary.item_count} items)</span>
              <span className="font-medium text-surface-900">{formatCurrency(summary.subtotal)}</span>
            </div>
            {summary.discount_total > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span className="font-medium">-{formatCurrency(summary.discount_total)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-surface-600">Estimated Tax</span>
              <span className="font-medium text-surface-900">{formatCurrency(summary.estimated_tax)}</span>
            </div>
            <div className="border-t border-surface-200 pt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCurrency(summary.estimated_total)}</span>
            </div>
            <p className="text-xs text-surface-500 text-center">
              Prices calculated server-side. Final total confirmed at checkout.
            </p>
            <Button
              className="w-full mt-2"
              size="lg"
              onClick={handleCheckout}
            >
              <CreditCard className="w-5 h-5" aria-hidden="true" />
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Clear Cart Confirmation */}
      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearCart}
        title="Clear Cart"
        message="Are you sure you want to remove all items from your cart? This action cannot be undone."
        confirmText="Clear Cart"
        variant="danger"
      />
    </div>
  );
}