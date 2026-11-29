import React, { useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import { dataManager } from '../../services/storage';

/**
 * Live view of the sync engine state, so a stuck sync icon can be diagnosed on devices
 * (e.g. an installed iPhone app) where the browser console is not reachable.
 */
export const SyncDiagnostics: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [diag, setDiag] = useState(() => dataManager.getSyncDiagnostics());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setDiag(dataManager.getSyncDiagnostics()), 1000);
    return () => clearInterval(t);
  }, [open]);

  const text = JSON.stringify(diag, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable: user can screenshot instead */
    }
  };

  return (
    <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
      <button
        type="button"
        onClick={() => {
          setDiag(dataManager.getSyncDiagnostics());
          setOpen((v) => !v);
        }}
        className="w-full flex items-center justify-between gap-2 cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-kuvo-blue/30 border border-kuvo-cream/20 flex items-center justify-center text-kuvo-cream">
            <Activity className="w-5 h-5" />
          </div>
          <div className="text-left">
            <h3 className="font-bold text-sm text-white">Diagnóstico de sincronización</h3>
            <p className="text-[11px] text-slate-400">Para revisar si la sincronización se queda atorada</p>
          </div>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <>
          <pre className="text-[10px] leading-snug text-slate-300 bg-slate-950/70 border border-slate-800 rounded-2xl p-3 overflow-x-auto whitespace-pre-wrap break-all">
            {text}
          </pre>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </>
      )}
    </div>
  );
};
