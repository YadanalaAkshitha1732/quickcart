/** Type definitions for QuickCart frontend */

export interface User {
  id: string;
  email: string;
  phone?: string;
  first_name: string;
  last_name: string;
  full_name: string;
  status: 'active' | 'inactive' | 'suspended' | 'pending_verification';
  email_verified: boolean;
  phone_verified: boolean;
  last_login_at?: string;
  created_at: string;
  updated_at: string;
  role: RoleName | null;
  store_id?: string;
  is_active?: boolean;
}

export type RoleName =
  | 'CUSTOMER'
  | 'SECURITY'
  | 'ADMIN'
  | 'PRODUCT_MANAGER'
  | 'STORE_MANAGER';

export interface Role {
  id: string;
  name: RoleName;
  description?: string;
  created_at: string;
}

export interface Store {
  id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country: string;
  phone?: string;
  email?: string;
  timezone: string;
  currency: string;
  status: 'active' | 'inactive';
  is_default: boolean;
  settings?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  description?: string;
  unit: string;
  tax_category: string;
  tax_rate: number;
  image_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreProduct {
  id: string;
  store_id: string;
  product_id: string;
  product: Product;
  price: number;
  compare_at_price?: number;
  stock_quantity: number;
  reorder_level: number;
  is_available: boolean;
  discount_percent: number;
  discount_start?: string;
  discount_end?: string;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  id: string;
  cart_id: string;
  store_product_id: string;
  store_product: StoreProduct;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
  updated_at: string;
}

export interface CartSummary {
  item_count: number;
  subtotal: number;
  discount_total: number;
  estimated_tax: number;
  estimated_total: number;
  currency: string;
}

export interface Cart {
  id: string;
  customer_id: string;
  store_id: string;
  items: CartItem[];
  summary: CartSummary;
  status: 'active' | 'converted' | 'abandoned';
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  product_barcode: string;
  unit_price: number;
  quantity: number;
  discount_percent: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  store_id: string;
  store?: Store;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded' | 'partially_refunded';
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  currency: string;
  item_count: number;
  items: OrderItem[];
  paid_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  payment_id: string;
  order_id: string;
  provider: string;
  provider_reference?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded';
  idempotency_key?: string;
  metadata?: Record<string, unknown>;
  initiated_at?: string;
  paid_at?: string;
  completed_at?: string;
  failed_at?: string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  order_id: string;
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  store_name: string;
  store_address?: string;
  store_gstin?: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  currency: string;
  payment_method?: string;
  payment_reference?: string;
  items: InvoiceItem[];
  issued_at: string;
  created_at: string;
}

export interface InvoiceItem {
  product_name: string;
  product_sku: string;
  product_barcode: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

export interface CheckoutPass {
  id: string;
  order_id: string;
  token?: string;
  token_hash: string;
  qr_code_url: string; // Base64 PNG data URL for the QR code
  status: 'active' | 'used' | 'expired' | 'revoked';
  expires_at: string;
  used_at?: string;
  used_by_staff_id?: string;
  used_by_device_id?: string;
  revoked_at?: string;
  revoked_reason?: string;
  created_at: string;
}

export interface ExitLog {
  id: string;
  checkout_pass_id?: string;
  order_id?: string;
  staff_id: string;
  device_id?: string;
  result: ExitResult;
  reason: string;
  token_provided: boolean;
  correlation_id: string;
  exit_metadata?: Record<string, unknown>;
  created_at: string;
}

export type ExitResult =
  | 'AUTHORIZED'
  | 'DENIED_INVALID'
  | 'DENIED_EXPIRED'
  | 'DENIED_USED'
  | 'DENIED_REVOKED'
  | 'DENIED_UNPAID'
  | 'DENIED_CANCELLED'
  | 'DENIED_STORE_MISMATCH'
  | 'ERROR';

export interface ExitVerifyRequest {
  token: string;
  device_id?: string;
}

export interface ExitVerifyResponse {
  authorized: boolean;
  result: ExitResult;
  reason: string;
  order_number?: string;
  total?: number;
  currency?: string;
  customer_name?: string;
  pass_expires_at?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface PaginationParams {
  page?: number;
  page_size?: number;
}

export interface ApiError {
  detail: string;
  status_code?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
  role?: RoleName;
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: RoleName;
  store_id?: string;
  exp: number;
  iat: number;
  type: 'access' | 'refresh';
  jti: string;
}

export interface BarcodeScanResult {
  barcode: string;
  product: StoreProduct;
}

export interface CartAddRequest {
  store_product_id: string;
  quantity: number;
}

export interface CartUpdateRequest {
  quantity: number;
}

export interface CheckoutRequest {
  store_id: string;
  idempotency_key?: string;
  notes?: string;
}

export interface CheckoutResponse {
  order: Order;
  payment_id: string;
  payment_client_token?: string;
  payment_url?: string;
  requires_payment: boolean;
}

export interface PaymentInitiateResponse {
  payment_id: string;
  payment_url?: string;
  checkout_token?: string;
  demo_mode?: boolean;
  message?: string;
}

export interface DemoPaymentRequest {
  payment_id: string;
  success: boolean;
}

export interface RetryPaymentRequest {
  store_id: string;
  idempotency_key?: string;
}

export interface ProductCreate {
  sku: string;
  barcode: string;
  name: string;
  description?: string;
  unit?: string;
  tax_category?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  status?: string;
}

export interface ProductUpdate {
  sku?: string;
  barcode?: string;
  name?: string;
  description?: string;
  unit?: string;
  tax_category?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  status?: string;
}

export interface StoreProductCreate {
  product_id: string;
  price: number;
  compare_at_price?: number;
  stock_quantity: number;
  min_stock_level: number;
  is_available: boolean;
  discount_percent?: number;
  discount_start?: string;
  discount_end?: string;
}

export interface StoreProductUpdate {
  price?: number;
  compare_at_price?: number;
  stock_quantity?: number;
  min_stock_level?: number;
  is_available?: boolean;
  discount_percent?: number;
  discount_start?: string;
  discount_end?: string;
}