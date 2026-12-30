import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Target,
  X,
} from 'lucide-react';
import { analyzeProject } from '../domain/acoustics/engine.ts';
import { useProjectStore } from '../store/useProjectStore.ts';

interface MissionTask {
  id: string;
  title: string;
  detail: string;
  done: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

const FirstSpeakerMissionCard: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const missionFlags = useProjectStore((s) => s.missionFlags);

  const setMissionOpen = useProjectStore((s) => s.setMissionOpen);
  const setSidebarCollapsed = useProjectStore((s) => s.setSidebarCollapsed);
  const navigateToControl = useProjectStore((s) => s.navigateToControl);
  const openGlossary = useProjectStore((s) => s.openGlossary);
  const startTour = useProjectStore((s) => s.startTour);

  const analysis = useMemo(() => analyzeProject(project), [project]);
  const errorCount = useMemo(
    () => analysis.issues.filter((i) => i.severity === 'error').length,
    [analysis.issues]
  );

  const ensure3DMode = viewMode === 'glossary' || viewMode === 'blueprints' ? 'xray' : undefined;

  const tasks: MissionTask[] = [
    {
      id: 'explore-xray',
      title: 'Explora la plantilla en Rayos X',
      detail: 'Observa el interior del bafle, sus imanes y el tubo de sintonía.',
      done: true,
      actionLabel: viewMode !== 'xray' ? 'Ir a Rayos X' : undefined,
      onAction:
        viewMode !== 'xray'
          ? () => navigateToControl({ viewMode: 'xray' })
          : undefined,
    },
    {
      id: 'change-dimensions',
      title: 'Cambia una medida exterior (W, H o D)',
      detail: 'Prueba ajustar el tamaño o el espesor real del tablero en Caja.',
      done: missionFlags.changedDimensions,
      actionLabel: 'Abrir Caja',
      onAction: () => {
        setSidebarCollapsed(false);
        navigateToControl({ viewMode: ensure3DMode, sidebarTab: 'cabinet' });
      },
    },
    {
      id: 'edit-component',
      title: 'Añade o mueve una pieza en el 3D',
      detail: 'Arrastra un driver/puerto o haz clic derecho sobre cualquier cara.',
      done: missionFlags.editedComponent,
      actionLabel: 'Abrir Componentes',
      onAction: () => {
        setSidebarCollapsed(false);
        navigateToControl({ viewMode: ensure3DMode, sidebarTab: 'components' });
      },
    },
    {
      id: 'zero-errors',
      title: 'Deja Validación en 0 errores',
      detail:
        errorCount === 0
          ? '¡Sin errores de colisión ni volumen bloqueante!'
          : `${errorCount} ${errorCount === 1 ? 'error activo' : 'errores activos'} por corregir antes de cortar.`,
      done: errorCount === 0,
      actionLabel: 'Ver Validación',
      onAction: () => {
        navigateToControl({
          viewMode: viewMode === 'glossary' ? 'xray' : undefined,
          dockTab: 'issues',
          openDock: true,
        });
      },
    },
    {
      id: 'review-blueprints',
      title: 'Revisa tus planos y lista de cortes',
      detail: 'Inspecciona los 6 paneles acotados, DXF y la barra de 100 mm.',
      done: missionFlags.viewedBlueprints,
      actionLabel: 'Abrir Planos 2D',
      onAction: () => navigateToControl({ viewMode: 'blueprints' }),
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;
  const allDone = completedCount === tasks.length;
  const progressPct = (completedCount / tasks.length) * 100;

  return (
    <aside
      aria-label="Misión: Mi primer parlante"
      className="fixed top-14 left-3 z-40 w-[min(340px,calc(100vw-24px))] max-h-[calc(100dvh-10rem)] bg-panel border border-line rounded-[9px] shadow-[0_12px_32px_rgba(24,26,27,0.16)] flex flex-col overflow-hidden"
    >
      {/* Top Progress Strip */}
      <div className="h-1 w-full bg-subtle shrink-0">
        <div
          className={`h-full transition-[width,background-color] duration-200 ${
            allDone ? 'bg-ok' : 'bg-accent'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header */}
      <div className="px-3.5 py-2.5 bg-subtle/45 border-b border-line flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-6 h-6 rounded-[5px] flex items-center justify-center shrink-0 ${
              allDone
                ? 'bg-[#EEF6F2] text-ok border border-ok/30'
                : 'bg-accent/10 text-accent border border-accent/25'
            }`}
          >
            {allDone ? <Award className="w-3.5 h-3.5" /> : <Target className="w-3.5 h-3.5" />}
          </span>
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-xs text-ink truncate">
              Misión: Mi primer parlante
            </h2>
            <p className="font-mono-num text-[10px] text-ink-muted">
              {completedCount} / {tasks.length} completados
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMissionOpen(false)}
          title="Cerrar lista de misión"
          aria-label="Cerrar misión"
          className="p-1 rounded-[4px] text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Checklist */}
      <div className="min-h-0 flex-1 p-3 space-y-2 overflow-y-auto">
        {allDone && (
          <div className="bg-[#EEF6F2] border border-ok/35 rounded-[6px] px-2.5 py-2 text-[11px] text-ok leading-snug flex items-start gap-2">
            <Award className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block">
                ¡Excelente! Completaste el flujo completo.
              </strong>
              <span className="text-ink/85">
                Ya sabes ajustar tu caja, evitar colisiones y revisar planos. Cuando quieras afinar BSC, QL o T/S crudos, prueba el modo Avanzado.
              </span>
            </div>
          </div>
        )}

        <ul className="space-y-1.5">
          {tasks.map((task, idx) => (
            <li
              key={task.id}
              className={`rounded-[6px] border px-2.5 py-2 transition-colors ${
                task.done
                  ? 'bg-[#EEF6F2]/60 border-ok/25'
                  : 'bg-paper/70 border-line'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0" aria-hidden="true">
                  {task.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-ok" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-ink-muted/70" />
                  )}
                </span>

                <div className="flex-1 min-w-0">
                  <div
                    className={`text-[11.5px] font-medium leading-snug ${
                      task.done ? 'text-ok' : 'text-ink'
                    }`}
                  >
                    <span className="font-mono-num text-[10px] mr-1 opacity-75">
                      {idx + 1}.
                    </span>
                    {task.title}
                  </div>
                  <p className="text-[10.5px] text-ink-muted leading-snug mt-0.5">
                    {task.detail}
                  </p>

                  {task.actionLabel && task.onAction && (!task.done || task.id === 'explore-xray') && (
                    <button
                      type="button"
                      onClick={task.onAction}
                      className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-panel hover:bg-accent hover:text-panel border border-line hover:border-accent text-[10.5px] font-medium text-accent cursor-pointer transition-colors"
                    >
                      <span>{task.actionLabel}</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Footer Quick Links */}
      <div className="px-3 py-2 bg-paper border-t border-line flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => openGlossary(null)}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted hover:text-accent cursor-pointer transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Glosario visual
        </button>

        <button
          type="button"
          onClick={() => {
            setMissionOpen(false);
            startTour(0);
          }}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5" />
          Recorrido guiado
        </button>
      </div>
    </aside>
  );
};

export const FirstSpeakerMission: React.FC = () => {
  const missionOpen = useProjectStore((s) => s.missionOpen);
  if (!missionOpen) return null;
  return <FirstSpeakerMissionCard />;
};

export default FirstSpeakerMission;
