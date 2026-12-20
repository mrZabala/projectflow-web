import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  GitBranch,
  Globe,
  Server,
} from 'lucide-react';
import { api } from '../../../api/client';
import { GitProvider } from '../../../constants/enums';
import { Modal } from '../../../components/ui/Modal';
import { ProjectRepositoryItem } from '../types';

interface ConnectRepositoryModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  onClose: () => void;
  onConnected: () => void;
}

const PROVIDERS: {
  value: GitProvider;
  label: string;
  headerHint: string;
  placeholderUrl: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: GitProvider.GITHUB,
    label: 'GitHub',
    headerHint: 'x-hub-signature-256 (HMAC)',
    placeholderUrl: 'https://github.com/org/repo',
    icon: Code2,
  },
  {
    value: GitProvider.GITLAB,
    label: 'GitLab',
    headerHint: 'x-gitlab-token',
    placeholderUrl: 'https://gitlab.com/org/repo',
    icon: GitBranch,
  },
  {
    value: GitProvider.BITBUCKET,
    label: 'Bitbucket',
    headerHint: 'x-hub-signature / token',
    placeholderUrl: 'https://bitbucket.org/org/repo',
    icon: Server,
  },
  {
    value: GitProvider.AZURE_REPOS,
    label: 'Azure Repos',
    headerHint: 'x-projectflow-secret',
    placeholderUrl: 'https://dev.azure.com/org/proj/_git/repo',
    icon: Globe,
  },
  {
    value: GitProvider.GENERIC,
    label: 'Genérico',
    headerHint: 'x-projectflow-secret',
    placeholderUrl: 'https://git.tuempresa.com/org/repo',
    icon: Globe,
  },
];

function getSetupSteps(provider: GitProvider): string[] {
  if (provider === GitProvider.GITHUB) {
    return [
      'Abre tu repositorio en GitHub → Settings → Webhooks → Add webhook.',
      'Pega el Payload URL, selecciona Content type: application/json y pega el Secret.',
      'En eventos, elige "Let me select individual events" y marca Pushes y Pull requests. Guarda.',
    ];
  }
  if (provider === GitProvider.GITLAB) {
    return [
      'Abre tu proyecto en GitLab → Settings → Webhooks → Add new webhook.',
      'Pega la URL y coloca el Secret en el campo Secret token.',
      'Activa los triggers Push events y Merge request events. Guarda.',
    ];
  }
  if (provider === GitProvider.BITBUCKET) {
    return [
      'Abre tu repositorio en Bitbucket → Repository settings → Webhooks → Add webhook.',
      'Pega la URL y agrega el Secret (o header HTTP x-projectflow-secret).',
      'Selecciona Repository: Push y Pull Request (Created, Updated, Merged, Declined). Guarda.',
    ];
  }
  return [
    'Abre Service Hooks / Webhooks en tu proveedor Git y crea una nueva suscripción HTTP POST.',
    'Pega la URL y agrega el header HTTP personalizado: x-projectflow-secret: <tu secret>.',
    'Suscribe los eventos de Push y Pull Request (creado, actualizado, mergeado).',
  ];
}

