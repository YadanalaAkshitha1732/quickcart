import { useState } from 'react';
import { useProducts, useCart, useAddToCart, useUpdateCartItem, useRemoveFromCart } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input } from '../../components/ui';
import { Search, Plus, Minus, ShoppingCart, Tag, Loader2, Package, AlertCircle } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCurrency } from '../../utils/format';
import { clsx } from 'clsx';
import { toast } from 'sonner';

export function CatalogPage() {
  const { storeId } = useAuth();
  const { data: cart } = useCart();
  const addToCartMutation = useAddToCart();
  const updateCartMutation = useUpdateCartItem();
  const removeCartMutation = useRemoveFromCart();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data: products, isLoading, isFetching } = useProducts(storeId!, {
    search: debouncedSearch || undefined,
    category: category || undefined,
    page_size: 20,
    is_available: true,
  });

  const categories = ['All', 'Groceries', 'Beverages', 'Snacks', 'Dairy', 'Produce', 'Household', 'Personal Care'];

  const getCartItem = (storeProductId: string) => {
    return cart?.items.find((i: any) => i.store_product_id === storeProductId);
  };

  const handleAddToCart = (storeProductId: string) => {
    const storeProduct = products?.items.find((p: any) => p.id === storeProductId);
    if (storeProduct && storeProduct.available_quantity > 0) {
      addToCartMutation.mutate({ store_product_id: storeProductId, quantity: 1 });
    } else {
      toast.error('Product is out of stock');
    }
  };

  const handleQuantityChange = (storeProductId: string, delta: number) => {
    const cartItem = getCartItem(storeProductId);
    const currentQty = cartItem?.quantity || 0;
    const newQty = Math.max(0, currentQty + delta);

    // Find the store product to check available quantity
    const storeProduct = products?.items.find((p: any) => p.id === storeProductId);
    const availableQty = storeProduct?.available_quantity || 0;

    if (newQty === 0 && cartItem) {
      // Remove item from cart
      removeCartMutation.mutate(cartItem.id);
    } else if (cartItem) {
      // Update existing cart item quantity (uses PATCH /cart/items/{itemId})
      if (newQty > availableQty) {
        toast.error(`Only ${availableQty} units available`);
        return;
      }
      updateCartMutation.mutate({ itemId: cartItem.id, quantity: newQty });
    } else {
      // Add new item to cart (qty was 0, now 1)
      if (availableQty <= 0) {
        toast.error('Product is out of stock');
        return;
      }
      addToCartMutation.mutate({ store_product_id: storeProductId, quantity: 1 });
    }
  };

  if (!storeId) {
    return (
      <div className="text-center py-12">
        <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-surface-900 mb-2">No store selected</h2>
        <p className="text-surface-500">Please select a store to browse products</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Product Catalog</h1>
          <p className="text-surface-500">Browse and add items to your cart</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-surface-500">{products?.items.length || 0} products</span>
          {cart && cart.summary && cart.summary.item_count > 0 && (
            <span className="px-2 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium">
              {cart.summary.item_count} in cart
            </span>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <Card padding="md">
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search products by name, barcode, or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-surface-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 focus:outline-none"
              aria-label="Search products"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Categories">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setCategory(cat === 'All' ? '' : cat)}
                className={clsx(
                  'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
                  category === (cat === 'All' ? '' : cat)
                    ? 'bg-primary-600 text-white'
                    : 'bg-surface-100 text-surface-700 hover:bg-surface-200'
                )}
                aria-pressed={category === (cat === 'All' ? '' : cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Products Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse h-64" />
          ))}
        </div>
      ) : products?.items.length === 0 ? (
        <Card className="text-center py-12">
          <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-medium text-surface-900 mb-1">No products found</h3>
          <p className="text-surface-500 mb-4">Try adjusting your search or filters</p>
          <button onClick={() => { setSearch(''); setCategory(''); }} className="btn btn-outline">
            Clear filters
          </button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.items.map((product: any) => {
              const storeProduct = product;
              const cartItem = getCartItem(storeProduct.id);
              const inCartQty = cartItem?.quantity || 0;
              const isInCart = inCartQty > 0;
              const discountPrice = storeProduct.discount_percent > 0
                ? storeProduct.price * (1 - storeProduct.discount_percent / 100)
                : null;

              // Determine stock status
              const availableQty = storeProduct.available_quantity ?? 0;
              const isOutOfStock = !storeProduct.is_available || availableQty === 0;
              const isLowStock = availableQty > 0 && availableQty <= 5 && !isOutOfStock;

              return (
                <Card key={storeProduct.id} className="card-hover flex flex-col relative" padding="none">
                  <div className="relative aspect-square bg-surface-50 overflow-hidden">
                    {storeProduct.product.image_url ? (
                      <img
                        src={storeProduct.product.image_url}
                        alt={storeProduct.product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-16 h-16 text-surface-300" aria-hidden="true" />
                      </div>
                    )}
                    {storeProduct.discount_percent > 0 && (
                      <Badge variant="danger" className="absolute top-2 left-2">
                        -{storeProduct.discount_percent}%
                      </Badge>
                    )}
                    {/* Out of Stock overlay */}
                    {isOutOfStock && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <div className="flex flex-col items-center gap-2 text-white">
                          <Badge variant="gray" className="text-lg px-4 py-2">
                            Out of Stock
                          </Badge>
                        </div>
                      </div>
                    )}
                    {/* Diagonal Out of Stock overlay */}
                    {isOutOfStock && (
                      <div className="absolute inset-0 overflow-hidden pointer-events-none">
                        <div className="absolute -top-1/2 -left-1/4 w-full h-[200%] bg-gradient-to-r from-transparent via-black/20 to-transparent rotate-[-45deg]" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-45deg] text-white text-xl font-bold whitespace-nowrap opacity-50">
                          OUT OF STOCK
                        </div>
                      </div>
                    )}
                    {/* Low stock indicator */}
                    {isLowStock && !isOutOfStock && (
                      <Badge variant="warning" className="absolute top-2 right-2">
                        <AlertCircle className="w-3 h-3 mr-1" aria-hidden="true" />
                        Only {availableQty} left
                      </Badge>
                    )}
                  </div>
                  <CardContent className="flex-1 flex flex-col p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <Tag className="w-5 h-5 text-surface-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="text-xs text-surface-500">{storeProduct.product.sku}</span>
                    </div>
                    <h3 className="font-medium text-surface-900 text-sm line-clamp-2 mb-2">
                      {storeProduct.product.name}
                    </h3>
                    <div className="flex items-baseline gap-2 mb-3">
                      {discountPrice ? (
                        <>
                          <span className="text-lg font-bold text-surface-900">{formatCurrency(discountPrice)}</span>
                          <span className="text-sm text-surface-400 line-through">{formatCurrency(storeProduct.price)}</span>
                        </>
                      ) : (
                        <span className="text-lg font-bold text-surface-900">{formatCurrency(storeProduct.price)}</span>
                      )}
                      <span className="text-xs text-surface-500">/{storeProduct.product.unit}</span>
                    </div>
                    <div className="mt-auto flex items-center gap-2">
                      {isInCart ? (
                        <div className="flex-1 flex items-center gap-2 border border-primary-300 rounded-lg bg-primary-50">
                          <button
                            onClick={() => handleQuantityChange(storeProduct.id, -1)}
                            className="p-2 text-primary-600 hover:bg-primary-100 rounded-l-lg"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <span className="w-10 text-center font-medium">{inCartQty}</span>
                          <button
                            onClick={() => handleQuantityChange(storeProduct.id, 1)}
                            disabled={inCartQty >= availableQty}
                            className="p-2 text-primary-600 hover:bg-primary-100 rounded-r-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleAddToCart(storeProduct.id)}
                          disabled={isOutOfStock || addToCartMutation.isPending}
                          className="flex-1 btn btn-primary justify-center"
                        >
                          <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                          {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {products && products.has_next && (
            <div className="flex justify-center">
              <button className="btn btn-outline" disabled={isFetching}>
                {isFetching ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : 'Load More'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}