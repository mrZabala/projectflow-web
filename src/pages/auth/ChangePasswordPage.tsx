import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, EyeOff, KeyRound, Lock, LogOut } from 'lucide-react';
import { api } from '../../api/client';
import { AccountType } from '../../constants/enums';
import { useAuth } from '../../context/AuthContext';
import { TamoEnWorkLogo } from '../../components/auth/TamoEnWorkLogo';

export function ChangePasswordPage() {
  const { user, loading, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-secondary">
        Cargando...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const isForced = Boolean(user.must_change_password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isForced && !currentPassword) {
      toast.error('Ingresa tu contraseña actual.');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/api/auth/change-password', {
        ...(isForced ? {} : { current_password: currentPassword }),
        new_password: newPassword,
      });
      await refreshUser();
      toast.success('Contraseña actualizada correctamente.');
      navigate(
        user?.account_type === AccountType.SUPER_ADMIN ? '/backoffice/owners' : '/manager/projects',
        { replace: true }
      );
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-4 py-10 text-primary">
      <div className="w-full max-w-[420px] rounded-2xl border border-border-default bg-surface p-7 shadow-2xl space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="flex items-center gap-2">
            <TamoEnWorkLogo className="h-6 w-8" />
            <span className="text-base font-bold tracking-tight text-primary">TamoEnWork</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[11px] font-medium text-warning">
            <KeyRound className="h-3 w-3" />
            <span>Cambio de contraseña obligatorio</span>
          </span>
          <div>
            <h1 className="text-xl font-bold text-primary">Actualiza tu contraseña</h1>
            <p className="mt-1 text-xs text-secondary">
              Por seguridad, debes definir una nueva contraseña para{' '}
              <span className="text-primary">{user.email}</span> antes de continuar.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isForced && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">Contraseña actual</label>
              <div className="flex h-10 items-center gap-2 rounded-lg border border-border-default bg-canvas px-3 focus-within:border-accent transition">
                <Lock className="h-4 w-4 text-muted shrink-0" />
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Tu contraseña actual"
                  className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">Nueva contraseña</label>
            <div className="flex h-10 items-center gap-2 rounded-lg border border-border-default bg-canvas px-3 focus-within:border-accent transition">
              <Lock className="h-4 w-4 text-muted shrink-0" />
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="text-secondary hover:text-primary"
                aria-label="Mostrar u ocultar contraseña"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">Confirmar contraseña</label>
            <div className="flex h-10 items-center gap-2 rounded-lg border border-border-default bg-canvas px-3 focus-within:border-accent transition">
              <Lock className="h-4 w-4 text-muted shrink-0" />
              <input
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite tu nueva contraseña"
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="text-secondary hover:text-primary"
                aria-label="Mostrar u ocultar confirmación"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-lg bg-accent text-sm font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : 'Guardar nueva contraseña'}
          </button>
        </form>

        <div className="border-t border-border-default pt-4 text-center">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-primary transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </div>
  );
}
