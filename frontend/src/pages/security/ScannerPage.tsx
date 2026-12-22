import { useState, useRef, useEffect, useCallback } from 'react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import { useVerifyExitPass } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input, Modal } from '../../components/ui';
import { Camera, QrCode, CheckCircle, X, Loader2, Shield, AlertCircle, Key, ArrowDownToLine, Eye, ScanEye, History, Wifi, Cpu } from 'lucide-react';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function ScannerPage() {
  const { user, storeId } = useAuth();
  const { showToast } = useToast();
  const verifyExitPassMutation = useVerifyExitPass();

  const [scanner, setScanner] = useState<Html5Qrcode | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [verificationResult, setVerificationResult] = useState<{
    authorized: boolean;
    result: string;
    reason: string;
    order_number?: string;
    total?: number;
    currency?: string;
    customer_name?: string;
    pass_expires_at?: string;
  } | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [secureContext, setSecureContext] = useState(false);
  const scannerRef = useRef<HTMLDivElement>(null);
  const lastScanTime = useRef<number>(0);
  const isMounted = useRef(true);
  const scannerInitialized = useRef(false);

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

          handleTokenScanned(decodedText);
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

  const handleTokenScanned = async (token: string) => {
    setLastScanned(token);
    setVerificationResult(null);
    setShowResultModal(false);

    // Call verify API
    try {
      const response = await verifyExitPassMutation.mutateAsync({ token, deviceId: storeId });
      setVerificationResult(response);
      setShowResultModal(true);

      // Haptic feedback
      if ('vibrate' in navigator) {
        navigator.vibrate(response.authorized ? [100, 50, 100] : [300, 100, 300]);
      }
    } catch (error: any) {
      const result = {
        authorized: false,
        result: 'ERROR',
        reason: error.response?.data?.detail || 'Verification failed. Please try again.',
        order_number: undefined,
        total: undefined,
        currency: undefined,
        customer_name: undefined,
        pass_expires_at: undefined,
      };
      setVerificationResult(result);
      setShowResultModal(true);

      if ('vibrate' in navigator) {
        navigator.vibrate([300, 100, 300]);
      }
    }
  };

  const handleManualVerify = async () => {
    if (!manualToken.trim()) return;
    await handleTokenScanned(manualToken.trim());
    setManualToken('');
  };

  const clearResult = () => {
    setVerificationResult(null);
    setShowResultModal(false);
    setLastScanned(null);
  };

  const getResultConfig = (result: string) => {
    switch (result) {
      case 'AUTHORIZED':
        return { label: 'AUTHORIZED', color: 'success' as const, icon: CheckCircle, bg: 'bg-green-100', text: 'text-green-600', border: 'border-green-300' };
      case 'DENIED_INVALID':
        return { label: 'INVALID TOKEN', color: 'danger' as const, icon: AlertCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-300' };
      case 'DENIED_EXPIRED':
        return { label: 'EXPIRED', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600', border: 'border-yellow-300' };
      case 'DENIED_USED':
        return { label: 'ALREADY USED', color: 'danger' as const, icon: AlertCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-300' };
      case 'DENIED_REVOKED':
        return { label: 'REVOKED', color: 'danger' as const, icon: AlertCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-300' };
      case 'DENIED_UNPAID':
        return { label: 'UNPAID ORDER', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600', border: 'border-yellow-300' };
      case 'DENIED_CANCELLED':
        return { label: 'CANCELLED ORDER', color: 'warning' as const, icon: AlertCircle, bg: 'bg-yellow-100', text: 'text-yellow-600', border: 'border-yellow-300' };
      case 'DENIED_STORE_MISMATCH':
        return { label: 'STORE MISMATCH', color: 'danger' as const, icon: AlertCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-300' };
      case 'ERROR':
        return { label: 'ERROR', color: 'danger' as const, icon: AlertCircle, bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-300' };
      default:
        return { label: result, color: 'default' as const, icon: AlertCircle, bg: 'bg-surface-100', text: 'text-surface-600', border: 'border-surface-300' };
    }
  };

  const resultConfig = verificationResult ? getResultConfig(verificationResult.result) : null;
  const ResultIcon = resultConfig?.icon;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary-600" aria-hidden="true" />
          </span>
          QR Checkout Scanner
        </h1>
        <p className="text-surface-500">Scan customer QR passes to verify exit authorization</p>
      </div>

      {/* Camera Scanner */}
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-surface-200">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ScanEye className="w-5 h-5 text-surface-600" aria-hidden="true" />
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
                disabled={verifyExitPassMutation.isPending}
              >
                {isScanning ? (
                  <>
                    <X className="w-4 h-4" aria-hidden="true" />
                    Stop
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" aria-hidden="true" />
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
              <div id="qr-reader" className="w-full h-full" />
            )}
            {!isScanning && !scanner && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4">
                <QrCode className="w-16 h-16 text-white/30 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium mb-2">Initializing scanner...</p>
              </div>
            )}
            {!isScanning && scanner && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4">
                <QrCode className="w-16 h-16 text-white/30 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium mb-2">Camera scanner is stopped</p>
                <p className="text-white/50 text-center max-w-xs">
                  Click "Start" to begin scanning QR passes with your camera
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

      {/* Manual Token Entry */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Manual Token Entry
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              label="QR Token"
              placeholder="Enter or paste QR token from customer's pass"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManualVerify()}
              icon={<Key className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
            <Button onClick={handleManualVerify} disabled={!manualToken.trim() || verifyExitPassMutation.isPending} size="lg">
              {verifyExitPassMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Verifying...
                </>
              ) : (
                <>
                  <ArrowDownToLine className="w-4 h-4" aria-hidden="true" />
                  Verify
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-surface-500 mt-2">
            Token format: 32-character alphanumeric string (e.g., a1b2c3d4e5f6...)
          </p>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={clearResult} className="h-auto py-3" disabled={!verificationResult}>
              <X className="w-5 h-5" aria-hidden="true" />
              <span className="block text-sm">Clear Result</span>
            </Button>
            <Button variant="outline" onClick={() => {}} className="h-auto py-3" disabled={true}>
              <History className="w-5 h-5" aria-hidden="true" />
              <span className="block text-sm">View History</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Result Modal */}
      {showResultModal && verificationResult && (
        <VerificationResultModal
          result={verificationResult}
          config={resultConfig!}
          ResultIcon={ResultIcon}
          onClose={clearResult}
        />
      )}

      {/* Tips */}
      <Card padding="md" className="bg-primary-50 border-primary-200">
        <CardContent className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="font-medium text-primary-900 mb-1">Verification Rules</h4>
            <ul className="text-sm text-primary-700 space-y-1">
              <li>• QR pass must be active (not expired, used, or revoked)</li>
              <li>• Associated order must be paid and not cancelled/refunded</li>
              <li>• Pass must belong to this store</li>
              <li>• Each pass authorizes only ONE exit (duplicate scans denied)</li>
              <li>• Network errors fail closed - contact supervisor if verification unavailable</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Verification Result Modal Component
function VerificationResultModal({
  result,
  config,
  ResultIcon,
  onClose
}: {
  result: {
    authorized: boolean;
    result: string;
    reason: string;
    order_number?: string;
    total?: number;
    currency?: string;
    customer_name?: string;
    pass_expires_at?: string;
  };
  config: { label: string; color: string; icon: any; bg: string; text: string; border: string };
  ResultIcon: any;
  onClose: () => void;
}) {
  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={result.authorized ? 'Exit Authorized' : 'Exit Denied'}
      size="lg"
      showCloseButton
    >
      <div className="space-y-4">
        {/* Status Banner */}
        <div className={clsx('p-4 rounded-xl border', config.bg, config.border)}>
          <div className="flex items-center gap-3">
            <div className={clsx('w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0', config.bg)}>
              <ResultIcon className={clsx('w-7 h-7', config.text)} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-surface-900">{config.label}</h3>
              <p className="text-sm text-surface-600 mt-1">{result.reason}</p>
            </div>
          </div>
        </div>

        {/* Order Details (only for authorized) */}
        {result.authorized && result.order_number && (
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" aria-hidden="true" />
                Verified Order Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-surface-500">Order Number</span>
                  <p className="font-mono text-base font-medium">{result.order_number}</p>
                </div>
                <div>
                  <span className="text-surface-500">Customer</span>
                  <p className="font-medium">{result.customer_name || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-surface-500">Total</span>
                  <p className="font-medium text-lg text-surface-900">{formatCurrency(result.total || 0)} {result.currency || 'INR'}</p>
                </div>
                <div>
                  <span className="text-surface-500">Pass Expires</span>
                  <p className="font-medium">{result.pass_expires_at ? formatDateTime(result.pass_expires_at) : 'N/A'}</p>
                </div>
              </div>
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" aria-hidden="true" />
                  Exit authorized. Customer may proceed.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Denial Details */}
        {!result.authorized && (
          <Card padding="md" className="border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600" aria-hidden="true" />
                Denial Reason
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-3 bg-red-100 border border-red-300 rounded-lg">
                <p className="text-sm text-red-800 font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  {result.reason}
                </p>
              </div>
              {result.order_number && (
                <div className="mt-3 p-3 bg-surface-100 rounded-lg">
                  <p className="text-sm text-surface-600">Order: <span className="font-mono font-medium">{result.order_number}</span></p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Scan Another
          </Button>
          <Button onClick={onClose} className="flex-1">
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}