import React, { useState } from 'react';
import { usePOS } from '../../context/POSContext';
import type { UserRole, AuthorizedUser } from '../../types/pos';
import {
  X,
  UserPlus,
  Shield,
  ShieldAlert,
  Crown,
  Trash2,
  CheckCircle2,
  Lock,
  Search,
} from 'lucide-react';

interface UserManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatLastSeen(timestamp?: number): string {
  if (!timestamp) return 'Sin actividad reciente';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Visto hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Visto hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Visto hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Visto ayer';
  if (diffDays < 7) return `Visto hace ${diffDays} d`;
  return new Date(timestamp).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export const UserManagerModal: React.FC<UserManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    authorizedUsers,
    onlineUsersCount,
    isSuperAdmin,
    isAdmin,
    sellerEmail,
    addAuthorizedUser,
    removeAuthorizedUser,
    updateUserRole,
  } = usePOS();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('seller');
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  if (!isOpen) return null;

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMessage('Por favor ingresa un correo electrónico válido');
      return;
    }

    if (authorizedUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setErrorMessage('Este correo ya está registrado en la lista de accesos');
      return;
    }

    setIsSubmitting(true);
    try {
      await addAuthorizedUser(cleanEmail, role, displayName);
      setEmail('');
      setDisplayName('');
      setRole('seller');
      setSuccessMessage(`Usuario ${cleanEmail} autorizado correctamente`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch {
      setErrorMessage('Error al autorizar el usuario');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (user: AuthorizedUser) => {
    if (user.email.toLowerCase() === sellerEmail.toLowerCase()) {
      alert('No puedes eliminar tu propia cuenta activa.');
      return;
    }

    const superAdmins = authorizedUsers.filter((u) => u.role === 'superadmin' && u.status === 'active');
    if (user.role === 'superadmin' && superAdmins.length <= 1) {
      alert('No puedes eliminar al único Superadmin del negocio.');
      return;
    }

    if (confirm(`¿Revocar acceso al usuario ${user.email}? Ya no podrá ingresar a KUVO.`)) {
      await removeAuthorizedUser(user.email);
    }
  };

  const handleChangeRole = async (user: AuthorizedUser, newRole: UserRole) => {
    if (user.email.toLowerCase() === sellerEmail.toLowerCase()) {
      alert('No puedes cambiar tu propio rol desde aquí.');
      return;
    }

    if (!isSuperAdmin && !isAdmin) {
      alert('Solo los administradores pueden cambiar roles.');
      return;
    }

    if (!isSuperAdmin && newRole === 'superadmin') {
      alert('Solo un Superadmin puede asignar el rol de Superadmin.');
      return;
    }

    const superAdmins = authorizedUsers.filter((u) => u.role === 'superadmin' && u.status === 'active');
    if (user.role === 'superadmin' && newRole !== 'superadmin' && superAdmins.length <= 1) {
      alert('Debe haber al menos un Superadmin en el sistema.');
      return;
    }

    await updateUserRole(user.email, newRole);
  };

  const filteredUsers = authorizedUsers.filter((u) => {
    const q = search.toLowerCase().trim();
    return !q || u.email.toLowerCase().includes(q) || (u.displayName && u.displayName.toLowerCase().includes(q));
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-850">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-kuvo-cream/15 flex items-center justify-center text-kuvo-cream">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">Usuarios y Accesos</h3>
                {onlineUsersCount > 0 && (
                  <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1.5">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                    </span>
                    {onlineUsersCount} en línea
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Solo las cuentas autorizadas pueden ingresar a KUVO
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Add New User Form */}
          <div className="p-4 bg-slate-850 border border-slate-800 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-kuvo-cream uppercase tracking-wider">
              <UserPlus className="w-4 h-4" />
              <span>Autorizar Nuevo Usuario</span>
            </div>

            <form onSubmit={handleAddUser} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Correo de Google *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ejemplo@gmail.com"
                    required
                    className="w-full bg-slate-900 border border-slate-750 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Nombre o Apodo (opcional)
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="ej. Mariana"
                    className="w-full bg-slate-900 border border-slate-750 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Rol Asignado
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('seller')}
                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      role === 'seller'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-400">
                      🏷️ Vendedor
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                      Ventas, cobro y catálogo
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('admin')}
                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      role === 'admin'
                        ? 'bg-violet-500/15 border-violet-500/50 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-bold flex items-center gap-1.5 text-violet-400">
                      🛡️ Administrador
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                      Gestiona usuarios, ventas y catálogo
                    </span>
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div className="flex items-center gap-1.5 text-rose-400 text-xs bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs sm:text-sm rounded-xl shadow-md shadow-kuvo-cream/15 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isSubmitting ? 'Guardando...' : 'Autorizar Acceso'}</span>
              </button>
            </form>
          </div>

          {/* List of Registered Users */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Cuentas Autorizadas ({authorizedUsers.length})
              </span>
              {authorizedUsers.length > 3 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar..."
                    className="bg-slate-850 border border-slate-800 rounded-xl pl-8 pr-2.5 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream w-32"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              {filteredUsers.map((u) => {
                const isSuper = u.role === 'superadmin' || u.isPermanent;
                const isAdm = u.role === 'admin';
                const isMe = u.email.toLowerCase() === sellerEmail.toLowerCase();
                const isOnlineUser = Boolean(u.lastSeenAt && Date.now() - u.lastSeenAt < 2 * 60 * 1000);

                return (
                  <div
                    key={u.id}
                    className={`p-3 bg-slate-850 border rounded-2xl flex items-center justify-between gap-3 shadow-xs ${
                      isSuper
                        ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/5 to-slate-850'
                        : isAdm
                        ? 'border-violet-500/30'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border relative ${
                          isSuper
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                            : isAdm
                            ? 'bg-violet-500/20 border-violet-500/40 text-violet-400'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        }`}
                      >
                        {isSuper ? <Crown className="w-4 h-4" /> : isAdm ? <Shield className="w-4 h-4" /> : <span className="font-black text-xs">V</span>}
                        {isOnlineUser && (
                          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-slate-900" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-xs text-white truncate">
                            {u.displayName || u.email.split('@')[0]}
                          </span>
                          {isMe && (
                            <span className="text-[9px] bg-slate-800 text-kuvo-cream font-bold px-1.5 py-0.2 rounded border border-slate-700">
                              Tú
                            </span>
                          )}
                          {isSuper ? (
                            <span className="text-[10px] font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded-md flex items-center gap-1">
                              <Crown className="w-2.5 h-2.5" />
                              Super Admin
                            </span>
                          ) : isAdm ? (
                            <span className="text-[10px] font-bold text-violet-300 bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.2 rounded-md">
                              Admin
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded-md">
                              Vendedor
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate font-mono mt-0.5">
                          {u.email}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 text-[10px]">
                          {isOnlineUser ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                              </span>
                              <span>En línea</span>
                              {u.lastSeenLocationName && (
                                <span className="text-slate-300 font-normal">
                                  • 📍 {u.lastSeenLocationName}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400 font-normal">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                              <span>{formatLastSeen(u.lastSeenAt)}</span>
                              {u.lastSeenLocationName && (
                                <span className="text-slate-500">
                                  • 📍 {u.lastSeenLocationName}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMe ? (
                        <div
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-slate-400 bg-slate-800/80 border border-slate-750 text-[11px] font-semibold"
                          title="Tu cuenta activa"
                        >
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>Tu cuenta</span>
                        </div>
                      ) : (
                        <>
                          {(isSuperAdmin || isAdmin) && (
                            <select
                              value={u.role}
                              onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                              className="bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-semibold rounded-xl px-2 py-1 text-slate-200 focus:outline-none focus:border-kuvo-cream cursor-pointer transition-colors shadow-xs"
                              title="Cambiar rol"
                            >
                              {isSuperAdmin && <option value="superadmin">👑 Super Admin</option>}
                              <option value="admin">🛡️ Admin</option>
                              <option value="seller">👤 Vendedor</option>
                            </select>
                          )}

                          {(isSuperAdmin || isAdmin) && (
                            <button
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Revocar acceso"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
