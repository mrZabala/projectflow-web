import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, MessageSquareText } from 'lucide-react';
import { api } from '../../api/client';
import { TamoEnWorkLogo } from '../../components/auth/TamoEnWorkLogo';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/api/auth/request-password-reset', { email, reason });
      toast.success(data.message);
      setSent(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-canvas px-4 py-10 text-primary">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(37,99,235,0.08),transparent_55%)]"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-[420px] rounded-xl border border-border-default/90 bg-surface px-8 py-9 shadow-lg">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2">
            <TamoEnWorkLogo className="h-5 w-7" />
            <span className="text-xl font-bold tracking-tight text-primary">TamoEnWork</span>
          </div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-border-default/60 bg-surface-subtle/70 px-2.5 py-0.5 text-[11px] font-medium text-secondary">
            <KeyRound className="h-3 w-3 text-accent" />
            <span>Recuperación</span>
          </span>

          <h1 className="mt-6 text-lg font-semibold tracking-tight text-primary">
            Solicitar cambio de contraseña
          </h1>
          <p className="mt-1.5 text-xs text-secondary leading-relaxed">
            Exclusivo para dueños de empresa. Un administrador revisará tu solicitud y te asignará una clave temporal.
          </p>
        </div>

        {sent ? (
          <div className="mt-7 rounded-lg border border-success/30 bg-success/10 p-4 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-success mb-2" />
            <p className="text-sm font-medium text-success">Solicitud enviada</p>
            <p className="mt-1 text-xs text-success/80 leading-relaxed">
              Si tu correo está registrado como dueño de empresa, nos pondremos en contacto contigo con tu nueva contraseña temporal.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Correo electrónico del dueño
              </label>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <Mail className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dueno@empresa.com"
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="forgot-reason"
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Motivo <span className="text-muted">(opcional)</span>
              </label>
              <div className="flex items-start gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 py-2.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <MessageSquareText className="h-4 w-4 shrink-0 text-secondary mt-0.5" />
                <textarea
                  id="forgot-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ej: Olvidé mi contraseña de acceso"
                  rows={3}
                  maxLength={300}
                  className="w-full resize-none bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-10 w-full rounded-lg bg-accent text-sm font-medium text-accent-fg shadow-sm transition hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50"
            >
              {submitting ? 'Enviando...' : 'Enviar solicitud'}
            </button>
          </form>
        )}

        <div className="mt-7 border-t border-border-default/80 pt-5 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver al inicio de sesión</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
