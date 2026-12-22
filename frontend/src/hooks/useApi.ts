import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../api/client';
import type {
  User,
  Store,
  Product,
  StoreProduct,
  Cart,
  CartItem,
  Order,
  Payment,
  Invoice,
  CheckoutPass,
  ExitLog,
  ExitVerifyResponse,
  PaginatedResponse,
  LoginRequest,
  RegisterRequest,
  CartAddRequest,
  CheckoutRequest,
  RetryPaymentRequest,
  DemoPaymentRequest,
  PaginationParams,
  ProductCreate,
  ProductUpdate,
  StoreProductCreate,
  StoreProductUpdate,
} from '../types';

// Auth hooks
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, password }: LoginRequest) => api.login(email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: RegisterRequest) => api.register(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ['currentUser'],
    queryFn: () => api.getMe(),
    staleTime: 1000 * 60 * 10, // 10 minutes
    retry: false,
    enabled: api.isAuthenticated(), // Only run if we have an access token
  });
}

// Store hooks
export function useStores(params?: PaginationParams) {
  return useQuery({
    queryKey: ['stores', params],
    queryFn: () => api.getStores(params),
  });
}

export function useStore(storeId: string) {
  return useQuery({
    queryKey: ['store', storeId],
    queryFn: () => api.getStore(storeId),
    enabled: !!storeId,
  });
}

// Product hooks
export function useProducts(storeId: string, params?: {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  is_available?: boolean;
}) {
  return useQuery({
    queryKey: ['products', storeId, params],
    queryFn: () => api.getProducts(storeId, params),
    enabled: !!storeId,
  });
}

export function useProductByBarcode(
  storeId: string,
  barcode: string,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ['product', 'barcode', storeId, barcode],
    queryFn: () => api.getProductByBarcode(storeId, barcode),
    enabled: options?.enabled !== undefined ? options.enabled : !!storeId && !!barcode && barcode.length >= 8,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

// Cart hooks
export function useCart() {
  return useQuery({
    queryKey: ['cart'],
    queryFn: () => api.getCart(),
  });
}

export function useAddToCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CartAddRequest) => api.addToCart(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

export function useUpdateCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => api.updateCartItem(itemId, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

export function useRemoveFromCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => api.removeFromCart(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

export function useClearCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.clearCart(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

// Order hooks
export function useOrders(params?: PaginationParams & { status?: string; search?: string }) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () => api.getOrders(params),
  });
}

export function useOrder(orderId: string) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.getOrder(orderId),
    enabled: !!orderId,
  });
}

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CheckoutRequest) => api.checkout(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useRetryPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, data }: { orderId: string; data: RetryPaymentRequest }) => api.retryPayment(orderId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

// Payment hooks
export function useInitiatePayment() {
  return useMutation({
    mutationFn: (paymentId: string) => api.initiatePayment(paymentId),
  });
}

export function usePaymentStatus(paymentId: string) {
  return useQuery({
    queryKey: ['payment', 'status', paymentId],
    queryFn: () => api.getPaymentStatus(paymentId),
    enabled: !!paymentId,
    refetchInterval: 3000, // Poll every 3 seconds
  });
}

export function useDemoPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: DemoPaymentRequest) => api.demoPayment(data.payment_id, data.success),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order'] }); // Invalidate individual order queries too
      queryClient.invalidateQueries({ queryKey: ['payment'] });
    },
  });
}

// Invoice hooks
export function useInvoice(orderId: string) {
  return useQuery({
    queryKey: ['invoice', orderId],
    queryFn: () => api.getInvoice(orderId),
    enabled: !!orderId,
  });
}

export function useDownloadInvoice(orderId: string) {
  return useMutation({
    mutationFn: () => api.downloadInvoice(orderId),
  });
}

// Checkout pass hooks
export function useCheckoutPass(orderId: string) {
  return useQuery({
    queryKey: ['checkoutPass', orderId],
    queryFn: () => api.getCheckoutPass(orderId),
    enabled: !!orderId,
  });
}

