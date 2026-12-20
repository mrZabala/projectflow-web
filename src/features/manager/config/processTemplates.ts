import React from 'react';
import { Columns3, RefreshCw, Zap } from 'lucide-react';
import { ProcessTemplate, WorkItemState, WorkItemType } from '../../../constants/enums';

export interface BoardColumnConfig {
  state: WorkItemState;
  label: string;
  wip: number; // 0 = no limit
  dot: string;
}

export interface ProcessTemplateConfig {
  template: ProcessTemplate;
  name: string;
  shortLabel: string;
  icon: React.ElementType;
  badgeClass: string;
  accentText: string;
  boardNavLabel: string;
  boardTitle: string;
  boardSubtitle: string;
  backlogNavLabel: string;
  backlogTitle: string;
  backlogSubtitle: string;
  hasSprints: boolean;
  sprintsNavLabel: string;
  showSprintSummary: boolean;
  emphasizeWip: boolean;
  storyLabel: string;
  storyShortLabel: string;
  effortLabel: string;
  columns: BoardColumnConfig[];
  stateLabels: Record<WorkItemState, string>;
}

const SCRUM_CONFIG: ProcessTemplateConfig = {
  template: ProcessTemplate.SCRUM,
  name: 'Scrum',
  shortLabel: 'Scrum',
  icon: RefreshCw,
  badgeClass: 'border-accent/35 bg-accent/12 text-accent',
  accentText: 'text-accent',
  boardNavLabel: 'Sprint Board',
  boardTitle: 'Tablero de Sprint',
  boardSubtitle: 'Ciclos de Sprints, compromiso del equipo y seguimiento de entrega.',
  backlogNavLabel: 'Product Backlog',
  backlogTitle: 'Product Backlog',
  backlogSubtitle: 'Prioriza Épicas y PBIs, estima esfuerzo y planifica tus próximos Sprints.',
  hasSprints: true,
  sprintsNavLabel: 'Sprints',
  showSprintSummary: true,
  emphasizeWip: false,
  storyLabel: 'PBI (Backlog Item)',
  storyShortLabel: 'PBI',
  effortLabel: 'Effort',
  columns: [
    { state: WorkItemState.NEW, label: 'New', wip: 0, dot: 'bg-inset' },
    { state: WorkItemState.ACTIVE, label: 'Approved', wip: 0, dot: 'bg-accent' },
    { state: WorkItemState.RESOLVED, label: 'Committed', wip: 0, dot: 'bg-accent-hover' },
    { state: WorkItemState.CLOSED, label: 'Done', wip: 0, dot: 'bg-success' },
  ],
  stateLabels: {
    [WorkItemState.NEW]: 'New',
    [WorkItemState.TO_DO]: 'To Do',
    [WorkItemState.ACTIVE]: 'Approved',
    [WorkItemState.RESOLVED]: 'Committed',
    [WorkItemState.CLOSED]: 'Done',
  },
};

const KANBAN_CONFIG: ProcessTemplateConfig = {
  template: ProcessTemplate.KANBAN,
  name: 'Kanban',
  shortLabel: 'Kanban',
  icon: Columns3,
  badgeClass: 'border-success/35 bg-success/12 text-success',
  accentText: 'text-success',
  boardNavLabel: 'Tablero Kanban',
  boardTitle: 'Tablero Kanban',
  boardSubtitle: 'Flujo continuo de trabajo con límites WIP visibles y entrega incremental.',
  backlogNavLabel: 'Backlog',
  backlogTitle: 'Backlog de Flujo',
  backlogSubtitle: 'Cola continua priorizada lista para entrar en el tablero Kanban.',
  hasSprints: false,
  sprintsNavLabel: 'Sprints',
  showSprintSummary: false,
  emphasizeWip: true,
  storyLabel: 'User Story',
  storyShortLabel: 'STORY',
  effortLabel: 'Pts',
  columns: [
    { state: WorkItemState.NEW, label: 'Por hacer', wip: 12, dot: 'bg-inset' },
    { state: WorkItemState.ACTIVE, label: 'En progreso', wip: 4, dot: 'bg-warning' },
    { state: WorkItemState.RESOLVED, label: 'En revisión', wip: 3, dot: 'bg-accent' },
    { state: WorkItemState.CLOSED, label: 'Hecho', wip: 0, dot: 'bg-success' },
  ],
  stateLabels: {
    [WorkItemState.NEW]: 'Por hacer',
    [WorkItemState.TO_DO]: 'To Do',
    [WorkItemState.ACTIVE]: 'En progreso',
    [WorkItemState.RESOLVED]: 'En revisión',
    [WorkItemState.CLOSED]: 'Hecho',
  },
};

const AGILE_CONFIG: ProcessTemplateConfig = {
  template: ProcessTemplate.AGILE,
  name: 'Agile',
  shortLabel: 'Agile',
  icon: Zap,
  badgeClass: 'border-warning/35 bg-warning/12 text-warning',
  accentText: 'text-warning',
  boardNavLabel: 'Tablero Ágil',
  boardTitle: 'Tablero Ágil',
  boardSubtitle: 'Planificación iterativa flexible orientada a User Stories, tareas y bugs.',
  backlogNavLabel: 'Backlog',
  backlogTitle: 'Backlog Ágil',
  backlogSubtitle: 'Organiza User Stories, tareas y bugs por iteración y área funcional.',
  hasSprints: true,
  sprintsNavLabel: 'Iteraciones',
  showSprintSummary: false,
  emphasizeWip: true,
  storyLabel: 'User Story',
  storyShortLabel: 'STORY',
  effortLabel: 'Pts',
  columns: [
    { state: WorkItemState.NEW, label: 'New', wip: 12, dot: 'bg-inset' },
    { state: WorkItemState.ACTIVE, label: 'Active', wip: 8, dot: 'bg-accent-hover' },
    { state: WorkItemState.RESOLVED, label: 'Resolved', wip: 10, dot: 'bg-success' },
    { state: WorkItemState.CLOSED, label: 'Closed', wip: 0, dot: 'bg-accent' },
  ],
  stateLabels: {
    [WorkItemState.NEW]: 'New',
    [WorkItemState.TO_DO]: 'To Do',
    [WorkItemState.ACTIVE]: 'Active',
    [WorkItemState.RESOLVED]: 'Resolved',
    [WorkItemState.CLOSED]: 'Closed',
  },
};

export function getProcessTemplateConfig(template?: ProcessTemplate | null): ProcessTemplateConfig {
  switch (template) {
    case ProcessTemplate.KANBAN:
      return KANBAN_CONFIG;
    case ProcessTemplate.AGILE:
      return AGILE_CONFIG;
    case ProcessTemplate.SCRUM:
    default:
      return SCRUM_CONFIG;
  }
}

export function getWorkItemTypeLabel(
  type: WorkItemType,
  config: ProcessTemplateConfig
): string {
  switch (type) {
    case WorkItemType.USER_STORY:
      return config.storyShortLabel;
    case WorkItemType.EPIC:
      return 'EPIC';
    case WorkItemType.ISSUE:
      return 'ISSUE';
    case WorkItemType.BUG:
      return 'BUG';
    case WorkItemType.TASK:
      return 'TASK';
  }
}