export function ConnectRepositoryModal({
  open,
  companyId,
  projectId,
  onClose,
  onConnected,
}: ConnectRepositoryModalProps) {
  const [provider, setProvider] = useState<GitProvider>(GitProvider.GITHUB);
  const [name, setName] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [autoTransition, setAutoTransition] = useState(true);
  const [saving, setSaving] = useState(false);

  const [createdRepo, setCreatedRepo] = useState<ProjectRepositoryItem | null>(null);
  const [copiedField, setCopiedField] = useState<'url' | 'secret' | null>(null);

  function resetAndClose() {
    const hadCreated = Boolean(createdRepo);
    setProvider(GitProvider.GITHUB);
    setName('');
    setRepoUrl('');
    setDefaultBranch('main');
    setAutoTransition(true);
    setCreatedRepo(null);
    setCopiedField(null);
    onClose();
    if (hadCreated) onConnected();
  }

  async function handleCopy(text: string, field: 'url' | 'secret') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(field === 'url' ? 'Webhook URL copiada.' : 'Webhook Secret copiado.');
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/repositories`,
        {
          provider,
          name: name.trim(),
          repo_url: repoUrl.trim(),
          default_branch: defaultBranch.trim() || 'main',
          auto_transition_on_merge: autoTransition,
        }
      );
      setCreatedRepo(data.data);
      toast.success('Repositorio conectado.');
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  const activeProviderMeta = PROVIDERS.find((p) => p.value === provider) || PROVIDERS[0];

  return (
    <Modal
      open={open}
      title={createdRepo ? 'Configura tu Webhook' : 'Conectar repositorio Git'}
      subtitle={
        createdRepo
          ? 'Guarda el Webhook Secret ahora; por seguridad no se volverá a mostrar.'
          : 'Vincula commits, ramas y Pull Requests automáticamente con tus Work Items.'
      }
      maxWidthClass="max-w-xl"
      onClose={resetAndClose}
    >
      {createdRepo ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
            <p>
              Esta es la <strong>única vez</strong> que se mostrará el{' '}
              <strong>Webhook Secret</strong>. Cópialo antes de cerrar esta ventana.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">Webhook URL</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={createdRepo.webhook_url}
                className="h-9 flex-1 rounded-lg border border-border-default bg-canvas px-3 font-mono text-[11px] text-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleCopy(createdRepo.webhook_url, 'url')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs text-primary hover:bg-surface-subtle"
              >
                {copiedField === 'url' ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Copiar</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">Webhook Secret</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={createdRepo.webhook_secret || ''}
                className="h-9 flex-1 rounded-lg border border-border-default bg-canvas px-3 font-mono text-[11px] text-success focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleCopy(createdRepo.webhook_secret || '', 'secret')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs text-primary hover:bg-surface-subtle"
              >
                {copiedField === 'secret' ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Copiar</span>
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-border-default bg-canvas p-3.5 space-y-2 text-xs">
            <p className="font-semibold text-primary">
              Guía rápida ({activeProviderMeta.label}):
            </p>
            <ol className="list-decimal pl-4 space-y-1.5 text-secondary">
              {getSetupSteps(createdRepo.provider).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="flex justify-end border-t border-border-default pt-3">
            <button
              type="button"
              onClick={resetAndClose}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
            >
              Listo, ya lo copié
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">Proveedor *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => {
                const Icon = p.icon;
                const selected = provider === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setProvider(p.value)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                      selected
                        ? 'border-accent bg-accent/15 text-accent-fg font-semibold'
                        : 'border-border-default bg-canvas text-secondary hover:border-border-default'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${selected ? 'text-accent' : 'text-muted'}`} />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted">
              Verificación: <span className="font-mono text-secondary">{activeProviderMeta.headerHint}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-secondary">
                Nombre del repositorio *
              </label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cuadreenv/backend-api"
                className="h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Rama principal</label>
              <input
                required
                value={defaultBranch}
                onChange={(e) => setDefaultBranch(e.target.value)}
                placeholder="main"
                className="h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">
              URL del repositorio *
            </label>
            <input
              required
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder={activeProviderMeta.placeholderUrl}
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-canvas px-3.5 py-2.5 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-primary">
                Resolver tareas automáticamente al hacer merge
              </p>
              <p className="text-[11px] text-secondary">
                Si un commit/PR incluye <span className="font-mono">closes #104</span> o{' '}
                <span className="font-mono">fixes #104</span> y entra a{' '}
                <span className="font-mono">{defaultBranch || 'main'}</span>, pasa a RESOLVED.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoTransition}
              onChange={(e) => setAutoTransition(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button
              type="button"
              onClick={resetAndClose}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Conectando...' : 'Generar Webhook'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
