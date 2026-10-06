import React, { useState, useEffect } from 'react';
import { usePOS } from '../../context/POSContext';
import { testFirestoreConnection } from '../../services/firebase';
import {
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Smartphone,
  Copy,
  Check,
  Wifi,
  WifiOff,
  Eye,
} from 'lucide-react';

interface AuthErrorDetail {
  code?: string;
  message?: string;
}

interface LoginViewProps {
  onOpenCatalog?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onOpenCatalog }) => {
  const { loginWithGoogle } = usePOS();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);

  // Live Firestore connection test
  const [serverStatus, setServerStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [serverMessage, setServerMessage] = useState<string | null>(null);

  const checkConnection = async () => {
    setServerStatus('checking');
    const res = await testFirestoreConnection();
    if (res.ok) {
      setServerStatus('connected');
      setServerMessage(null);
    } else {
      setServerStatus('error');
      setServerMessage(res.message || 'Error de conexión con el servidor central.');
    }
  };

  useEffect(() => {
    checkConnection();
  }, []);

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isLocalhost = currentHost === 'localhost' || currentHost === '127.0.0.1';

  const handleLoginPopup = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      await loginWithGoogle(false);
    } catch (e: unknown) {
      const err = e as AuthErrorDetail;
      setAuthError(err);
      checkConnection();
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLoginRedirect = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      await loginWithGoogle(true);
    } catch (e: unknown) {
      const err = e as AuthErrorDetail;
      setAuthError(err);
      checkConnection();
    } finally {
      setIsLoggingIn(false);
    }
  };

  const copyHostToClipboard = () => {
    navigator.clipboard.writeText(currentHost);
    setCopiedHost(true);
    setTimeout(() => setCopiedHost(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] selection:bg-emerald-500 selection:text-slate-950">
      <div className="w-full max-w-sm bg-slate-850 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200 text-center">
        
        {/* Brand Logo & Header */}
        <div className="space-y-3">
          <div className="relative w-24 h-24 mx-auto">
            <img
              src={`${import.meta.env.BASE_URL}brand-logo.png`}
              alt="KUVO Logo"
              className="w-24 h-24 rounded-3xl shadow-2xl shadow-kuvo-blue/50 border border-kuvo-cream/30 object-cover bg-kuvo-blue"
            />
          </div>
          <div>
            <h2 className="font-black text-3xl text-white tracking-wider text-center">
              KUVO
            </h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed mt-1">
              Sistema multi-dispositivo y offline para bazares y eventos.
            </p>
          </div>

          <div className="flex items-center justify-center gap-1.5 py-1 px-3 bg-kuvo-blue/40 border border-kuvo-cream/20 rounded-full text-xs text-kuvo-cream font-semibold mx-auto w-fit">
            <ShieldCheck className="w-3.5 h-3.5 text-kuvo-cream" />
            <span>Acceso Seguro de Equipo</span>
          </div>

          {/* Central Server Live Status */}
          <div className="pt-1">
            {serverStatus === 'checking' && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full w-fit mx-auto">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-300" />
                <span>Verificando servidor central...</span>
              </div>
            )}
            {serverStatus === 'connected' && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full w-fit mx-auto font-medium">
                <Wifi className="w-3 h-3 text-emerald-400" />
                <span>Servidor central conectado</span>
              </div>
            )}
            {serverStatus === 'error' && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-1 rounded-full w-fit mx-auto font-medium">
                <WifiOff className="w-3 h-3 text-rose-400" />
                <span>Servidor central no disponible</span>
              </div>
            )}
          </div>
        </div>

        {/* Server Down Warning */}
        {serverStatus === 'error' && (
          <div className="bg-rose-950/50 border border-rose-500/40 rounded-2xl p-4 text-left space-y-2.5 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm text-rose-200">
                  Servidor Central No Disponible
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {serverMessage || 'La base de datos de Firestore no responde. Por seguridad, no se permite ingresar en modo nuevo ni desconectado.'}
                </p>
              </div>
            </div>
            <div className="pt-1">
              <button
                onClick={checkConnection}
                className="w-full py-2 px-3 bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Reintentar prueba de conexión
              </button>
            </div>
          </div>
        )}

        {/* Diagnostic Error Banner (if any) */}
        {authError && (
          <div className="bg-rose-950/40 border border-rose-500/40 rounded-2xl p-4 text-left space-y-3 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm text-rose-200">
                  {authError.code === 'firestore/missing-database'
                    ? 'Base de datos Firestore no creada en Firebase'
                    : authError.code === 'firestore/connection-failed'
                    ? 'Sin conexión con Firestore'
                    : authError.code === 'auth/unauthorized-domain'
                    ? 'Dominio o IP no autorizado'
                    : authError.code === 'auth/operation-not-allowed' || authError.code === 'auth/configuration-not-found'
                    ? 'Google Sign-in no activado en Firebase'
                    : authError.code === 'auth/popup-blocked'
                    ? 'Ventana emergente bloqueada'
                    : authError.code === 'auth/popup-closed-by-user'
                    ? 'Ventana cerrada antes de terminar'
                    : 'Error al iniciar sesión con Google'}
                </h4>
                {authError.code && (
                  <span className="inline-block text-[10px] font-mono text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded mt-1">
                    Código: {authError.code}
                  </span>
                )}
              </div>
            </div>

            {/* Error-specific instructions */}
            {authError.code === 'firestore/missing-database' ? (
              <div className="text-xs text-slate-300 space-y-2 leading-relaxed bg-slate-900/60 p-3 rounded-xl border border-rose-500/20">
                <p className="font-semibold text-white">Cómo habilitar Firestore en Firebase:</p>
                <ol className="list-decimal pl-4 space-y-1 text-slate-300">
                  <li>Entra a <span className="font-mono text-white">console.firebase.google.com</span> ➔ <strong className="text-white">pos-kuvo</strong></li>
                  <li>Ve a <strong>Compilación</strong> ➔ <strong>Firestore Database</strong></li>
                  <li>Haz clic en <strong>Crear base de datos</strong></li>
                  <li>En la pestaña <strong>Reglas</strong>, publica las reglas para permitir acceso a usuarios autenticados</li>
                </ol>
              </div>
            ) : authError.code === 'auth/unauthorized-domain' ? (
              <div className="text-xs text-slate-300 space-y-2 leading-relaxed bg-slate-900/60 p-3 rounded-xl border border-rose-500/20">
                <p>
                  Estás accediendo desde: <strong className="text-amber-300 font-mono">{currentHost}</strong>.
                </p>

                {!isLocalhost && (
                  <p className="text-emerald-400 bg-emerald-950/40 p-2 rounded-lg border border-emerald-500/30">
                    💡 <strong>Tip PC:</strong> Abre{' '}
                    <a href="http://localhost:5173" className="underline font-bold text-white">
                      http://localhost:5173
                    </a>{' '}
                    (localhost ya está autorizado de fábrica).
                  </p>
                )}

                <div className="space-y-1 pt-1">
                  <p className="font-semibold text-white">Para autorizar tu celular o esta IP:</p>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-300">
                    <li>Entra a <span className="font-mono text-white">console.firebase.google.com</span></li>
                    <li>Proyecto <strong className="text-white">pos-kuvo</strong> ➔ <strong>Authentication</strong> ➔ <strong>Settings</strong></li>
                    <li>En <strong>Authorized domains</strong> haz clic en <strong>Add domain</strong> y pega:</li>
                  </ol>
                  <div className="flex items-center gap-2 mt-2">
                    <code className="bg-slate-950 px-2.5 py-1.5 rounded-lg text-emerald-400 font-mono text-xs flex-1 truncate border border-slate-700">
                      {currentHost}
                    </code>
                    <button
                      onClick={copyHostToClipboard}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-semibold rounded-lg flex items-center gap-1 border border-slate-700 transition-colors"
                    >
                      {copiedHost ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHost ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : authError.code === 'auth/operation-not-allowed' || authError.code === 'auth/configuration-not-found' ? (
              <div className="text-xs text-slate-300 space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-rose-500/20">
                <p className="font-semibold text-white">Cómo habilitar Google en Firebase:</p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>Ve a <span className="font-mono text-white">console.firebase.google.com</span> ➔ <strong>pos-kuvo</strong></li>
                  <li><strong>Authentication</strong> ➔ pestaña <strong>Sign-in method</strong></li>
                  <li>Clic en <strong>Google</strong>, activa <strong>Habilitar</strong> y guarda.</li>
                </ol>
              </div>
            ) : (
              <p className="text-xs text-slate-300">
                {authError.message || 'Verifica tu conexión y los permisos de Firebase.'}
              </p>
            )}

            <div className="pt-1 flex gap-2">
              <button
                onClick={handleLoginPopup}
                disabled={isLoggingIn}
                className="flex-1 py-1.5 px-3 bg-rose-600/30 hover:bg-rose-600/40 text-rose-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Reintentar
              </button>
              <button
                onClick={handleLoginRedirect}
                disabled={isLoggingIn}
                className="flex-1 py-1.5 px-3 bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Con redirección
              </button>
            </div>
          </div>
        )}

        {/* Google Sign-in Buttons */}
        <div className="space-y-3 pt-2">
          <button
            onClick={handleLoginPopup}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-sm rounded-2xl shadow-xl shadow-kuvo-cream/10 active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            {isLoggingIn ? (
              <RefreshCw className="w-5 h-5 animate-spin text-kuvo-blue" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>
              {isLoggingIn ? 'Iniciando sesión...' : 'Iniciar Sesión con Google'}
            </span>
          </button>

          <button
            onClick={handleLoginRedirect}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors py-1 font-medium cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>¿En celular con popup bloqueado? Entrar con redirección</span>
          </button>

          <p className="text-[11px] text-slate-500 leading-normal pt-1">
            Cada cobro se registrará automáticamente con el nombre de tu cuenta de Google.
          </p>
        </div>

        {/* Public Catalog Link for Customers / Guests */}
        {onOpenCatalog && (
          <div className="pt-3 border-t border-slate-800">
            <button
              onClick={onOpenCatalog}
              className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2 border border-slate-700 transition-all shadow-xs cursor-pointer active:scale-[0.98]"
            >
              <Eye className="w-4 h-4 text-kuvo-cream" />
              <span>Ver Catálogo de Productos (Público)</span>
            </button>
            <p className="text-[10px] text-slate-500 mt-2">
              Explora las piezas disponibles sin iniciar sesión como vendedor.
            </p>
          </div>
        )}

      </div>
    </div>
  );
};
