import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, Building2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { TamoEnWorkLogo } from '../../components/auth/TamoEnWorkLogo';
import { LoginDashboardPreview } from '../../components/auth/LoginDashboardPreview';
import { ThemeToggle } from '../../components/ui/ThemeToggle';

const REMEMBER_KEY = 'pf_login_remember';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companySlug, setCompanySlug] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        email?: string;
        companySlug?: string;
      };
      if (parsed.email) setEmail(parsed.email);
      if (parsed.companySlug) setCompanySlug(parsed.companySlug);
      setRememberMe(true);
    } catch {
      localStorage.removeItem(REMEMBER_KEY);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const slugToSend = companySlug.trim() || undefined;
      const user = await login(email, password, slugToSend);

      if (rememberMe) {
        localStorage.setItem(
          REMEMBER_KEY,
          JSON.stringify({
            email: email.trim(),
            companySlug: companySlug.trim(),
          })
        );
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      toast.success(`Bienvenido, ${user.full_name}`);
      navigate('/manager/projects');
    } catch (err: any) {
      if (err?.response?.status === 401) {
        toast.error(err?.response?.data?.message || 'Credenciales inválidas.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-canvas text-primary grid lg:grid-cols-2">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      {/* Subtle top-right ambient blue glow */}
      <div
        className="pointer-events-none absolute -top-32 -right-24 h-[520px] w-[520px] rounded-full bg-accent/10 blur-[140px]"
        aria-hidden="true"
      />

      {/* LEFT PANEL — Showcase */}
      <section className="relative hidden lg:flex flex-col items-center justify-center overflow-hidden bg-auth-grid px-12 py-14 border-r border-border-default/60">
        <div
          className="pointer-events-none absolute bottom-[-10%] left-[5%] h-[420px] w-[420px] rounded-full bg-accent/10 blur-[130px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-[18%] right-[10%] h-[280px] w-[280px] rounded-full bg-accent/10 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-canvas/70 via-transparent to-canvas/80"
          aria-hidden="true"
        />

        <div className="relative z-10 flex w-full max-w-[640px] flex-col items-center text-center">
          <div className="mb-6 flex items-center gap-2.5">
            <TamoEnWorkLogo className="h-6 w-9" />
            <span className="text-lg font-semibold tracking-tight text-primary">
              TamoEnWork
            </span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-primary leading-[1.15]">
            Planifica, rastrea y entrega
            <br />
            a gran velocidad.
          </h1>

          <p className="mt-4 mb-10 max-w-md text-sm text-secondary leading-relaxed">
            Gestor ágil y multi-tenant de proyectos para equipos de alto rendimiento.
          </p>

          <LoginDashboardPreview />
        </div>
      </section>

      {/* RIGHT PANEL — Login Card */}
      <section className="relative flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="relative w-full max-w-[430px] rounded-2xl border border-border-default/50 bg-surface/85 backdrop-blur-xl px-7 py-10 sm:px-9 shadow-lg ring-1 ring-inset ring-border-default/30">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <TamoEnWorkLogo className="h-9 w-14 mb-3 drop-shadow-sm" />
            <h2 className="text-2xl font-bold tracking-tight text-primary">TamoEnWork</h2>
            <p className="mt-4 text-[15px] font-semibold text-primary">
              Bienvenido de nuevo
            </p>
            <p className="mt-1 text-xs text-secondary">
              Inicia sesión en tu espacio de trabajo
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {/* Email */}
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Correo electrónico
              </label>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <Mail className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@correo.com"
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Contraseña
              </label>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <Lock className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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

            {/* Company Slug */}
            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="login-slug"
                  className="text-xs font-medium text-primary"
                >
                  Identificador de Empresa (Slug)
                </label>
                <span className="text-[11px] text-secondary text-right leading-tight">
                  (Opcional para dueños · Requerido para empleados)
                </span>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <Building2 className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  id="login-slug"
                  type="text"
                  value={companySlug}
                  onChange={(e) => setCompanySlug(e.target.value)}
                  placeholder="ej: cuadreenv"
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            {/* Remember me & Forgot password */}
            <div className="flex items-center justify-between pt-0.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-secondary select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border-default bg-inset accent-accent focus:ring-0 focus:ring-offset-0"
                />
                <span>Recordarme</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-accent hover:text-accent transition"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>{submitting ? 'Ingresando...' : 'Iniciar sesión'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Footer links */}
          <div className="mt-6 text-center">
            <Link
              to="/forgot-password"
              className="text-xs text-accent hover:text-accent transition"
            >
              ¿Eres dueño de empresa y olvidaste tu contraseña?
            </Link>
            <p className="mt-4 text-[11px] text-muted">
              © 2026 TamoEnWork
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
