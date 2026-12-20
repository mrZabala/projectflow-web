import {
  Bell,
  BookOpen,
  Bug,
  CheckSquare,
  LayoutGrid,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Timer,
  Users,
  Zap,
} from 'lucide-react';
import { TamoEnWorkLogo } from './TamoEnWorkLogo';

const COLUMNS = [
  {
    title: 'Épicas',
    icon: Zap,
    iconColor: 'text-accent',
    accent: 'bg-accent',
    cards: [
      { badge: 'Épica', badgeCls: 'bg-accent/20 text-accent', w1: 'w-4/5', w2: 'w-3/5', dot: 'bg-warning' },
      { badge: 'Épica', badgeCls: 'bg-accent/20 text-accent', w1: 'w-11/12', w2: 'w-1/2', dot: 'bg-accent' },
      { badge: 'Épica', badgeCls: 'bg-accent/20 text-accent', w1: 'w-3/4', w2: 'w-2/3', dot: 'bg-success' },
    ],
  },
  {
    title: 'User Stories',
    icon: BookOpen,
    iconColor: 'text-accent',
    accent: 'bg-accent',
    cards: [
      { badge: 'Historia', badgeCls: 'bg-accent/20 text-accent', w1: 'w-10/12', w2: 'w-3/5', dot: 'bg-danger' },
      { badge: 'Historia', badgeCls: 'bg-accent/20 text-accent', w1: 'w-3/4', w2: 'w-1/2', dot: 'bg-accent' },
      { badge: 'Historia', badgeCls: 'bg-accent/20 text-accent', w1: 'w-4/5', w2: 'w-2/5', dot: 'bg-accent' },
    ],
  },
  {
    title: 'Bugs',
    icon: Bug,
    iconColor: 'text-danger',
    accent: 'bg-danger',
    cards: [
      { badge: 'Bug', badgeCls: 'bg-danger/20 text-danger', w1: 'w-11/12', w2: 'w-2/5', dot: 'bg-warning' },
      { badge: 'Bug', badgeCls: 'bg-danger/20 text-danger', w1: 'w-2/3', w2: 'w-1/2', dot: 'bg-accent' },
      { badge: 'Bug', badgeCls: 'bg-danger/20 text-danger', w1: 'w-4/5', w2: 'w-3/5', dot: 'bg-accent' },
    ],
  },
  {
    title: 'Tasks',
    icon: CheckSquare,
    iconColor: 'text-success',
    accent: 'bg-success',
    cards: [
      { badge: 'Tarea', badgeCls: 'bg-success/20 text-success', w1: 'w-3/4', w2: 'w-3/5', dot: 'bg-accent' },
      { badge: 'Tarea', badgeCls: 'bg-success/20 text-success', w1: 'w-10/12', w2: 'w-1/2', dot: 'bg-danger' },
    ],
  },
];

const TEAMS = [
  { name: 'Equipo Core', meta: '12 items', color: 'bg-accent', initials: 'EC' },
  { name: 'App Móvil', meta: '8 items', color: 'bg-accent', initials: 'AM' },
  { name: 'QA & Ops', meta: '6 items', color: 'bg-success', initials: 'QA' },
  { name: 'Plataforma', meta: '10 items', color: 'bg-accent', initials: 'PL' },
];

const TIMELINE = [
  { label: 'Auth Multi-Tenant', pct: 72, bar: 'bg-accent-hover', dot: 'bg-accent' },
  { label: 'Backlog & Sprints', pct: 48, bar: 'bg-accent', dot: 'bg-accent' },
  { label: 'Tablero Kanban', pct: 24, bar: 'bg-accent', dot: 'bg-success' },
];

const NAV_ITEMS = [
  { label: 'Tableros', icon: LayoutGrid, active: true },
  { label: 'Sprints', icon: Timer, active: false },
  { label: 'Backlog', icon: ListTodo, active: false },
  { label: 'Usuarios', icon: Users, active: false },
  { label: 'Configuración', icon: Settings, active: false },
];

