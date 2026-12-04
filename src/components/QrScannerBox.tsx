import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, AlertCircle } from 'lucide-react';

interface QrScannerBoxProps {
  elementId?: string;
  onScan: (decodedText: string) => void;
  buttonLabel?: string;
}

export default function QrScannerBox({
  elementId = 'gate-qr-reader',
  onScan,
  buttonLabel = 'Start Webcam Scanner',
}: QrScannerBoxProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onScanRef = useRef(onScan);
  const lastScanTimeRef = useRef(0);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors when DOM node is already removed
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const startScanner = async () => {
    setCameraError('');
    try {
      const html5QrCode = new Html5Qrcode(elementId);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText: string) => {
          const now = Date.now();
          if (now - lastScanTimeRef.current < 1800) return;
          lastScanTimeRef.current = now;
          onScanRef.current(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setIsScanning(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to access camera. Allow camera permissions or use manual entry.';
      setCameraError(message);
      await stopScanner();
    }
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#121A26] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Camera className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Live Webcam QR Scanner</span>
        </div>

        {!isScanning ? (
          <button
            type="button"
            onClick={() => void startScanner()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 active:scale-[0.99] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            {buttonLabel}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 whitespace-nowrap shrink-0"
          >
            <CameraOff className="w-4 h-4" />
            Stop Camera
          </button>
        )}
      </div>

      <div
        id={elementId}
        className={`overflow-hidden rounded-xl bg-[#0B111A] border border-slate-800 transition-all ${
          isScanning ? 'min-h-[260px]' : 'h-44 flex items-center justify-center'
        }`}
      >
        {!isScanning && (
          <p className="text-sm text-slate-400 px-6 text-center max-w-sm">
            Camera standby. Select &ldquo;{buttonLabel}&rdquo; to scan a Hyperion Pass or equipment QR code.
          </p>
        )}
      </div>

      {cameraError && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{cameraError}</span>
        </div>
      )}
    </div>
  );
}
