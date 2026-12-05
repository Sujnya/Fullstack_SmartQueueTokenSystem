import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { AlertCircle, Camera, CameraOff, Loader2, QrCode, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

export const extractVerificationCodeFromQR = (rawText) => {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && typeof parsed.verificationCode === 'string') {
        const code = parsed.verificationCode.trim();
        return code || null;
      }
      return null;
    } catch {
      return null;
    }
  }

  return trimmed;
};

export const QRScannerModal = ({ open, onClose, onScanCode }) => {
  const rawId = useId();
  const readerElementId = `sq-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const scannerRef = useRef(null);
  const scanLockedRef = useRef(false);
  const mountedRef = useRef(true);

  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [status, setStatus] = useState('initializing'); // initializing | scanning | stopped | error
  const [errorMessage, setErrorMessage] = useState('');

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) return;

    try {
      const state = instance.getState();
      if (
        state === Html5QrcodeScannerState.SCANNING ||
        state === Html5QrcodeScannerState.PAUSED
      ) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors if stream already closed
    }

    try {
      instance.clear();
    } catch {
      // Ignore clear errors
    }

    if (mountedRef.current) {
      setStatus((prev) => (prev === 'error' ? prev : 'stopped'));
    }
  }, []);

  const handleClose = useCallback(async () => {
    await stopCamera();
    onClose?.();
  }, [stopCamera, onClose]);

  const startCamera = useCallback(
    async (preferredCameraId = '') => {
      if (!open) return;

      scanLockedRef.current = false;
      setErrorMessage('');
      setStatus('initializing');

      // Ensure any prior session is cleanly stopped
      await stopCamera();

      const container = document.getElementById(readerElementId);
      if (!container) return;

      try {
        const availableCameras = await Html5Qrcode.getCameras().catch(() => []);
        if (!mountedRef.current) return;

        setCameras(availableCameras || []);

        const instance = new Html5Qrcode(readerElementId, { verbose: false });
        scannerRef.current = instance;

        let cameraConfig = { facingMode: 'environment' };
        if (preferredCameraId) {
          cameraConfig = preferredCameraId;
        } else if (availableCameras?.length > 0) {
          const backCam = availableCameras.find((cam) =>
            /back|rear|environment/i.test(cam.label || '')
          );
          const chosen = backCam || availableCameras[0];
          setSelectedCameraId(chosen.id);
          cameraConfig = chosen.id;
        }

        await instance.start(
          cameraConfig,
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0,
          },
          async (decodedText) => {
            if (scanLockedRef.current) return;
            scanLockedRef.current = true;

            const verificationCode = extractVerificationCodeFromQR(decodedText);
            if (!verificationCode) {
              setErrorMessage(
                'Invalid QR code format. Expected a Smart Queue token QR with verificationCode.'
              );
              // Allow retrying after a brief pause
              setTimeout(() => {
                scanLockedRef.current = false;
              }, 1500);
              return;
            }

            await stopCamera();
            onScanCode?.(verificationCode, decodedText);
          },
          () => {
            // Frame decode miss — normal while aiming camera
          }
        );

        if (mountedRef.current) {
          setStatus('scanning');
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const rawMsg = err?.message || String(err || '');
        let friendlyMsg = 'Unable to access camera. Please check camera permissions.';
        if (/Permission|NotAllowedError/i.test(rawMsg)) {
          friendlyMsg =
            'Camera permission was denied. Please allow camera access in your browser settings and try again.';
        } else if (/NotFoundError|no camera|Requested device not found/i.test(rawMsg)) {
          friendlyMsg =
            'No camera device was detected. You can still verify tokens manually using the input field.';
        }
        setErrorMessage(friendlyMsg);
        setStatus('error');
      }
    },
    [open, readerElementId, stopCamera, onScanCode]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (open) {
      startCamera();
    }
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-fade-up">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand-500/20 text-brand-300 flex items-center justify-center">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">Scan Customer QR Pass</h3>
              <p className="text-xs text-slate-400">
                Point camera at the customer&apos;s digital token QR code
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close QR scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Camera Selector if multiple cameras */}
          {cameras.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 shrink-0">Camera:</label>
              <select
                value={selectedCameraId}
                onChange={(e) => {
                  const camId = e.target.value;
                  setSelectedCameraId(camId);
                  startCamera(camId);
                }}
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Camera Viewport */}
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 min-h-[280px] flex items-center justify-center">
            <div id={readerElementId} className="w-full" />

            {status === 'initializing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white gap-2.5 p-4 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-brand-400" />
                <p className="text-xs font-medium text-slate-300">Starting camera...</p>
              </div>
            )}

            {status === 'stopped' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white gap-3 p-4 text-center">
                <CameraOff className="h-8 w-8 text-slate-400" />
                <p className="text-xs font-medium text-slate-300">Camera stopped.</p>
                <button
                  type="button"
                  onClick={() => startCamera(selectedCameraId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Restart Camera
                </button>
              </div>
            )}
          </div>

          {/* Live Status & Errors */}
          {status === 'scanning' && !errorMessage && (
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Camera active — scanning for Smart Queue QR payload
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            {status === 'scanning' ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startCamera(selectedCameraId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
                Start Camera
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              Close Scanner
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRScannerModal;
