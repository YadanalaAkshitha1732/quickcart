import { useMemo } from 'react';
import {
  Package, Tag, Building2, TrendingUp, AlertTriangle, CheckCircle,
  XCircle, Clock, Activity, Users, DollarSign, ShoppingCart, Loader2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Table, TableHeader, TableBody, TableRow, TableCell, TableHead, Tabs, TabList, Tab, TabPanel, Skeleton } from '../../components/ui';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime, formatRelativeTime, formatNumber } from '../../utils/format';
import { useProductManagerDashboardMetrics, useProductManagerCategoryPerformance, useProductManagerStoreInventory, useProductManagerRecentProducts } from '../../hooks/useApi';

export function DashboardPage() {
  const { data: metrics, isLoading: metricsLoading } = useProductManagerDashboardMetrics();
  const { data: categoryPerformance, isLoading: categoryLoading } = useProductManagerCategoryPerformance(30);
  const { data: storeInventory, isLoading: inventoryLoading } = useProductManagerStoreInventory();
  const { data: recentProducts, isLoading: recentLoading } = useProductManagerRecentProducts(10);

  const isLoading = metricsLoading || categoryLoading || inventoryLoading || recentLoading;

  // Build stats from real metrics
  const stats = useMemo(() => {
    if (!metrics) return [];
    return [
      { title: 'Total Products', value: metrics.total_products, change: '', trend: 'neutral', icon: Package, color: 'primary' },
      { title: 'Active Products', value: metrics.active_products, change: '', trend: 'neutral', icon: CheckCircle, color: 'success' },
      { title: 'Categories', value: metrics.total_categories, change: '', trend: 'neutral', icon: Tag, color: 'blue' },
      { title: 'Stores', value: metrics.total_stores, change: '', trend: 'neutral', icon: Building2, color: 'purple' },
      { title: 'Low Stock Items', value: metrics.low_stock_items, change: '', trend: metrics.low_stock_items > 0 ? 'up' : 'neutral', icon: AlertTriangle, color: 'warning' },
      { title: 'Out of Stock', value: metrics.out_of_stock_items, change: '', trend: metrics.out_of_stock_items > 0 ? 'up' : 'neutral', icon: XCircle, color: 'danger' },
    ];
  }, [metrics]);

  // Build category performance from real data
  const categoryData = useMemo(() => {
    if (!categoryPerformance?.data) return [];
    return categoryPerformance.data.map((cat: { name: string; products: number; revenue: number; growth: string; margin: string }) => ({
      name: cat.name,
      products: cat.products,
      revenue: cat.revenue,
      growth: cat.growth,
      margin: cat.margin,
    }));
  }, [categoryPerformance]);

  // Build store inventory from real data
  const storeData = useMemo(() => {
    if (!storeInventory?.data) return [];
    return storeInventory.data.map((store: { store: string; total_products: number; active_products: number; low_stock: number; out_of_stock: number; value: number }) => ({
      store: store.store,
      totalProducts: store.total_products,
      activeProducts: store.active_products,
      lowStock: store.low_stock,
      outOfStock: store.out_of_stock,
      value: store.value,
    }));
  }, [storeInventory]);

  // Build recent products from real data
  const recentData = useMemo(() => {
    if (!recentProducts?.data) return [];
    return recentProducts.data.map((product: { id: string; sku: string; name: string; category: string; price: number; stock: number; status: string; created_at: string }) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock,
      status: product.status,
      createdAt: product.created_at,
    }));
  }, [recentProducts]);

  // Skeleton loading states
  const skeletonStats = Array.from({ length: 6 }, (_, i) => ({ key: i }));
  const skeletonCategories = Array.from({ length: 5 }, (_, i) => ({ key: i }));
  const skeletonStores = Array.from({ length: 3 }, (_, i) => ({ key: i }));
  const skeletonRecent = Array.from({ length: 6 }, (_, i) => ({ key: i }));

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
              </span>
              Product Manager Dashboard
            </h1>
            <p className="text-surface-500">Overview of product catalog, inventory, and performance</p>
          </div>
        </div>

        {/* Stats Grid Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {skeletonStats.map((_, index) => (
            <Card key={index} padding="md" className="flex items-center gap-4 animate-pulse">
              <div className="w-12 h-12 rounded-xl bg-surface-200" />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="h-4 w-3/4 bg-surface-200 rounded" />
                <div className="h-8 w-1/2 bg-surface-200 rounded" />
              </div>
            </Card>
          ))}
        </div>

        {/* Tabs Skeleton */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabList className="grid grid-cols-4 gap-2">
            <Tab value="overview">Overview</Tab>
            <Tab value="categories">Category Performance</Tab>
            <Tab value="stores">Store Inventory</Tab>
            <Tab value="recent">Recent Products</Tab>
          </TabList>

          <TabPanel value="overview" className="space-y-6">
            <Card padding="md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-surface-600" aria-hidden="true" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <QuickActionCard icon={Package} title="Add New Product" description="Create a new product entry" onClick={() => {}} />
                <QuickActionCard icon={Tag} title="Manage Categories" description="Organize product categories" onClick={() => {}} />
                <QuickActionCard icon={Building2} title="Update Inventory" description="Adjust stock levels per store" onClick={() => {}} />
                <QuickActionCard icon={AlertTriangle} title="Low Stock Alerts" description="Review items needing restock" onClick={() => {}} color="warning" />
              </CardContent>
            </Card>

            <Card padding="md" className="animate-pulse">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-surface-600" aria-hidden="true" />
                    Top Categories by Revenue
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Products</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">Growth</TableHead>
                        <TableHead className="text-right">Margin</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skeletonCategories.map((_, index) => (
                        <TableRow key={index}>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card padding="md" className="animate-pulse">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-surface-600" aria-hidden="true" />
                    Store Inventory Summary
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Store</TableHead>
                        <TableHead className="text-right">Total Products</TableHead>
                        <TableHead className="text-right">Active</TableHead>
                        <TableHead className="text-right">Low Stock</TableHead>
                        <TableHead className="text-right">Out of Stock</TableHead>
                        <TableHead className="text-right">Inventory Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skeletonStores.map((_, index) => (
                        <TableRow key={index}>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabPanel>

          <TabPanel value="categories" className="space-y-4">
            <Card padding="md" className="animate-pulse">
              <CardHeader><CardTitle>Category Performance Overview</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Products</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">Growth</TableHead>
                        <TableHead className="text-right">Margin</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skeletonCategories.map((_, index) => (
                        <TableRow key={index}>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabPanel>

          <TabPanel value="stores" className="space-y-4">
            <Card padding="md" className="animate-pulse">
              <CardHeader><CardTitle>Store Inventory Details</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Store</TableHead>
                        <TableHead className="text-right">Total Products</TableHead>
                        <TableHead className="text-right">Active</TableHead>
                        <TableHead className="text-right">Low Stock</TableHead>
                        <TableHead className="text-right">Out of Stock</TableHead>
                        <TableHead className="text-right">Inventory Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skeletonStores.map((_, index) => (
                        <TableRow key={index}>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabPanel>

          <TabPanel value="recent" className="space-y-4">
            <Card padding="none" className="overflow-hidden animate-pulse">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {skeletonRecent.map((_, index) => (
                    <TableRow key={index}>
                      <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-4 w-16" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-4 w-12" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabPanel>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Product Manager Dashboard
          </h1>
          <p className="text-surface-500">Overview of product catalog, inventory, and performance</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Activity className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button>
            <Package className="w-4 h-4" aria-hidden="true" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const colorClasses: Record<string, string> = {
            primary: 'bg-primary-100 text-primary-600',
            success: 'bg-green-100 text-green-600',
            danger: 'bg-red-100 text-red-600',
            warning: 'bg-yellow-100 text-yellow-600',
            blue: 'bg-blue-100 text-blue-600',
            purple: 'bg-purple-100 text-purple-600',
          };
          const TrendIcon = stat.trend === 'up' ? TrendingUp : stat.trend === 'down' ? XCircle : Clock;
          const trendColor = stat.trend === 'up' ? 'text-green-600' : stat.trend === 'down' ? 'text-red-600' : 'text-surface-500';

          return (
            <Card key={index} padding="md" className="flex items-center gap-4">
              <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[stat.color])}>
                <Icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-surface-500 truncate">{stat.title}</p>
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-bold text-surface-900">{formatNumber(stat.value)}</p>
                  <span className={clsx('text-sm font-medium', trendColor)}>
                    <TrendIcon className="w-4 h-4 inline" aria-hidden="true" />
                    {stat.change}
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabList className="grid grid-cols-4 gap-2">
          <Tab value="overview">Overview</Tab>
          <Tab value="categories">Category Performance</Tab>
          <Tab value="stores">Store Inventory</Tab>
          <Tab value="recent">Recent Products</Tab>
        </TabList>

        <TabPanel value="overview" className="space-y-6">
          {/* Quick Actions */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-surface-600" aria-hidden="true" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <QuickActionCard
                icon={Package}
                title="Add New Product"
                description="Create a new product entry"
                onClick={() => {}}
              />
              <QuickActionCard
                icon={Tag}
                title="Manage Categories"
                description="Organize product categories"
                onClick={() => {}}
              />
              <QuickActionCard
                icon={Building2}
                title="Update Inventory"
                description="Adjust stock levels per store"
                onClick={() => {}}
              />
              <QuickActionCard
                icon={AlertTriangle}
                title="Low Stock Alerts"
                description="Review items needing restock"
                onClick={() => {}}
                color="warning"
              />
            </CardContent>
          </Card>

          {/* Top Categories by Revenue */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-surface-600" aria-hidden="true" />
                  Top Categories by Revenue
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Products</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Growth</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryData.slice(0, 5).map((cat: { name: string; products: number; revenue: number; growth: string; margin: string }, index: number) => (
                      <TableRow key={index} className="hover:bg-surface-50">
                        <TableCell className="font-medium text-surface-900">{cat.name}</TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{formatNumber(cat.products)}</TableCell>
                        <TableCell className="text-right font-mono font-medium text-surface-900">{formatCurrency(cat.revenue)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={cat.growth.startsWith('+') ? 'success' : 'danger'} className="font-mono">
                            {cat.growth}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{cat.margin}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Store Inventory Summary */}
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-surface-600" aria-hidden="true" />
                  Store Inventory Summary
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Store</TableHead>
                      <TableHead className="text-right">Total Products</TableHead>
                      <TableHead className="text-right">Active</TableHead>
                      <TableHead className="text-right">Low Stock</TableHead>
                      <TableHead className="text-right">Out of Stock</TableHead>
                      <TableHead className="text-right">Inventory Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {storeData.map((store: { store: string; totalProducts: number; activeProducts: number; lowStock: number; outOfStock: number; value: number }, index: number) => (
                      <TableRow key={index} className="hover:bg-surface-50">
                        <TableCell className="font-medium text-surface-900">{store.store}</TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{formatNumber(store.totalProducts)}</TableCell>
                        <TableCell className="text-right font-mono text-green-600">{formatNumber(store.activeProducts)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="warning" className="font-mono">{store.lowStock}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={store.outOfStock > 0 ? 'danger' : 'success'} className="font-mono">{store.outOfStock}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium text-surface-900">{formatCurrency(store.value)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="categories" className="space-y-4">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Category Performance Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Products</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Growth</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryData.map((cat: { name: string; products: number; revenue: number; growth: string; margin: string }, index: number) => (
                      <TableRow key={index} className="hover:bg-surface-50">
                        <TableCell className="font-medium text-surface-900">{cat.name}</TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{formatNumber(cat.products)}</TableCell>
                        <TableCell className="text-right font-mono font-medium text-surface-900">{formatCurrency(cat.revenue)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={cat.growth.startsWith('+') ? 'success' : 'danger'} className="font-mono">
                            {cat.growth}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{cat.margin}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="stores" className="space-y-4">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Store Inventory Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Store</TableHead>
                      <TableHead className="text-right">Total Products</TableHead>
                      <TableHead className="text-right">Active</TableHead>
                      <TableHead className="text-right">Low Stock</TableHead>
                      <TableHead className="text-right">Out of Stock</TableHead>
                      <TableHead className="text-right">Inventory Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {storeData.map((store: { store: string; totalProducts: number; activeProducts: number; lowStock: number; outOfStock: number; value: number }, index: number) => (
                      <TableRow key={index} className="hover:bg-surface-50">
                        <TableCell className="font-medium text-surface-900">{store.store}</TableCell>
                        <TableCell className="text-right font-mono text-surface-600">{formatNumber(store.totalProducts)}</TableCell>
                        <TableCell className="text-right font-mono text-green-600">{formatNumber(store.activeProducts)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="warning" className="font-mono">{store.lowStock}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={store.outOfStock > 0 ? 'danger' : 'success'} className="font-mono">{store.outOfStock}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium text-surface-900">{formatCurrency(store.value)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="recent" className="space-y-4">
          <Card padding="none" className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentData.map((product: { id: string; sku: string; name: string; category: string; price: number; stock: number; status: string; createdAt: string }, index: number) => {
                  const statusConfig = getStatusConfig(product.status);
                  const StatusIcon = statusConfig.icon;
                  return (
                    <TableRow key={product.id || index} className="hover:bg-surface-50">
                      <TableCell className="font-mono text-sm text-surface-600">{product.sku}</TableCell>
                      <TableCell className="font-medium text-surface-900">{product.name}</TableCell>
                      <TableCell className="text-sm text-surface-500">{product.category}</TableCell>
                      <TableCell className="text-right font-mono text-surface-900">{formatCurrency(product.price)}</TableCell>
                      <TableCell className="text-right font-mono text-surface-600">{formatNumber(product.stock)}</TableCell>
                      <TableCell>
                        <Badge variant={statusConfig.color} className="flex items-center gap-1">
                          <StatusIcon className="w-3 h-3" aria-hidden="true" />
                          {statusConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-surface-500">{formatRelativeTime(product.createdAt)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function QuickActionCard({ icon: Icon, title, description, onClick, color = 'primary' }: { icon: any; title: string; description: string; onClick: () => void; color?: 'primary' | 'warning' | 'danger' | 'success' }) {
  const colorClasses: Record<string, string> = {
    primary: 'bg-primary-50 border-primary-200 hover:border-primary-300',
    warning: 'bg-yellow-50 border-yellow-200 hover:border-yellow-300',
    danger: 'bg-red-50 border-red-200 hover:border-red-300',
    success: 'bg-green-50 border-green-200 hover:border-green-300',
  };

  return (
    <button
      onClick={onClick}
      className={clsx(
        'p-4 rounded-xl border-2 transition-all duration-200 text-left group',
        colorClasses[color]
      )}
    >
      <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center mb-3 group-hover:scale-105 transition-transform',
        color === 'primary' && 'bg-primary-100 text-primary-600',
        color === 'warning' && 'bg-yellow-100 text-yellow-600',
        color === 'danger' && 'bg-red-100 text-red-600',
        color === 'success' && 'bg-green-100 text-green-600'
      )}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="font-semibold text-surface-900 mb-1">{title}</h3>
      <p className="text-sm text-surface-500">{description}</p>
    </button>
  );
}

function getStatusConfig(status: string) {
  switch (status) {
    case 'active': return { label: 'Active', color: 'success' as const, icon: CheckCircle };
    case 'low_stock': return { label: 'Low Stock', color: 'warning' as const, icon: AlertTriangle };
    case 'out_of_stock': return { label: 'Out of Stock', color: 'danger' as const, icon: XCircle };
    case 'inactive': return { label: 'Inactive', color: 'gray' as const, icon: XCircle };
    default: return { label: status, color: 'default' as const, icon: Package };
  }
}