// New hook that creates checkout pass with encryption if needed
export function useGetOrCreateCheckoutPass(orderId: string) {
  return useQuery({
    queryKey: ['checkoutPass', orderId],
    queryFn: () => api.getOrCreateCheckoutPass(orderId),
    enabled: !!orderId,
  });
}

export function useGetCheckoutPassToken() {
  return useMutation({
    mutationFn: (orderId: string) => api.getCheckoutPassToken(orderId),
  });
}

// Exit verification hooks (security staff)
export function useVerifyExitPass() {
  return useMutation({
    mutationFn: ({ token, deviceId }: { token: string; deviceId?: string }) => api.verifyExitPass(token, deviceId),
  });
}

export function useExitLogs(params?: {
  page?: number;
  page_size?: number;
  result?: string;
  start_date?: string;
  end_date?: string;
}) {
  return useQuery({
    queryKey: ['exitLogs', params],
    queryFn: () => api.getExitLogs(params),
  });
}

export function useRevokeCheckoutPass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ passId, reason }: { passId: string; reason: string }) => api.revokeCheckoutPass(passId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exitLogs'] });
    },
  });
}

// Admin hooks
export function useAdminUsers(params?: { page?: number; page_size?: number; role?: string; store_id?: string }) {
  return useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => api.getUsers(params),
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId, storeId }: { userId: string; roleId: string; storeId?: string }) => api.updateUserRole(userId, roleId, storeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useRemoveUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) => api.removeUserRole(userId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useRoles() {
  return useQuery({
    queryKey: ['roles'],
    queryFn: () => api.getRoles(),
  });
}

export function useAuditLogs(params?: {
  page?: number;
  page_size?: number;
  action?: string;
  entity_type?: string;
  store_id?: string;
  start_date?: string;
  end_date?: string;
}) {
  return useQuery({
    queryKey: ['auditLogs', params],
    queryFn: () => api.getAuditLogs(params),
  });
}

// Product Manager Dashboard hooks
export function useProductManagerDashboardMetrics() {
  return useQuery({
    queryKey: ['productManager', 'dashboard', 'metrics'],
    queryFn: () => api.getProductManagerDashboardMetrics(),
    refetchInterval: 60000, // Every minute
  });
}

export function useProductManagerCategoryPerformance(days: number = 30) {
  return useQuery({
    queryKey: ['productManager', 'dashboard', 'category-performance', days],
    queryFn: () => api.getProductManagerCategoryPerformance(days),
    refetchInterval: 60000,
  });
}

export function useProductManagerStoreInventory() {
  return useQuery({
    queryKey: ['productManager', 'dashboard', 'store-inventory'],
    queryFn: () => api.getProductManagerStoreInventory(),
    refetchInterval: 60000,
  });
}

export function useProductManagerRecentProducts(limit: number = 10) {
  return useQuery({
    queryKey: ['productManager', 'dashboard', 'recent-products', limit],
    queryFn: () => api.getProductManagerRecentProducts(limit),
    refetchInterval: 60000,
  });
}

// Product Manager - Master Products hooks
export function useProductManagerProducts(params?: { page?: number; page_size?: number; search?: string; status?: string; category?: string; subcategory?: string }) {
  return useQuery({
    queryKey: ['productManager', 'products', params],
    queryFn: () => api.getProductManagerProducts(params),
  });
}

export function useProductManagerProduct(productId: string) {
  return useQuery({
    queryKey: ['productManager', 'product', productId],
    queryFn: () => api.getProductManagerProduct(productId),
    enabled: !!productId,
  });
}

export function useCreateProductManagerProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProductCreate) => api.createProductManagerProduct(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

export function useUpdateProductManagerProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, data }: { productId: string; data: ProductUpdate }) => api.updateProductManagerProduct(productId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

export function useDeleteProductManagerProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) => api.deleteProductManagerProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

// Product Manager - Store Products hooks
export function useProductManagerStoreProducts(storeId: string, params?: { page?: number; page_size?: number; search?: string; category?: string; available_only?: boolean }) {
  return useQuery({
    queryKey: ['productManager', 'storeProducts', storeId, params],
    queryFn: () => api.getProductManagerStoreProducts(storeId, params),
    enabled: !!storeId,
  });
}

export function useCreateProductManagerStoreProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storeId, data }: { storeId: string; data: StoreProductCreate }) => api.createProductManagerStoreProduct(storeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'storeProducts'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

export function useUpdateProductManagerStoreProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storeId, storeProductId, data }: { storeId: string; storeProductId: string; data: StoreProductUpdate }) => api.updateProductManagerStoreProduct(storeId, storeProductId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'storeProducts'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

export function useDeleteProductManagerStoreProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storeId, storeProductId }: { storeId: string; storeProductId: string }) => api.deleteProductManagerStoreProduct(storeId, storeProductId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['productManager', 'storeProducts'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'metrics'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'category-performance'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'store-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['productManager', 'dashboard', 'recent-products'] });
    },
  });
}

// Product Manager - Stores hooks
export function useProductManagerStores(params?: { page?: number; page_size?: number }) {
  return useQuery({
    queryKey: ['productManager', 'stores', params],
    queryFn: () => api.getProductManagerStores(params),
  });
}

// Product Manager - Categories hooks
export function useProductManagerCategories() {
  return useQuery({
    queryKey: ['productManager', 'categories'],
    queryFn: () => api.getProductManagerCategories(),
  });
}

export function useProductManagerCategoryProducts(categoryName: string, params?: { page?: number; page_size?: number; status?: string; subcategory?: string }) {
  return useQuery({
    queryKey: ['productManager', 'categoryProducts', categoryName, params],
    queryFn: () => api.getProductManagerCategoryProducts(categoryName, params),
    enabled: !!categoryName,
  });
}

// Product Manager - Barcodes hooks
export function useProductManagerBarcodes(params?: { page?: number; page_size?: number; search?: string; type?: string; status?: string }) {
  return useQuery({
    queryKey: ['productManager', 'barcodes', params],
    queryFn: () => api.getProductManagerBarcodes(params),
  });
}

export function useProductManagerUnassignedBarcodes() {
  return useQuery({
    queryKey: ['productManager', 'barcodes', 'unassigned'],
    queryFn: () => api.getProductManagerUnassignedBarcodes(),
  });
}

// Store Manager hooks
export function useStoreReports(storeId: string, params?: {
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
}) {
  return useQuery({
    queryKey: ['store', 'reports', storeId, params],
    queryFn: () => api.getStoreReports(storeId, params),
    enabled: !!storeId,
  });
}

export function useStoreMetrics(storeId: string, params?: {
  start_date?: string;
  end_date?: string;
}) {
  return useQuery({
    queryKey: ['store', 'metrics', storeId, params],
    queryFn: () => api.getStoreMetrics(storeId, params),
    enabled: !!storeId,
  });
}

// Health check
export function useHealthCheck() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => api.healthCheck(),
    refetchInterval: 30000, // Every 30 seconds
  });
}

// Admin Dashboard hooks
export function useAdminDashboardMetrics() {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'metrics'],
    queryFn: () => api.getAdminDashboardMetrics(),
    refetchInterval: 60000, // Every minute
  });
}

export function useAdminRevenueChart(days: number = 7) {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'charts', 'revenue', days],
    queryFn: () => api.getAdminRevenueChart(days),
    refetchInterval: 60000,
  });
}

export function useAdminOrdersChart(days: number = 7) {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'charts', 'orders', days],
    queryFn: () => api.getAdminOrdersChart(days),
    refetchInterval: 60000,
  });
}

export function useAdminPaymentsChart(days: number = 7) {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'charts', 'payments', days],
    queryFn: () => api.getAdminPaymentsChart(days),
    refetchInterval: 60000,
  });
}

export function useAdminCheckoutPassesChart(days: number = 7) {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'charts', 'checkout-passes', days],
    queryFn: () => api.getAdminCheckoutPassesChart(days),
    refetchInterval: 60000,
  });
}

export function useAdminRecentActivity(limit: number = 10) {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'recent-activity', limit],
    queryFn: () => api.getAdminRecentActivity(limit),
    refetchInterval: 60000,
  });
}

