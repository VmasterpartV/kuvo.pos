import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, RefreshCw } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerElementId = 'pos-camera-barcode-reader';

  // Beep sound with Web Audio API
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // 880Hz A5 beep
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      console.warn('AudioContext not allowed yet:', e);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    setErrorMsg(null);
    setIsScanning(true);

    const startScanner = async () => {
      try {
        const html5QrCode = new Html5Qrcode(readerElementId);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 160 },
          },
          (decodedText) => {
            if (mounted) {
              playBeep();
              onScan(decodedText);
              onClose();
            }
          },
          () => {
            // Frame scan failure (quietly ignore)
          }
        );
      } catch (err: unknown) {
        if (mounted) {
          console.error('Camera scan error:', err);
          setErrorMsg(
            'No se pudo acceder a la cámara. Revisa los permisos en tu navegador móvil.'
          );
          setIsScanning(false);
        }
      }
    };

    // Delay slightly to ensure DOM element is ready
    const timer = setTimeout(() => {
      startScanner();
    }, 200);

    return () => {
      mounted = false;
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .catch(() => {})
          .finally(() => {
            scannerRef.current = null;
          });
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>Escanear Código</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="relative bg-black flex items-center justify-center min-h-[280px]">
          <div id={readerElementId} className="w-full h-full min-h-[280px]" />

          {errorMsg ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-rose-300 text-xs bg-slate-950/90 gap-2">
              <p>{errorMsg}</p>
              <button
                onClick={onClose}
                className="mt-2 px-3 py-1.5 bg-slate-800 text-slate-200 rounded-xl text-xs hover:bg-slate-700"
              >
                Cerrar
              </button>
            </div>
          ) : isScanning ? (
            <div className="absolute bottom-3 text-center w-full pointer-events-none">
              <span className="text-xs bg-slate-900/80 backdrop-blur text-slate-200 px-3 py-1 rounded-full border border-slate-700">
                Apunta al código de barras o QR
              </span>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 gap-2 text-xs">
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
              <span>Iniciando cámara...</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-850 text-center">
          <button
            onClick={onClose}
            className="w-full py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium text-xs rounded-xl transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
