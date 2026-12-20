import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AccountType } from '../../constants/enums';
import { TamoEnWorkLogo } from '../../components/auth/TamoEnWorkLogo';
import { ThemeToggle } from '../../components/ui/ThemeToggle';

export const ADMIN_LOGIN_PATH =
  import.meta.env.VITE_ADMIN_LOGIN_PATH?.trim() || '/admin/login';

export function AdminLoginPage() {
  const { user, loading, adminLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user?.account_type === AccountType.SUPER_ADMIN) {
    return <Navigate to="/backoffice/owners" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await adminLogin(email, password, rememberMe);
      toast.success(`Bienvenido, ${loggedUser.full_name}`);
      navigate('/backoffice/owners', { replace: true });
    } catch (err: any) {
      if (err?.response?.status === 401) {
        toast.error(err?.response?.data?.message || 'Credenciales inválidas.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-canvas px-4 py-10 text-primary">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      {/* Subtle centered depth */}
      <div
        className="pointer-events-none absolute inset-0 bg-accent-radial"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-[408px] rounded-xl border border-border-default/90 bg-surface px-8 py-9 shadow-lg">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2">
            <TamoEnWorkLogo className="h-5 w-7" />
            <span className="text-xl font-bold tracking-tight text-primary">
              TamoEnWork
            </span>
          </div>
          <span className="mt-2 inline-flex items-center rounded-md border border-border-default/60 bg-surface-subtle/70 px-2.5 py-0.5 text-[11px] font-medium text-secondary">
            BackOffice
          </span>

          <h1 className="mt-6 text-lg font-semibold tracking-tight text-primary">
            Acceso administrativo
          </h1>
          <p className="mt-1.5 text-xs text-secondary">
            Ingresa tus credenciales para acceder al panel de administración
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-medium text-secondary"
            >
              Correo electrónico
            </label>
            <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
              <Mail className="h-4 w-4 shrink-0 text-secondary" />
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@empresa.com"
                className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="admin-password"
                className="text-xs font-medium text-secondary"
              >
                Contraseña
              </label>
              <button
                type="button"
                onClick={() =>
                  toast.info(
                    'Por seguridad, la clave de SuperAdmin solo puede restablecerse desde el servidor o la base de datos.'
                  )
                }
                className="text-[11px] text-accent hover:text-accent transition"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
              <Lock className="h-4 w-4 shrink-0 text-secondary" />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="flex shrink-0 items-center gap-1 text-xs text-secondary hover:text-primary transition"
                tabIndex={-1}
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Ocultar</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Mostrar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Keep signed in */}
          <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-secondary select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border-default bg-inset accent-accent focus:ring-0 focus:ring-offset-0"
            />
            <span>Mantener sesión iniciada</span>
          </label>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            className="mt-2 h-10 w-full rounded-lg bg-accent text-sm font-medium text-accent-fg shadow-sm transition hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Verificando...' : 'Ingresar al BackOffice'}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-7 border-t border-border-default/80 pt-5 text-center">
          <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-secondary/90">
            <Lock className="h-3 w-3 text-secondary" />
            <span>Uso exclusivo para personal autorizado</span>
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Sesión protegida con JWT HttpOnly · Acceso restringido
          </p>
        </div>
      </div>
    </div>
  );
}
