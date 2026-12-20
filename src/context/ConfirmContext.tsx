import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../components/ui/Modal';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((input) => {
    const normalized: ConfirmOptions =
      typeof input === 'string' ? { message: input } : input;
    setOpts(normalized);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  function handleClose(result: boolean) {
    setOpts(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  }

  const variant = opts?.variant || 'danger';
  const confirmBtnCls =
    variant === 'danger'
      ? 'bg-danger hover:bg-danger text-accent-fg'
      : variant === 'warning'
        ? 'bg-warning hover:bg-warning text-accent-fg'
        : 'bg-accent hover:bg-accent-hover text-accent-fg';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(opts)}
        title={opts?.title || 'Confirmar acción'}
        maxWidthClass="max-w-md"
        onClose={() => handleClose(false)}
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                variant === 'danger'
                  ? 'border-danger/30 bg-danger/10 text-danger'
                  : variant === 'warning'
                    ? 'border-warning/30 bg-warning/10 text-warning'
                    : 'border-accent/30 bg-accent/10 text-accent'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <p className="text-xs sm:text-sm text-primary leading-relaxed whitespace-pre-line">
              {opts?.message}
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button
              type="button"
              onClick={() => handleClose(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              {opts?.cancelLabel || 'Cancelar'}
            </button>
            <button
              type="button"
              onClick={() => handleClose(true)}
              className={`h-9 rounded-lg px-4 text-xs font-semibold transition ${confirmBtnCls}`}
            >
              {opts?.confirmLabel || 'Confirmar'}
            </button>
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm debe usarse dentro de ConfirmProvider');
  return ctx;
}