// Admin stores hooks
export function useAdminStores(params?: { page?: number; page_size?: number }) {
  return useQuery({
    queryKey: ['admin', 'stores', params],
    queryFn: () => api.getAdminStores(params),
  });
}

export function useCreateAdminStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Store>) => api.createAdminStore(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'stores'] });
    },
  });
}

export function useUpdateAdminStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storeId, data }: { storeId: string; data: Partial<Store> }) => api.updateAdminStore(storeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'stores'] });
    },
  });
}

export function useDeleteAdminStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (storeId: string) => api.deleteAdminStore(storeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'stores'] });
    },
  });
}

// Admin settings hooks
export function useAdminSettings() {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => api.getAdminSettings(),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, any>) => api.updateAdminSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
  });
}

// Admin health detailed hook
export function useAdminHealthDetailed() {
  return useQuery({
    queryKey: ['admin', 'health', 'detailed'],
    queryFn: () => api.getAdminHealthDetailed(),
    refetchInterval: 60000, // Every minute
  });
}

// Store Manager dashboard hook
export function useStoreDashboard(storeId: string, params?: {
  date_from?: string;
  date_to?: string;
}) {
  const queryKey = useMemo(() => ['store', 'dashboard', storeId, params?.date_from, params?.date_to], [storeId, params?.date_from, params?.date_to]);
  return useQuery({
    queryKey,
    queryFn: () => api.getStoreDashboard(storeId, params),
    enabled: !!storeId,
  });
}

// Store Manager orders report hook
export function useStoreOrdersReport(storeId: string, params?: {
  page?: number;
  page_size?: number;
  status?: string;
  payment_status?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}) {
  const queryKey = useMemo(() => ['store', 'orders-report', storeId, params?.page, params?.page_size, params?.status, params?.payment_status, params?.date_from, params?.date_to, params?.search], [storeId, params?.page, params?.page_size, params?.status, params?.payment_status, params?.date_from, params?.date_to, params?.search]);
  return useQuery({
    queryKey,
    queryFn: () => api.getStoreOrdersReport(storeId, params),
    enabled: !!storeId,
  });
}

// Store Manager transactions report hook
export function useStoreTransactionsReport(storeId: string, params?: {
  page?: number;
  page_size?: number;
  status?: string;
  method?: string;
  provider?: string;
  date_from?: string;
  date_to?: string;
}) {
  const queryKey = useMemo(() => ['store', 'transactions-report', storeId, params?.page, params?.page_size, params?.status, params?.method, params?.provider, params?.date_from, params?.date_to], [storeId, params?.page, params?.page_size, params?.status, params?.method, params?.provider, params?.date_from, params?.date_to]);
  return useQuery({
    queryKey,
    queryFn: () => api.getStoreTransactionsReport(storeId, params),
    enabled: !!storeId,
  });
}

// Store Manager revenue report hook
export function useStoreRevenueReport(storeId: string, params?: {
  date_from?: string;
  date_to?: string;
}) {
  const queryKey = useMemo(() => ['store', 'revenue-report', storeId, params?.date_from, params?.date_to], [storeId, params?.date_from, params?.date_to]);
  return useQuery({
    queryKey,
    queryFn: () => api.getStoreRevenueReport(storeId, params),
    enabled: !!storeId,
  });
}

// Store Manager staff hook
export function useStoreStaff(storeId: string, params?: {
  page?: number;
  page_size?: number;
  role?: string;
  status?: string;
  search?: string;
}) {
  const queryKey = useMemo(() => ['store', 'staff', storeId, params?.page, params?.page_size, params?.role, params?.status, params?.search], [storeId, params?.page, params?.page_size, params?.role, params?.status, params?.search]);
  return useQuery({
    queryKey,
    queryFn: () => api.getStoreStaff(storeId, params),
    enabled: !!storeId,
  });
}

// Store Manager update store settings hook
export function useUpdateStoreSettings(storeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, any>) => api.updateStoreSettings(storeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store', 'staff', storeId] });
    },
  });
}