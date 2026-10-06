import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Copy,
  Check,
  Share2,
  ExternalLink,
  Download,
  QrCode,
  Sparkles,
  Eye,
} from 'lucide-react';

interface ShareCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCatalog?: () => void;
}

export const ShareCatalogModal: React.FC<ShareCatalogModalProps> = ({
  isOpen,
  onClose,
  onOpenCatalog,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  // Construct canonical catalog URL
  const catalogUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${
          window.location.pathname.endsWith('/') ? '' : ''
        }?catalogo`
      : '';

  useEffect(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setCanShare(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !catalogUrl) return;

    // Generate QR Code image
    QRCode.toDataURL(catalogUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#002642',
        light: '#FEFADF',
      },
    })
      .then((url) => {
        setQrUrl(url);
      })
      .catch((err) => {
        console.error('Error generating QR code:', err);
      });
  }, [isOpen, catalogUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy catalog link', e);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Catálogo de Productos KUVO',
          text: 'Descubre nuestra colección de accesorios y piezas artesanales.',
          url: catalogUrl,
        });
      } catch (e) {
        console.debug('User cancelled or share failed:', e);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className="bg-slate-850 border border-slate-755 rounded-3xl w-full max-w-sm p-6 shadow-2xl relative space-y-5 animate-in zoom-in-95 duration-200 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700 transition-colors cursor-pointer"
          title="Cerrar"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1.5 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-kuvo-blue/40 border border-kuvo-cream/25 flex items-center justify-center text-kuvo-cream mx-auto shadow-md">
            <QrCode className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h3 className="text-lg font-black text-white">Compartir Catálogo</h3>
          <p className="text-xs text-slate-400">
            Tus clientes podrán ver las fotos, descripciones y precios sin ver el stock.
          </p>
        </div>

        {/* QR Code Presentation Box */}
        <div className="p-4 bg-slate-900 rounded-2xl border border-slate-750 flex flex-col items-center justify-center space-y-3">
          {qrUrl ? (
            <div className="p-2.5 bg-kuvo-cream rounded-2xl shadow-lg border border-kuvo-cream/30">
              <img
                src={qrUrl}
                alt="Código QR del Catálogo"
                className="w-48 h-48 rounded-xl object-contain block"
              />
            </div>
          ) : (
            <div className="w-48 h-48 flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-kuvo-cream border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-kuvo-cream" />
            Escanea con la cámara de cualquier celular
          </span>
        </div>

        {/* Link Field with Copy Button */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={catalogUrl}
            className="flex-1 bg-slate-900 border border-slate-750 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono select-all focus:outline-none"
          />
          <button
            onClick={handleCopy}
            className="px-3 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>

        {/* Action Buttons Row */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {canShare ? (
            <button
              onClick={handleNativeShare}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir</span>
            </button>
          ) : (
            <a
              href={qrUrl}
              download="kuvo-catalogo-qr.png"
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar QR</span>
            </a>
          )}

          {onOpenCatalog ? (
            <button
              onClick={() => {
                onClose();
                onOpenCatalog();
              }}
              className="py-2.5 px-3 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Ver Catálogo</span>
            </button>
          ) : (
            <a
              href={catalogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir Vista</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
