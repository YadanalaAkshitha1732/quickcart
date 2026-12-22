import { useState, useRef, useEffect, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { useProductByBarcode } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useAddToCart } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input } from '../../components/ui';
import { Camera, Barcode, CheckCircle, X, Loader2, Package, Plus, Eye, Zap, Settings, VideoOff, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { formatCurrency } from '../../utils/format';

export function ScannerPage() {
  const { storeId } = useAuth();
  const { showToast } = useToast();
  const addToCartMutation = useAddToCart();

  // Show message if storeId is not available
  if (!storeId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="text-center py-12">
          <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-surface-900 mb-2">No store selected</h2>
          <p className="text-surface-500">Please select a store to scan products</p>
        </div>
      </div>
    );
  }

  const [scanner, setScanner] = useState<Html5Qrcode | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannedProduct, setScannedProduct] = useState<any>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [secureContext, setSecureContext] = useState(false);
  const scannerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastScanTime = useRef<number>(0);
  const isMounted = useRef(true);
  const scannerInitialized = useRef(false);

  // Debug: Log every render
  console.log('[ScannerPage] RENDER, scannedProduct:', scannedProduct, 'showProductModal:', showProductModal, 'lastScanned:', lastScanned);

  const { data: productData, isLoading: productLoading, refetch: refetchProduct } = useProductByBarcode(
    storeId || '',
    lastScanned || '',
    { enabled: !!lastScanned && !!storeId }
  );

  // Debug: Log when product data changes
  useEffect(() => {
    console.log('[ScannerPage] productData:', productData, 'productLoading:', productLoading, 'lastScanned:', lastScanned, 'storeId:', storeId);
  }, [productData, productLoading, lastScanned, storeId]);

  // Check if we're in a secure context (required for camera access)
  useEffect(() => {
    setSecureContext(window.isSecureContext);
  }, []);

  // Initialize scanner once on mount
  useEffect(() => {
    isMounted.current = true;

    if (!scannerRef.current || scannerInitialized.current) return;

    // Create the scanner element if it doesn't exist
    let scannerEl = document.getElementById('qr-reader');
    if (!scannerEl) {
      scannerEl = document.createElement('div');
      scannerEl.id = 'qr-reader';
      if (scannerRef.current) {
        scannerRef.current.appendChild(scannerEl);
      }
    }

    const html5Qrcode = new Html5Qrcode('qr-reader');
    setScanner(html5Qrcode);
    scannerInitialized.current = true;

    return () => {
      isMounted.current = false;
      if (html5Qrcode && html5Qrcode.isScanning) {
        html5Qrcode.stop().catch(() => {});
      }
      // Don't let html5-qrcode clean up the DOM - we'll handle it
      try {
        html5Qrcode.clear?.();
      } catch {}
    };
  }, []);

  const startScanning = useCallback(async () => {
    if (!scanner || !storeId || !scannerRef.current) return;

    // Check secure context
    if (!secureContext) {
      setPermissionError('Camera access requires a secure context (HTTPS or localhost). Use manual entry or access via localhost.');
      return;
    }

    setPermissionError(null);
    setScannerError(null);

    try {
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        (decodedText, decodedResult) => {
          // Debounce rapid scans
          const now = Date.now();
          if (now - lastScanTime.current < 2000) return;
          lastScanTime.current = now;

          handleBarcodeScanned(decodedText);
        },
        (error) => {
          // Ignore scanning errors (no QR code found, etc.)
        }
      );
      setIsScanning(true);
    } catch (err: any) {
      if (err.name === 'NotAllowedError' || err.message?.includes('permission')) {
        setPermissionError('Camera permission denied. Please allow camera access or use manual entry below.');
      } else if (err.name === 'NotSupportedError' || err.message?.includes('secure context') || err.message?.includes('NotSupportedError')) {
        setPermissionError('Camera not supported in this environment. Please use manual entry or access via HTTPS/localhost.');
      } else {
        setScannerError('Failed to start scanner. Please try again or use manual entry.');
      }
      console.error('Scanner error:', err);
    }
  }, [scanner, storeId, secureContext]);

  const stopScanning = useCallback(async () => {
    if (!scanner || !isScanning) return;
    try {
      await scanner.stop();
      setIsScanning(false);
    } catch (err) {
      console.error('Stop scanner error:', err);
    }
  }, [scanner, isScanning]);

  const handleBarcodeScanned = (barcode: string) => {
    setLastScanned(barcode);
    setScannedProduct(null);
    // Product will be fetched via useProductByBarcode
  };

  const handleManualScan = () => {
    if (!manualBarcode.trim()) return;
    handleBarcodeScanned(manualBarcode.trim());
    setManualBarcode('');
  };

  // When product data is fetched
  useEffect(() => {
    console.log('[ScannerPage] useEffect RUNNING, productData:', productData, 'store_product:', productData?.store_product);
    if (!isMounted.current) return;

    if (productData?.store_product) {
      console.log('[ScannerPage] Setting scannedProduct and showProductModal');
      setScannedProduct(productData.store_product);
      setShowProductModal(true);
      // Add haptic feedback if available
      if ('vibrate' in navigator) {
        navigator.vibrate(50);
      }
    } else if (lastScanned && !productLoading && productData === undefined) {
      showToast({
        type: 'warning',
        title: 'Product not found',
        message: `No product found for barcode: ${lastScanned}`
      });
      setLastScanned(null);
    }
  }, [productData, productLoading, lastScanned, showToast]);

  const addToCart = () => {
    if (!scannedProduct) return;
    addToCartMutation.mutate(
      { store_product_id: scannedProduct.id, quantity: 1 },
      {
        onSuccess: () => {
          showToast({ type: 'success', title: 'Added to cart', message: `${scannedProduct.product.name} added` });
          setShowProductModal(false);
          setLastScanned(null);
          setScannedProduct(null);
        },
        onError: (error: any) => {
          showToast({ type: 'error', title: 'Failed to add', message: error.response?.data?.detail || 'Could not add to cart' });
        }
      }
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <Camera className="w-5 h-5 text-primary-600" aria-hidden="true" />
          </span>
          Barcode Scanner
        </h1>
        <p className="text-surface-500">Scan product barcodes to add items to your cart</p>
      </div>

      {/* Camera Scanner */}
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-surface-200">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-surface-600" aria-hidden="true" />
              Camera Scanner
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className={clsx(
                'px-2 py-1 rounded-full text-xs font-medium',
                isScanning ? 'bg-green-100 text-green-700' : 'bg-surface-100 text-surface-600'
              )}>
                {isScanning ? 'Active' : 'Stopped'}
              </span>
              <Button
                variant={isScanning ? 'secondary' : 'primary'}
                size="sm"
                onClick={isScanning ? stopScanning : startScanning}
                disabled={!storeId || productLoading || !scanner}
              >
                {isScanning ? (
                  <>
                    <X className="w-4 h-4" aria-hidden="true" />
                    Stop
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    Start
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div ref={scannerRef} className="w-full aspect-video bg-black relative min-h-[300px]">
            {scanner && (
              <div id={`qr-reader-${scannerInitialized.current ? Date.now() : 'init'}`} className="w-full h-full" />
            )}
            {!isScanning && !scanner && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4">
                <VideoOff className="w-16 h-16 text-white/30 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium mb-2">Initializing scanner...</p>
              </div>
            )}
            {!isScanning && scanner && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4">
                <VideoOff className="w-16 h-16 text-white/30 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium mb-2">Camera scanner is stopped</p>
                <p className="text-white/50 text-center max-w-xs">
                  Click "Start" to begin scanning barcodes with your camera
                </p>
              </div>
            )}
            {permissionError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4 bg-red-900/90">
                <X className="w-12 h-12 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium mb-2">Camera Access Denied</p>
                <p className="text-white/80 text-center max-w-xs mb-4">{permissionError}</p>
                <Button variant="outline" onClick={() => { setPermissionError(null); }}>Dismiss</Button>
              </div>
            )}
            {scannerError && (
              <div className="absolute bottom-4 left-4 right-4">
                <div className="bg-red-900/90 text-white p-3 rounded-lg text-center text-sm">
                  {scannerError}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Manual Entry */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Barcode className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Manual Barcode Entry
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              label="Barcode"
              placeholder="Enter or paste barcode (EAN-13, UPC-A, Code-128, etc.)"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManualScan()}
              icon={<Barcode className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
            <Button onClick={handleManualScan} disabled={!manualBarcode.trim() || productLoading} size="lg">
              <Zap className="w-4 h-4" aria-hidden="true" />
              Look Up
            </Button>
          </div>
          <p className="text-xs text-surface-500 mt-2">
            Supported formats: EAN-13, UPC-A, UPC-E, Code-128, Code-39, QR Code, Data Matrix
          </p>
        </CardContent>
      </Card>

      {/* Tips */}
      <Card padding="md" className="bg-primary-50 border-primary-200">
        <CardContent className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="font-medium text-primary-900 mb-1">Scanning Tips</h4>
            <ul className="text-sm text-primary-700 space-y-1">
              <li>• Ensure good lighting on the barcode</li>
              <li>• Hold phone steady, 4-8 inches from barcode</li>
              <li>• Make sure entire barcode is in frame</li>
              <li>• Clean camera lens for better results</li>
              <li>• Use manual entry if camera fails</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={scannedProduct}
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        onAddToCart={addToCart}
        isAdding={addToCartMutation.isPending}
      />
    </div>
  );
}

// Product Detail Modal Component
function ProductDetailModal({
  product,
  isOpen,
  onClose,
  onAddToCart,
  isAdding
}: {
  product: any;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: () => void;
  isAdding: boolean;
}) {
  console.log('[ProductDetailModal] props:', { product, isOpen, isAdding });
  if (!product || !isOpen) return null;

  const storeProduct = product;
  const discountPercent = storeProduct.discount_percentage || storeProduct.discount_percent || 0;
  const discountPrice = discountPercent > 0
    ? Number(storeProduct.price) * (1 - discountPercent / 100)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl animate-slide-up">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="product-modal-title" className="text-xl font-semibold text-surface-900">Product Found</h2>
            <button
              onClick={onClose}
              className="p-1 text-surface-400 hover:text-surface-600 rounded-lg hover:bg-surface-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-start gap-4">
            <div className="w-24 h-24 rounded-xl bg-surface-50 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {storeProduct.product.image_url ? (
                <img src={storeProduct.product.image_url} alt={storeProduct.product.name} className="w-full h-full object-cover" />
              ) : (
                <Package className="w-10 h-10 text-surface-300" aria-hidden="true" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-surface-900">{storeProduct.product.name}</h3>
              <p className="text-sm text-surface-500">{storeProduct.product.sku}</p>
              <div className="flex items-baseline gap-2 mt-2">
                {discountPrice ? (
                  <>
                    <span className="text-xl font-bold text-surface-900">{formatCurrency(discountPrice)}</span>
                    <span className="text-sm text-surface-400 line-through">{formatCurrency(storeProduct.price)}</span>
                    <Badge variant="danger" className="ml-auto">-{storeProduct.discount_percent}%</Badge>
                  </>
                ) : (
                  <span className="text-xl font-bold text-surface-900">{formatCurrency(storeProduct.price)}</span>
                )}
                <span className="text-sm text-surface-500">/{storeProduct.product.unit}</span>
              </div>
              <p className="text-xs text-surface-500 mt-1">
                Stock: {storeProduct.stock_quantity} available
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Continue Scanning
            </Button>
            <Button onClick={onAddToCart} loading={isAdding} className="flex-1">
              <CheckCircle className="w-4 h-4" aria-hidden="true" />
              Add to Cart
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}