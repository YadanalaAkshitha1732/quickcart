import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiError, AuthResponse, RoleName, CheckoutRequest, RetryPaymentRequest, Store, PaginatedResponse } from '../types';

// Use relative URL so Vite proxy works on mobile (network IP)
// In production, VITE_API_URL should be set to the full API URL
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Backend login response format
interface BackendLoginResponse {
  user: AuthResponse['user'];
  role: RoleName;
  tokens: {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
  };
}

class ApiClient {
  private client: AxiosInstance;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.setupInterceptors();
    this.loadTokensFromStorage();
  }

  private loadTokensFromStorage() {
    try {
      this.accessToken = localStorage.getItem('access_token');
      this.refreshToken = localStorage.getItem('refresh_token');
    } catch {
      // localStorage not available
    }
  }

  private saveTokensToStorage(accessToken: string, refreshToken: string) {
    try {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
    } catch {
      // localStorage not available
    }
  }

  private clearTokensFromStorage() {
    try {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    } catch {
      // localStorage not available
    }
  }

  private setupInterceptors() {
    // Request interceptor to add auth header
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<ApiError>) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // Skip refresh for requests that explicitly opt out (e.g., getMe)
        // Use .get() for AxiosHeaders compatibility (axios v1.x)
        const skipRefresh = originalRequest.headers?.get?.('X-Skip-Refresh') ?? originalRequest.headers?.['X-Skip-Refresh'];
        if (skipRefresh) {
          return Promise.reject(error);
        }

        // If error is 401 and we haven't retried yet
        if (error.response?.status === 401 && !originalRequest._retry && this.refreshToken) {
          originalRequest._retry = true;

          if (this.isRefreshing) {
            // Wait for token refresh
            return new Promise((resolve, reject) => {
              this.refreshSubscribers.push((token: string) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(this.client(originalRequest));
              });
            });
          }

          this.isRefreshing = true;

          try {
            const response = await this.refreshAccessToken();
            const { access_token, refresh_token } = response.data;

            this.setTokens(access_token, refresh_token);
            this.refreshSubscribers.forEach((callback) => callback(access_token));
            this.refreshSubscribers = [];

            originalRequest.headers.Authorization = `Bearer ${access_token}`;
            return this.client(originalRequest);
          } catch (refreshError) {
            this.refreshSubscribers = [];
            this.clearTokens();
            // Don't redirect here - let the query/AuthContext handle it
            // This avoids race conditions between interceptor redirect and query handling
            return Promise.reject(refreshError);
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async refreshAccessToken(): Promise<{ data: AuthResponse }> {
    return this.client.post('/auth/refresh', {
      refresh_token: this.refreshToken,
    });
  }

  setTokens(accessToken: string, refreshToken: string) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.saveTokensToStorage(accessToken, refreshToken);
  }

  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    this.clearTokensFromStorage();
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await this.client.post<BackendLoginResponse>('/auth/login', { email, password });
    this.setTokens(response.data.tokens.access_token, response.data.tokens.refresh_token);
    // Return in the format expected by the frontend (AuthResponse)
    return {
      access_token: response.data.tokens.access_token,
      refresh_token: response.data.tokens.refresh_token,
      token_type: response.data.tokens.token_type,
      user: response.data.user,
      role: response.data.role,
    };
  }

  async register(data: { email: string; password: string; first_name: string; last_name: string; phone?: string }): Promise<AuthResponse> {
    const response = await this.client.post<{ user: AuthResponse['user']; tokens: { access_token: string; refresh_token: string; token_type: string; expires_in: number } }>('/auth/register', data);
    this.setTokens(response.data.tokens.access_token, response.data.tokens.refresh_token);
    return {
      access_token: response.data.tokens.access_token,
      refresh_token: response.data.tokens.refresh_token,
      token_type: response.data.tokens.token_type,
      user: response.data.user,
    };
  }

  async logout(): Promise<void> {
    try {
      await this.client.post('/auth/logout');
    } finally {
      this.clearTokens();
    }
  }

  async getMe(): Promise<{ user: any } | null> {
    try {
      // Use a direct call with a header to skip the refresh interceptor
      // This avoids the async refresh flow blocking the query
      const response = await this.client.get('/auth/me', {
        headers: { 'X-Skip-Refresh': 'true' }
      });
      // Backend returns user data directly with role and store_id at top level
      // Wrap in { user: ... } for compatibility with existing code
      return { user: response.data };
    } catch (error: any) {
      // If unauthorized (401), return null instead of throwing
      // This allows the query to succeed with null data, which AuthContext can handle
      if (error.response?.status === 401) {
        return null;
      }
      throw error;
    }
  }

  // Store endpoints
  async getStores(params?: { page?: number; page_size?: number }) {
    const response = await this.client.get('/stores', { params });
    return response.data;
  }

  async getStore(storeId: string) {
    const response = await this.client.get(`/stores/${storeId}`);
    return response.data;
  }

  // Product endpoints (customer-facing)
  async getProducts(storeId: string, params?: {
    page?: number;
    page_size?: number;
    search?: string;
    category?: string;
    is_available?: boolean;
  }) {
    const response = await this.client.get(`/stores/${storeId}/products/catalog`, { params });
    return response.data;
  }

  async getProductByBarcode(storeId: string, barcode: string) {
    const response = await this.client.get(`/stores/${storeId}/products/catalog/barcode/${barcode}`);
    return response.data;
  }

  async createProduct(storeId: string, data: any) {
    const response = await this.client.post(`/stores/${storeId}/products`, data);
    return response.data;
  }

  async updateProduct(storeId: string, productId: string, data: any) {
    const response = await this.client.patch(`/stores/${storeId}/products/${productId}`, data);
    return response.data;
  }

  async deleteProduct(storeId: string, productId: string) {
    const response = await this.client.delete(`/stores/${storeId}/products/${productId}`);
    return response.data;
  }

  // Cart endpoints
  async getCart() {
    const response = await this.client.get('/cart');
    return response.data;
  }

  async addToCart(data: { store_product_id: string; quantity: number }) {
    const response = await this.client.post('/cart/items', data);
    return response.data;
  }

  async updateCartItem(itemId: string, quantity: number) {
    const response = await this.client.patch(`/cart/items/${itemId}`, { quantity });
    return response.data;
  }

  async removeFromCart(itemId: string) {
    const response = await this.client.delete(`/cart/items/${itemId}`);
    return response.data;
  }

  async clearCart() {
    const response = await this.client.delete('/cart');
    return response.data;
  }

  // Order endpoints
  async getOrders(params?: { page?: number; page_size?: number; status?: string }) {
    const response = await this.client.get('/orders', { params });
    return response.data;
  }

  async getOrder(orderId: string) {
    const response = await this.client.get(`/orders/${orderId}`);
    return response.data;
  }

  async checkout(data: CheckoutRequest) {
    const response = await this.client.post('/orders/checkout', data);
    return response.data;
  }

  async retryPayment(orderId: string, data: RetryPaymentRequest) {
    const response = await this.client.post(`/orders/${orderId}/retry-payment`, data);
    return response.data;
  }

  // Payment endpoints
  async initiatePayment(paymentId: string) {
    const response = await this.client.post(`/payments/${paymentId}/initiate`);
    return response.data;
  }

  async getPaymentStatus(paymentId: string) {
    const response = await this.client.get(`/payments/${paymentId}/status`);
    return response.data;
  }

  async demoPayment(paymentId: string, success: boolean) {
    const endpoint = success ? `/payments/${paymentId}/demo/success` : `/payments/${paymentId}/demo/fail`;
    const response = await this.client.post(endpoint);
    return response.data;
  }

  // Invoice endpoints
  async getInvoice(orderId: string) {
    const response = await this.client.get(`/invoices/${orderId}`);
    return response.data;
  }

  async downloadInvoice(orderId: string) {
    const response = await this.client.get(`/invoices/${orderId}/download`);
    return response.data;
  }

  // Checkout pass endpoints
  async getCheckoutPass(orderId: string) {
    const response = await this.client.get(`/orders/${orderId}/checkout-pass`);
    return response.data;
  }

  // New endpoint that creates checkout pass with encryption if needed
  async getOrCreateCheckoutPass(orderId: string) {
    const response = await this.client.get(`/checkout-passes/order/${orderId}`);
    return response.data;
  }

  async getCheckoutPassToken(orderId: string) {
    const response = await this.client.post(`/checkout-passes/order/${orderId}/token`);
    return response.data;
  }

  // Exit verification endpoints (security staff)
  async verifyExitPass(token: string, deviceId?: string) {
    const response = await this.client.post('/exit/verify', { token, device_id: deviceId });
    return response.data;
  }

  async getExitLogs(params?: {
    page?: number;
    page_size?: number;
    result?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/exit/logs', { params });
    return response.data;
  }

  async revokeCheckoutPass(passId: string, reason: string) {
    const response = await this.client.post(`/exit/passes/${passId}/revoke`, { reason });
    return response.data;
  }

  // Admin endpoints
  async getUsers(params?: { page?: number; page_size?: number; role?: string; store_id?: string }) {
    const response = await this.client.get('/admin/users', { params });
    return response.data;
  }

  async updateUserRole(userId: string, roleId: string, storeId?: string) {
    const response = await this.client.post(`/admin/users/${userId}/roles`, { role_id: roleId, store_id: storeId });
    return response.data;
  }

  async removeUserRole(userId: string, roleId: string) {
    const response = await this.client.delete(`/admin/users/${userId}/roles/${roleId}`);
    return response.data;
  }

  async getRoles() {
    const response = await this.client.get('/admin/roles');
    return response.data;
  }

  async getAuditLogs(params?: {
    page?: number;
    page_size?: number;
    action?: string;
    entity_type?: string;
    store_id?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/admin/audit-logs', { params });
    return response.data;
  }

  // Product Manager endpoints - Master Products
  async getProductManagerProducts(params?: { page?: number; page_size?: number; search?: string; status?: string; category?: string; subcategory?: string }) {
    const response = await this.client.get('/products/master', { params });
    return response.data;
  }

  async createProductManagerProduct(data: any) {
    const response = await this.client.post('/products/master', data);
    return response.data;
  }

  async getProductManagerProduct(productId: string) {
    const response = await this.client.get(`/products/master/${productId}`);
    return response.data;
  }

  async updateProductManagerProduct(productId: string, data: any) {
    const response = await this.client.patch(`/products/master/${productId}`, data);
    return response.data;
  }

  async deleteProductManagerProduct(productId: string) {
    const response = await this.client.delete(`/products/master/${productId}`);
    return response.data;
  }

  // Product Manager endpoints - Store Products
  async getProductManagerStoreProducts(storeId: string, params?: { page?: number; page_size?: number; search?: string; category?: string; available_only?: boolean }) {
    const response = await this.client.get(`/products/stores/${storeId}/products`, { params });
    return response.data;
  }

  async createProductManagerStoreProduct(storeId: string, data: any) {
    const response = await this.client.post(`/products/stores/${storeId}/products`, data);
    return response.data;
  }

  async updateProductManagerStoreProduct(storeId: string, storeProductId: string, data: any) {
    const response = await this.client.patch(`/products/stores/${storeId}/products/${storeProductId}`, data);
    return response.data;
  }

  async deleteProductManagerStoreProduct(storeId: string, storeProductId: string) {
    const response = await this.client.delete(`/products/stores/${storeId}/products/${storeProductId}`);
    return response.data;
  }

  // Product Manager endpoints - Categories
  async getProductManagerCategories() {
    const response = await this.client.get('/products/categories');
    return response.data;
  }

  async getProductManagerCategoryProducts(categoryName: string, params?: { page?: number; page_size?: number; status?: string; subcategory?: string }) {
    const response = await this.client.get(`/products/categories/${categoryName}/products`, { params });
    return response.data;
  }

  // Product Manager endpoints - Barcodes
  async getProductManagerBarcodes(params?: { page?: number; page_size?: number; search?: string; type?: string; status?: string }) {
    const response = await this.client.get('/products/barcodes', { params });
    return response.data;
  }

  async getProductManagerUnassignedBarcodes() {
    const response = await this.client.get('/products/barcodes/unassigned');
    return response.data;
  }

  // Product Manager Dashboard endpoints
  async getProductManagerDashboardMetrics() {
    const response = await this.client.get('/products/dashboard/metrics');
    return response.data;
  }

  async getProductManagerCategoryPerformance(days: number = 30) {
    const response = await this.client.get('/products/dashboard/category-performance', { params: { days } });
    return response.data;
  }

  async getProductManagerStoreInventory() {
    const response = await this.client.get('/products/dashboard/store-inventory');
    return response.data;
  }

  async getProductManagerRecentProducts(limit: number = 10) {
    const response = await this.client.get('/products/dashboard/recent-products', { params: { limit } });
    return response.data;
  }

  // Product Manager - Stores
  async getProductManagerStores(params?: { page?: number; page_size?: number }) {
    const response = await this.client.get('/products/stores', { params });
    return response.data;
  }

  // Store Manager endpoints
  async getStoreReports(storeId: string, params?: {
    start_date?: string;
    end_date?: string;
    page?: number;
    page_size?: number;
  }) {
    const response = await this.client.get(`/stores/${storeId}/reports`, { params });
    return response.data;
  }

  async getStoreMetrics(storeId: string, params?: {
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/metrics`, { params });
    return response.data;
  }

  // Store Manager dashboard endpoint
  async getStoreDashboard(storeId: string, params?: {
    date_from?: string;
    date_to?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/reports/dashboard`, { params });
    return response.data;
  }

  // Store Manager orders report endpoint
  async getStoreOrdersReport(storeId: string, params?: {
    page?: number;
    page_size?: number;
    status?: string;
    payment_status?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/reports/orders`, { params });
    return response.data;
  }

  // Store Manager transactions report endpoint
  async getStoreTransactionsReport(storeId: string, params?: {
    page?: number;
    page_size?: number;
    status?: string;
    method?: string;
    provider?: string;
    date_from?: string;
    date_to?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/reports/transactions`, { params });
    return response.data;
  }

  // Store Manager revenue report endpoint
  async getStoreRevenueReport(storeId: string, params?: {
    date_from?: string;
    date_to?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/reports/revenue`, { params });
    return response.data;
  }

  // Store Manager staff endpoint
  async getStoreStaff(storeId: string, params?: {
    page?: number;
    page_size?: number;
    role?: string;
    status?: string;
    search?: string;
  }) {
    const response = await this.client.get(`/stores/${storeId}/staff`, { params });
    return response.data;
  }

  // Store Manager store settings endpoint
  async updateStoreSettings(storeId: string, data: {
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
    phone?: string;
    email?: string;
    timezone?: string;
    currency?: string;
    settings?: Record<string, any>;
  }) {
    const response = await this.client.patch(`/stores/${storeId}`, data);
    return response.data;
  }

  // Health check
  async healthCheck() {
    const response = await this.client.get('/health');
    return response.data;
  }

  // Admin dashboard endpoints
  async getAdminDashboardMetrics() {
    const response = await this.client.get('/admin/dashboard/metrics');
    return response.data;
  }

  async getAdminRevenueChart(days: number = 7) {
    const response = await this.client.get('/admin/dashboard/charts/revenue', { params: { days } });
    return response.data;
  }

  async getAdminOrdersChart(days: number = 7) {
    const response = await this.client.get('/admin/dashboard/charts/orders', { params: { days } });
    return response.data;
  }

  async getAdminPaymentsChart(days: number = 7) {
    const response = await this.client.get('/admin/dashboard/charts/payments', { params: { days } });
    return response.data;
  }

  async getAdminCheckoutPassesChart(days: number = 7) {
    const response = await this.client.get('/admin/dashboard/charts/checkout-passes', { params: { days } });
    return response.data;
  }

  async getAdminRecentActivity(limit: number = 10) {
    const response = await this.client.get('/admin/dashboard/recent-activity', { params: { limit } });
    return response.data;
  }

  // Admin stores endpoints
  async getAdminStores(params?: { page?: number; page_size?: number }) {
    const response = await this.client.get<PaginatedResponse<Store>>('/admin/stores', { params });
    return response.data;
  }

  async createAdminStore(data: Partial<Store>) {
    const response = await this.client.post<Store>('/admin/stores', data);
    return response.data;
  }

  async updateAdminStore(storeId: string, data: Partial<Store>) {
    const response = await this.client.patch<Store>(`/admin/stores/${storeId}`, data);
    return response.data;
  }

  async deleteAdminStore(storeId: string) {
    const response = await this.client.delete(`/admin/stores/${storeId}`);
    return response.data;
  }

  // Admin settings endpoints
  async getAdminSettings() {
    const response = await this.client.get('/admin/settings');
    return response.data;
  }

  async updateAdminSettings(data: Record<string, any>) {
    const response = await this.client.patch('/admin/settings', data);
    return response.data;
  }

  // Admin health detailed endpoint
  async getAdminHealthDetailed() {
    const response = await this.client.get('/admin/health/detailed');
    return response.data;
  }
}

export const api = new ApiClient();
export default api;