export function LoginDashboardPreview() {
  return (
    <div
      className="relative w-full max-w-[640px] select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Ambient glow behind the preview */}
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-accent-hover/20 via-accent/15 to-accent-hover/10 blur-2xl" />

      {/* App window frame */}
      <div className="relative overflow-hidden rounded-xl border border-border-default/60 bg-surface/95 shadow-sm ring-1 ring-inset ring-border-default/30">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-border-default/90 bg-surface-subtle px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            <TamoEnWorkLogo className="h-3.5 w-5" />
            <span className="text-[11px] font-semibold tracking-tight text-primary">
              TamoEnWork
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-border-default/70 bg-inset px-2 py-0.5 text-[8px] text-secondary w-32">
              <Search className="h-2.5 w-2.5 text-muted" />
              <span>Buscar...</span>
            </div>
            <Bell className="h-2.5 w-2.5 text-secondary" />
            <div className="h-4 w-4 rounded-full bg-gradient-to-br from-accent-hover to-accent-hover ring-1 ring-border-default" />
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-[106px_1fr] min-h-[305px]">
          {/* Sidebar */}
          <div className="flex flex-col justify-between border-r border-border-default/80 bg-surface-subtle p-2">
            <div className="space-y-1">
              <div className="mb-2 flex items-center gap-1.5 rounded-md bg-surface-subtle/70 px-2 py-1">
                <div className="h-2.5 w-2.5 rounded-sm bg-accent-hover/80" />
                <span className="text-[8px] font-medium text-primary truncate">
                  TamoEnWork
                </span>
              </div>
              {NAV_ITEMS.map(({ label, icon: Icon, active }) => (
                <div
                  key={label}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[8px] ${
                    active
                      ? 'bg-accent/20 text-accent font-medium border border-accent/25'
                      : 'text-secondary'
                  }`}
                >
                  <Icon className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-border-default/70 pt-2 px-1 text-[7px] text-muted truncate">
              Azure Boards inspired
            </div>
          </div>

          {/* Main Workspace */}
          <div className="p-2.5 space-y-2 bg-surface">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-primary leading-tight">
                  Kanban board
                </div>
                <div className="text-[7px] text-secondary">
                  Tablero activo · Sprint 14
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 rounded border border-border-default/80 bg-surface-subtle/60 px-1.5 py-0.5 text-[7px] text-secondary">
                  <RefreshCw className="h-2 w-2" />
                  <span>Reordenar</span>
                </div>
                <div className="flex items-center gap-0.5 rounded bg-accent px-1.5 py-0.5 text-[7px] font-medium text-accent-fg shadow-sm shadow-blue-600/40">
                  <Plus className="h-2 w-2" />
                  <span>Nuevo ítem</span>
                </div>
              </div>
            </div>

            {/* Middle section: Kanban + Right Widgets */}
            <div className="grid grid-cols-[1fr_112px] gap-2">
              {/* 4 Kanban Columns */}
              <div className="grid grid-cols-4 gap-1.5">
                {COLUMNS.map((col) => {
                  const Icon = col.icon;
                  return (
                    <div
                      key={col.title}
                      className="rounded-md border border-border-default/90 bg-surface/80 p-1.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 min-w-0">
                          <Icon className={`h-2.5 w-2.5 shrink-0 ${col.iconColor}`} />
                          <span className="text-[7px] font-medium text-primary truncate">
                            {col.title}
                          </span>
                        </div>
                        <Plus className="h-2 w-2 text-muted shrink-0" />
                      </div>

                      <div className="space-y-1.5">
                        {col.cards.map((card, idx) => (
                          <div
                            key={idx}
                            className="relative overflow-hidden rounded border border-border-default/50 bg-surface-subtle p-1.5"
                          >
                            <div className={`absolute left-0 top-0 bottom-0 w-0.5 ${col.accent}`} />
                            <div className={`h-1 rounded-full bg-surface-subtle ${card.w1} mb-1`} />
                            <div className={`h-1 rounded-full bg-border-default ${card.w2} mb-1.5`} />
                            <div className="flex items-center justify-between">
                              <span
                                className={`rounded px-1 py-[1px] text-[6px] font-medium leading-none ${card.badgeCls}`}
                              >
                                {card.badge}
                              </span>
                              <span className={`h-2.5 w-2.5 rounded-full ${card.dot} ring-1 ring-border-default`} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right widgets */}
              <div className="space-y-1.5">
                {/* Progress Burndown */}
                <div className="rounded-md border border-border-default/90 bg-surface/80 p-1.5">
                  <div className="text-[7px] font-medium text-primary mb-1">
                    Progress Burndown
                  </div>
                  <svg viewBox="0 0 100 44" className="w-full h-11 overflow-visible">
                    <defs>
                      <linearGradient id="pf-burn-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgb(var(--success))" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="rgb(var(--bg-surface-subtle))" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {/* Ideal line */}
                    <line
                      x1="2"
                      y1="6"
                      x2="98"
                      y2="38"
                      stroke="rgb(var(--chart-text))"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    {/* Area */}
                    <path
                      d="M2 6 L24 14 L42 12 L62 24 L80 26 L98 38 L98 42 L2 42 Z"
                      fill="url(#pf-burn-fill)"
                    />
                    {/* Actual line */}
                    <polyline
                      points="2,6 24,14 42,12 62,24 80,26 98,38"
                      fill="none"
                      stroke="rgb(var(--success))"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    {/* Secondary blue line */}
                    <polyline
                      points="2,10 28,20 55,22 76,31 98,39"
                      fill="none"
                      stroke="rgb(var(--accent))"
                      strokeWidth="1"
                      strokeOpacity="0.7"
                    />
                  </svg>
                  <div className="flex justify-between text-[6px] text-muted mt-0.5">
                    <span>Inicio</span>
                    <span>10 días</span>
                  </div>
                </div>

                {/* Multi-tenant Teams */}
                <div className="rounded-md border border-border-default/90 bg-surface/80 p-1.5">
                  <div className="text-[7px] font-medium text-primary mb-1.5">
                    Multi-tenant Teams
                  </div>
                  <div className="space-y-1.5">
                    {TEAMS.map((t) => (
                      <div key={t.name} className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[5.5px] font-bold text-primary ${t.color}`}
                          >
                            {t.initials}
                          </span>
                          <span className="text-[6.5px] text-secondary truncate">{t.name}</span>
                        </div>
                        <span className="text-[6px] text-muted shrink-0">{t.meta}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom section: Backlog Sprint Gantt + Timeline */}
            <div className="grid grid-cols-[1fr_112px] gap-2">
              <div className="rounded-md border border-border-default/90 bg-surface/80 p-1.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[7px] font-medium text-primary">Backlog Sprint</span>
                  <span className="text-[6px] text-muted">Sprint activo</span>
                </div>
                <div className="grid grid-cols-6 text-[5.5px] text-muted border-b border-border-default pb-0.5 mb-1">
                  <span>Día 1</span>
                  <span>Día 3</span>
                  <span>Día 5</span>
                  <span>Día 7</span>
                  <span>Día 9</span>
                  <span>Día 12</span>
                </div>
                <div className="space-y-1.5 py-0.5">
                  <div className="relative h-2.5">
                    <div className="absolute left-[4%] w-[42%] h-full rounded bg-accent/40 border border-accent/50 flex items-center px-1">
                      <span className="h-1 w-10 rounded-full bg-accent/70" />
                    </div>
                  </div>
                  <div className="relative h-2.5">
                    <div className="absolute left-[18%] w-[38%] h-full rounded bg-accent-hover/40 border border-accent/50 flex items-center px-1">
                      <span className="h-1 w-12 rounded-full bg-accent/15" />
                    </div>
                  </div>
                  <div className="relative h-2.5">
                    <div className="absolute left-[38%] w-[40%] h-full rounded bg-accent/35 border border-accent/50 flex items-center px-1">
                      <span className="h-1 w-9 rounded-full bg-accent/70" />
                    </div>
                  </div>
                  <div className="relative h-2.5">
                    <div className="absolute left-[62%] w-[32%] h-full rounded bg-success/30 border border-success/45 flex items-center px-1">
                      <span className="h-1 w-8 rounded-full bg-success/70" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-border-default/90 bg-surface/80 p-1.5">
                <div className="text-[7px] font-medium text-primary mb-1.5">
                  Sprint Timeline
                </div>
                <div className="space-y-2">
                  {TIMELINE.map((item) => (
                    <div key={item.label} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[6px]">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.dot}`} />
                          <span className="text-secondary truncate">{item.label}</span>
                        </div>
                        <span className="text-secondary shrink-0">{item.pct}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.bar}`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
