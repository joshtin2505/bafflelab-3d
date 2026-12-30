import React, { Suspense, useEffect, useMemo } from 'react';
import { analyzeProject } from './domain/acoustics/engine.ts';
import { useProjectStore } from './store/useProjectStore.ts';
import { TopToolbar } from './editor/panels/TopToolbar.tsx';
import { SidebarInspector } from './editor/panels/SidebarInspector.tsx';
import { AcousticDock } from './editor/panels/AcousticDock.tsx';
import { CabinetViewport } from './editor/scene/CabinetViewport.tsx';
import { GuidedTour } from './guide/GuidedTour.tsx';
import { FirstSpeakerMission } from './guide/FirstSpeakerMission.tsx';
import { CanvasContextMenu } from './editor/panels/CanvasContextMenu.tsx';
import { ProjectsDrawer } from './editor/panels/ProjectsDrawer.tsx';

const BlueprintStudio = React.lazy(() =>
  import('./editor/panels/BlueprintStudio.tsx').then((m) => ({ default: m.BlueprintStudio }))
);
const GlossaryPage = React.lazy(() =>
  import('./guide/GlossaryPage.tsx').then((m) => ({ default: m.GlossaryPage }))
);

const LazyFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="h-full w-full flex items-center justify-center bg-paper text-xs text-ink-muted">
    {label}
  </div>
);

export const App: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const tourActive = useProjectStore((s) => s.tourActive);
  const selectedComponentId = useProjectStore((s) => s.selectedComponentId);
  const contextMenu = useProjectStore((s) => s.contextMenu);
  const provisionalDrag = useProjectStore((s) => s.provisionalDrag);
  const closeContextMenu = useProjectStore((s) => s.closeContextMenu);
  const cancelProvisionalDrag = useProjectStore((s) => s.cancelProvisionalDrag);
  const removeComponent = useProjectStore((s) => s.removeComponent);
  const hydrateFromRepository = useProjectStore((s) => s.hydrateFromRepository);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);

  const analysis = useMemo(() => analyzeProject(project), [project]);

  useEffect(() => {
    void hydrateFromRepository();
  }, [hydrateFromRepository]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (provisionalDrag) {
          cancelProvisionalDrag();
          return;
        }
        if (contextMenu) {
          closeContextMenu();
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          redo();
        }
        return;
      }

      if (
        !e.altKey &&
        !tourActive &&
        viewMode !== 'glossary' &&
        selectedComponentId &&
        (e.key === 'Delete' || e.key === 'Backspace')
      ) {
        e.preventDefault();
        removeComponent(selectedComponentId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    undo,
    redo,
    tourActive,
    viewMode,
    selectedComponentId,
    removeComponent,
    contextMenu,
    closeContextMenu,
    provisionalDrag,
    cancelProvisionalDrag,
  ]);

  const isGlossary = viewMode === 'glossary';
  const isBlueprints = viewMode === 'blueprints';
  const is3D = !isGlossary && !isBlueprints;

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-paper text-ink">
      <TopToolbar />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Stable main workspace — CabinetViewport stays mounted for zero WebGL flash/reset */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden">
          <div className="flex-1 min-h-0 relative overflow-hidden">
            {/* Persistent 3D Viewport */}
            <div
              data-tour={is3D ? 'tour-viewport' : undefined}
              className={
                is3D
                  ? 'absolute inset-0'
                  : 'absolute inset-0 invisible pointer-events-none'
              }
              aria-hidden={!is3D}
            >
              <CabinetViewport collidingIds={analysis.collisions.collidingIds} />
            </div>

            {/* Lazy 2D Blueprints overlay */}
            {isBlueprints && (
              <div className="absolute inset-0 z-10 bg-paper overflow-hidden">
                <Suspense fallback={<LazyFallback label="Preparando planos 2D y lista de cortes…" />}>
                  <BlueprintStudio project={project} analysis={analysis} />
                </Suspense>
              </div>
            )}
          </div>

          {/* Fixed 38px AcousticDock bar with overlay drawer above it (zero viewport resize!) */}
          <AcousticDock analysis={analysis} />

          {/* Full-workspace Glossary overlay (covers 3D + dock bar cleanly) */}
          {isGlossary && (
            <div className="absolute inset-0 z-30 bg-paper overflow-hidden">
              <Suspense fallback={<LazyFallback label="Cargando glosario y guía visual…" />}>
                <GlossaryPage />
              </Suspense>
            </div>
          )}
        </main>

        {/* Right inspector: fixed column on lg+, slide-over drawer below 1024px */}
        {!isGlossary && <SidebarInspector analysis={analysis} />}
      </div>

      <ProjectsDrawer />
      <FirstSpeakerMission />
      <CanvasContextMenu />
      <GuidedTour />
    </div>
  );
};

export default App;
