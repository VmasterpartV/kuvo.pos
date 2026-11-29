import React, { useState } from 'react';
import { usePOS } from '../../context/POSContext';
import { UserManagerModal } from './UserManagerModal';
import { AnalyticsView } from '../analytics/AnalyticsView';
import { ShareCatalogModal } from '../catalog/ShareCatalogModal';
import { CalculatorSettingsModal } from '../calculator/CalculatorSettingsModal';
import { useUpdate } from '../../context/UpdateContext';
import { SyncDiagnostics } from './SyncDiagnostics';
import {
  Cloud,
  Wifi,
  WifiOff,
  User as UserIcon,
  LogOut,
  Users,
  Crown,
  Shield,
  BarChart3,
  QrCode,
  Eye,
  Calculator,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface SettingsViewProps {
  onOpenPublicCatalog?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onOpenPublicCatalog }) => {
  const {
    sellerName,
    sellerEmail,
    sellerPhoto,
    logout,
    syncStatus,
    isOnline,
    pendingSyncCount,
    retryCloudConnection,
    authorizedUsers,
    onlineUsersCount,
    isSuperAdmin,
    isAdmin,
  } = usePOS();

  const { hasUpdateWaiting, isChecking, isUpdating, checkForUpdates, openPrompt } = useUpdate();
  const [updateToast, setUpdateToast] = useState<string | null>(null);

  const [isUserManagerOpen, setIsUserManagerOpen] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [isShareCatalogOpen, setIsShareCatalogOpen] = useState(false);
  const [isCalculatorSettingsOpen, setIsCalculatorSettingsOpen] = useState(false);

  const handleCheckUpdate = async () => {
    const hasUpdate = await checkForUpdates();
    if (hasUpdate) {
      openPrompt();
    } else {
      setUpdateToast('KUVO está en su versión más reciente');
      setTimeout(() => setUpdateToast(null), 3500);
    }
  };

  if (showAnalytics) {
    return <AnalyticsView onBack={() => setShowAnalytics(false)} />;
  }

  return (
    <div className="flex flex-col h-full pb-[calc(7rem+env(safe-area-inset-bottom,0px))] max-w-3xl mx-auto w-full px-3 py-3 space-y-4">
      {/* Brand Header */}
      <div className="flex items-center gap-3.5 p-4 bg-slate-850 border border-slate-800 rounded-3xl shadow-sm">
        <img
          src={`${import.meta.env.BASE_URL}brand-logo.png`}
          alt="KUVO Logo"
          className="w-12 h-12 rounded-2xl object-cover bg-kuvo-blue border border-kuvo-cream/25 shadow-md shadow-kuvo-blue/30"
        />
        <div>
          <h2 className="font-black text-xl text-white tracking-wide">
            KUVO
          </h2>
          <p className="text-xs text-slate-400">Sistema multi-dispositivo y offline</p>
        </div>
      </div>

      {/* 1. Authenticated User Profile */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {sellerPhoto ? (
              <img
                src={sellerPhoto}
                alt={sellerName}
                className="w-12 h-12 rounded-2xl border-2 border-emerald-500/50 object-cover shadow bg-slate-800"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <UserIcon className="w-6 h-6" />
              </div>
            )}
            <div>
              <h3 className="font-bold text-base text-white">{sellerName}</h3>
              {sellerEmail && <p className="text-xs text-slate-400">{sellerEmail}</p>}
              {isSuperAdmin ? (
                <span className="text-[10px] text-amber-300 font-bold bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mt-1">
                  <Crown className="w-3 h-3 text-amber-400" />
                  Super Admin (Dueño)
                </span>
              ) : isAdmin ? (
                <span className="text-[10px] text-violet-300 font-bold bg-violet-500/15 border border-violet-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mt-1">
                  <Shield className="w-3 h-3 text-violet-400" />
                  Administrador
                </span>
              ) : (
                <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full inline-block mt-1">
                  Vendedor
                </span>
              )}
            </div>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold text-xs rounded-xl border border-rose-500/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
          Todas las ventas que realices en este celular quedarán registradas a nombre de <strong className="text-white">{sellerName}</strong>.
        </p>
      </div>

      {/* 2. Catálogo Digital para Clientes */}
      <div className="bg-slate-850 border border-kuvo-cream/20 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md bg-gradient-to-r from-kuvo-blue/30 via-slate-850 to-slate-850">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-kuvo-blue border border-kuvo-cream/30 flex items-center justify-center text-kuvo-cream shrink-0 shadow-sm">
            <QrCode className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-white">Catálogo Digital para Clientes</h3>
              <span className="text-[9px] font-black text-kuvo-cream bg-kuvo-blue border border-kuvo-cream/30 px-2 py-0.2 rounded-full uppercase tracking-wider">
                Público
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tus clientes pueden ver fotos, descripciones y precios sin ver tu stock ni costos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          {onOpenPublicCatalog && (
            <button
              onClick={onOpenPublicCatalog}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
              title="Abrir y navegar el catálogo público"
            >
              <Eye className="w-3.5 h-3.5 text-kuvo-cream stroke-[2.2]" />
              <span>Ver Catálogo</span>
            </button>
          )}
          <button
            onClick={() => setIsShareCatalogOpen(true)}
            className="px-4 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs rounded-xl shadow-md shadow-kuvo-cream/15 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            title="Compartir link o código QR"
          >
            <QrCode className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Compartir</span>
          </button>
        </div>
      </div>

      {/* 3. Tarifas del Cotizador 3D */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Tarifas del Cotizador 3D</h3>
            <p className="text-[11px] text-slate-400">
              Luz ($4.00/kWh), Desgaste ($1.60/h), Pegamento ($10), Argollas ($5)...
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsCalculatorSettingsOpen(true)}
          className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-xl border border-slate-700 shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          Editar Tarifas
        </button>
      </div>

      {/* 4. Admin Metrics & Analytics */}
      {(isSuperAdmin || isAdmin) && (
        <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm text-white">Métricas y Rendimiento</h3>
                <span className="text-[9px] font-black text-kuvo-cream bg-kuvo-blue border border-kuvo-cream/30 px-1.5 py-0.2 rounded-full uppercase">
                  Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Proyección de agotamiento, lugares y horas pico
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowAnalytics(true)}
            className="px-3.5 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95"
          >
            Ver Métricas
          </button>
        </div>
      )}

      {/* 3. Admin User Management */}
      {(isSuperAdmin || isAdmin) && (
        <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-kuvo-cream/15 border border-kuvo-cream/25 flex items-center justify-center text-kuvo-cream">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Usuarios y Accesos</h3>
              <p className="text-[11px] text-slate-400">
                {authorizedUsers.length} {authorizedUsers.length === 1 ? 'cuenta' : 'cuentas'} •{' '}
                <span className={onlineUsersCount > 0 ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                  {onlineUsersCount} en línea
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsUserManagerOpen(true)}
            className="px-3.5 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95"
          >
            Gestionar Accesos
          </button>
        </div>
      )}

      {/* 4. Conexión nube */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-kuvo-blue/30 border border-kuvo-cream/20 flex items-center justify-center text-kuvo-cream">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Conexión nube</h3>
            <p className="text-[11px] text-slate-400">
              {pendingSyncCount > 0
                ? `${pendingSyncCount} ${pendingSyncCount === 1 ? 'cambio pendiente' : 'cambios pendientes'} de subir`
                : 'Sincronización en tiempo real'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pendingSyncCount > 0 && isOnline && (
            <button
              onClick={() => retryCloudConnection()}
              className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold rounded-full border border-amber-500/30 transition-colors"
            >
              Subir ahora
            </button>
          )}
          <div
            className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              syncStatus === 'online' && isOnline
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
            }`}
          >
            {syncStatus === 'online' && isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>En línea</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Desconectado</span>
              </>
            )}
          </div>
        </div>
      </div>

      <SyncDiagnostics />

      {/* 5. Actualizaciones de la App (PWA) */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center border ${
              hasUpdateWaiting
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                : 'bg-kuvo-blue/30 border-kuvo-cream/20 text-kuvo-cream'
            }`}
          >
            <Sparkles className={`w-5 h-5 ${hasUpdateWaiting ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-white">Actualizaciones de la App</h3>
              {hasUpdateWaiting && (
                <span className="text-[9px] font-black text-amber-300 bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                  ¡Disponible!
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {hasUpdateWaiting
                ? 'Nueva versión lista para instalar sin cerrar'
                : updateToast || 'KUVO PWA • Instalada y actualizada'}
            </p>
          </div>
        </div>

        {hasUpdateWaiting ? (
          <button
            onClick={openPrompt}
            disabled={isUpdating}
            className="px-3.5 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs rounded-xl shadow-md shadow-kuvo-cream/20 transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
        ) : (
          <button
            onClick={handleCheckUpdate}
            disabled={isChecking}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-xl border border-slate-700 shadow-sm transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Buscando...' : 'Buscar'}</span>
          </button>
        )}
      </div>

      {/* User Manager Modal */}
      <UserManagerModal
        isOpen={isUserManagerOpen}
        onClose={() => setIsUserManagerOpen(false)}
      />

      {/* Share Catalog Modal */}
      <ShareCatalogModal
        isOpen={isShareCatalogOpen}
        onClose={() => setIsShareCatalogOpen(false)}
        onOpenCatalog={onOpenPublicCatalog}
      />

      {/* Calculator Settings Modal */}
      <CalculatorSettingsModal
        isOpen={isCalculatorSettingsOpen}
        onClose={() => setIsCalculatorSettingsOpen(false)}
      />
    </div>
  );
};
