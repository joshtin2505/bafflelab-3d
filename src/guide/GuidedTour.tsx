import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  X,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore.ts';
import { TOUR_STEPS } from './tourSteps.ts';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 6;
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 14;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const GuidedTour: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const tourActive = useProjectStore((s) => s.tourActive);
  const tourStepIndex = useProjectStore((s) => s.tourStepIndex);
  const stopTour = useProjectStore((s) => s.stopTour);
  const setTourStep = useProjectStore((s) => s.setTourStep);
  const openGlossary = useProjectStore((s) => s.openGlossary);
  const navigateToControl = useProjectStore((s) => s.navigateToControl);
  const setSidebarCollapsed = useProjectStore((s) => s.setSidebarCollapsed);
  const selectComponent = useProjectStore((s) => s.selectComponent);

  const safeIndex = clamp(tourStepIndex, 0, TOUR_STEPS.length - 1);
  const step = TOUR_STEPS[safeIndex];

  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [popoverSize, setPopoverSize] = useState<{ w: number; h: number }>({ w: 384, h: 330 });

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const didScrollStepRef = useRef<string>('');

  const missingPortForStep =
    step.targetId === 'tour-component-editor' &&
    step.selectComponentKind === 'port' &&
    !project.components.some((c) => c.kind === 'port');

  // Navigate app workspace automatically when tour starts or step changes
  useEffect(() => {
    if (!tourActive) return;
    didScrollStepRef.current = '';

    // Always auto-expand the right inspector when the step relies on a sidebar tab
    if (step.sidebarTab) {
      setSidebarCollapsed(false);
    }

    const state = useProjectStore.getState();
    const hasPreferredKind = step.selectComponentKind
      ? state.project.components.some((c) => c.kind === step.selectComponentKind)
      : true;

    navigateToControl({
      viewMode: step.viewMode,
      sidebarTab: step.sidebarTab,
      dockTab: step.dockTab,
      openDock: step.openDock,
      selectComponentKind: hasPreferredKind ? step.selectComponentKind : undefined,
    });

    // Graceful fallback when tour-component-editor requests 'port' on a sealed/portless cabinet
    if (step.targetId === 'tour-component-editor' && !hasPreferredKind) {
      const fallbackComp =
        state.project.components.find((c) => c.kind === 'woofer') ??
        state.project.components[0] ??
        null;
      if (fallbackComp) {
        selectComponent(fallbackComp.id);
      }
    }
  }, [
    tourActive,
    step.id,
    step.targetId,
    step.viewMode,
    step.sidebarTab,
    step.dockTab,
    step.openDock,
    step.selectComponentKind,
    navigateToControl,
    setSidebarCollapsed,
    selectComponent,
  ]);

  // Focus the tour dialog card whenever the tour opens or moves to a new step
  useEffect(() => {
    if (!tourActive) return;
    const id = window.requestAnimationFrame(() => {
      popoverRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [tourActive, safeIndex]);

  const measureTarget = useCallback(
    (allowScroll: boolean) => {
      if (typeof window === 'undefined') return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const el = document.querySelector<HTMLElement>(`[data-tour="${step.targetId}"]`);
      if (!el) {
        setTargetRect(null);
        return;
      }

      if (allowScroll && didScrollStepRef.current !== step.id) {
        didScrollStepRef.current = step.id;
        el.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
      }

      const raw = el.getBoundingClientRect();
      if (raw.width < 4 || raw.height < 4) {
        setTargetRect(null);
        return;
      }

      const left = clamp(raw.left - SPOTLIGHT_PAD, 4, vw - 8);
      const top = clamp(raw.top - SPOTLIGHT_PAD, 4, vh - 8);
      const right = clamp(raw.right + SPOTLIGHT_PAD, left + 8, vw - 4);
      const bottom = clamp(raw.bottom + SPOTLIGHT_PAD, top + 8, vh - 4);

      setTargetRect({
        left,
        top,
        width: right - left,
        height: bottom - top,
      });
    },
    [step.id, step.targetId]
  );

  // Measure target across rAF, dock transition timers, ResizeObserver, resize & scroll
  useEffect(() => {
    if (!tourActive) {
      setTargetRect(null);
      return;
    }

    let raf1 = 0;
    let raf2 = 0;
    let observer: ResizeObserver | null = null;

    const attachObserver = () => {
      if (typeof ResizeObserver === 'undefined') return;
      observer?.disconnect();
      observer = new ResizeObserver(() => measureTarget(false));
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.targetId}"]`);
      if (el) observer.observe(el);
      observer.observe(document.body);
    };

    raf1 = window.requestAnimationFrame(() => {
      measureTarget(true);
      attachObserver();
      raf2 = window.requestAnimationFrame(() => {
        measureTarget(false);
      });
    });

    // Cover AcousticDock 150ms height transition & lazy layout shifts
    const t1 = window.setTimeout(() => {
      measureTarget(true);
      attachObserver();
    }, 65);
    const t2 = window.setTimeout(() => {
      measureTarget(false);
      attachObserver();
    }, 210);

    const onWindowChange = () => measureTarget(false);
    window.addEventListener('resize', onWindowChange);
    window.addEventListener('scroll', onWindowChange, true);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
      window.removeEventListener('resize', onWindowChange);
      window.removeEventListener('scroll', onWindowChange, true);
    };
  }, [tourActive, step.targetId, measureTarget]);

  // Measure actual popover size for crisp viewport clamping
  useLayoutEffect(() => {
    if (!tourActive || !popoverRef.current) return;
    const r = popoverRef.current.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.w - r.width) > 2 || Math.abs(prev.h - r.height) > 2
          ? { w: r.width, h: r.height }
          : prev
      );
    }
  }, [tourActive, safeIndex, viewport.w, viewport.h]);

  // Keyboard navigation: ArrowRight, ArrowLeft, Escape
  useEffect(() => {
    if (!tourActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopTour();
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (safeIndex < TOUR_STEPS.length - 1) {
          setTourStep(safeIndex + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (safeIndex > 0) {
          setTourStep(safeIndex - 1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourActive, safeIndex, setTourStep, stopTour]);

  if (!tourActive) return null;

  // Compute safe popover position inside viewport bounds
  const cardW = Math.min(360, Math.max(240, viewport.w - VIEWPORT_MARGIN * 2));
  const cardH = Math.min(popoverSize.h, viewport.h - VIEWPORT_MARGIN * 2);

  let popLeft = Math.round((viewport.w - cardW) / 2);
  let popTop = Math.round((viewport.h - cardH) / 2);

  if (targetRect) {
    const targetAreaRatio =
      (targetRect.width * targetRect.height) / Math.max(1, viewport.w * viewport.h);

    if (targetAreaRatio > 0.55) {
      // Large targets like 3D viewport or BlueprintStudio: dock cleanly bottom-right inside viewport
      popLeft = viewport.w - cardW - 20;
      popTop = viewport.h - cardH - 20;
    } else {
      const spaceRight = viewport.w - (targetRect.left + targetRect.width) - VIEWPORT_MARGIN;
      const spaceLeft = targetRect.left - VIEWPORT_MARGIN;
      const spaceBottom = viewport.h - (targetRect.top + targetRect.height) - VIEWPORT_MARGIN;
      const spaceTop = targetRect.top - VIEWPORT_MARGIN;

      if (spaceLeft >= cardW + POPOVER_GAP && targetRect.left > viewport.w * 0.52) {
        // Right sidebar targets: place popover cleanly to the left
        popLeft = targetRect.left - cardW - POPOVER_GAP;
        popTop = targetRect.top + Math.min(24, targetRect.height * 0.15);
      } else if (spaceRight >= cardW + POPOVER_GAP) {
        popLeft = targetRect.left + targetRect.width + POPOVER_GAP;
        popTop = targetRect.top + Math.min(24, targetRect.height * 0.15);
      } else if (spaceTop >= cardH + POPOVER_GAP && targetRect.top > viewport.h * 0.5) {
        // Bottom dock targets: place popover cleanly above
        popLeft = targetRect.left + (targetRect.width - cardW) / 2;
        popTop = targetRect.top - cardH - POPOVER_GAP;
      } else if (spaceBottom >= cardH + POPOVER_GAP) {
        popLeft = targetRect.left + (targetRect.width - cardW) / 2;
        popTop = targetRect.top + targetRect.height + POPOVER_GAP;
      } else if (spaceLeft >= cardW + POPOVER_GAP) {
        popLeft = targetRect.left - cardW - POPOVER_GAP;
        popTop = targetRect.top;
      } else if (spaceTop >= cardH + POPOVER_GAP) {
        popLeft = targetRect.left + (targetRect.width - cardW) / 2;
        popTop = targetRect.top - cardH - POPOVER_GAP;
      } else {
        // Fallback: anchor neatly away from target center
        const targetCenterY = targetRect.top + targetRect.height / 2;
        popLeft = (viewport.w - cardW) / 2;
        popTop =
          targetCenterY > viewport.h / 2
            ? VIEWPORT_MARGIN + 52
            : viewport.h - cardH - VIEWPORT_MARGIN;
      }
    }
  }

  const finalLeft = Math.round(
    clamp(popLeft, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, viewport.w - cardW - VIEWPORT_MARGIN))
  );
  const finalTop = Math.round(
    clamp(popTop, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, viewport.h - cardH - VIEWPORT_MARGIN))
  );

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TOUR_STEPS.length - 1;
  const progressPct = ((safeIndex + 1) / TOUR_STEPS.length) * 100;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={`Recorrido guiado: ${step.title}`}
    >
      {/* Spotlight Cutout or Centered Modal Fallback Backdrop */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-[8px] transition-all duration-200 ease-out"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            border: '2px solid #1D5B9B',
            boxShadow:
              '0 0 0 9999px rgba(24, 26, 27, 0.42), 0 0 0 4px rgba(29, 91, 155, 0.22)',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none bg-[#181A1B]/42 transition-opacity duration-200"
        />
      )}

      {/* Screen-reader live step announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Paso {safeIndex + 1} de {TOUR_STEPS.length}: {step.title}
      </div>

      {/* Floating Popover Card */}
      <div
        ref={popoverRef}
        tabIndex={-1}
        className="fixed pointer-events-auto w-[min(360px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] bg-panel border border-line rounded-[9px] shadow-[0_14px_38px_rgba(24,26,27,0.22)] flex flex-col overflow-y-auto transition-[top,left] duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-accent"
        style={{
          top: finalTop,
          left: finalLeft,
        }}
      >
        {/* Top Progress Bar */}
        <div className="h-1 w-full bg-subtle shrink-0">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Popover Header */}
        <div className="px-3.5 py-2.5 bg-subtle/45 border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent text-panel font-mono-num text-[10.5px] font-semibold shrink-0">
              <Compass className="w-3 h-3" />
              Paso {safeIndex + 1} de {TOUR_STEPS.length}
            </span>
            <select
              aria-label="Ir a un paso del recorrido"
              value={safeIndex}
              onChange={(e) => setTourStep(Number(e.target.value))}
              className="text-[11px] bg-panel border border-line rounded-[4px] px-1.5 py-0.5 text-ink cursor-pointer flex-1 min-w-0 max-w-[155px] truncate"
            >
              {TOUR_STEPS.map((s, idx) => (
                <option key={s.id} value={idx}>
                  {idx + 1}. {s.title}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={stopTour}
            title="Cerrar recorrido (Esc)"
            aria-label="Cerrar recorrido"
            className="flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-[11px] text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0 transition-colors"
          >
            <span className="hidden sm:inline font-mono-num text-[10px]">Esc</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Popover Body */}
        <div className="min-h-0 flex-1 p-3.5 sm:p-4 space-y-3 overflow-y-auto">
          <h2 className="font-display font-semibold text-[15px] text-ink leading-snug">
            {step.title}
          </h2>

          <div className="space-y-2.5 text-xs leading-relaxed">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-accent mb-0.5">
                Qué es
              </div>
              <p className="text-ink">{step.whatItIs}</p>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-0.5">
                Cómo usarlo
              </div>
              <p className="text-ink-muted">{step.howToUse}</p>
            </div>

            {missingPortForStep && (
              <div className="bg-accent/8 border border-accent/30 rounded-[6px] px-2.5 py-2 text-[11.5px] text-ink leading-snug">
                <strong className="font-semibold text-accent block mb-0.5">
                  Caja sin puerto bass-reflex actualmente
                </strong>
                Mostrando el editor de otra pieza instalada. Puedes añadir un puerto en cualquier momento con clic derecho sobre una cara de la caja o pulsando{' '}
                <span className="font-mono-num font-semibold">+ Puerto</span> arriba.
              </div>
            )}

            <div className="bg-[#FFF9ED] border border-warn/35 rounded-[6px] px-2.5 py-2 flex items-start gap-2">
              <Lightbulb className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7A520B] block">
                  Consejo práctico
                </span>
                <p className="text-[11.5px] text-ink leading-snug mt-0.5">{step.tip}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Popover Footer */}
        <div className="px-3.5 py-2.5 bg-paper border-t border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
          {step.glossaryTermId ? (
            <button
              type="button"
              onClick={() => openGlossary(step.glossaryTermId)}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-accent hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Abrir en glosario
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setTourStep(safeIndex - 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] border border-line bg-panel hover:bg-subtle disabled:opacity-40 disabled:hover:bg-panel disabled:cursor-not-allowed text-xs font-medium text-ink cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={stopTour}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[5px] bg-ok hover:bg-ok/90 text-panel text-xs font-medium cursor-pointer transition-colors"
              >
                Finalizar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTourStep(safeIndex + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[5px] bg-accent hover:bg-accent-hover text-panel text-xs font-medium cursor-pointer transition-colors"
              >
                Siguiente
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
