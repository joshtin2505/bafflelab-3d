import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  ExternalLink,
  Layers,
  Lightbulb,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore.ts';
import { GuideDiagram } from './GuideDiagrams.tsx';
import { VisualIllustration } from './VisualIllustrations.tsx';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ITEMS,
  GlossaryCategory,
  VISUAL_GUIDES,
  WORKFLOW_STEPS,
} from './glossaryData.ts';

type GuideSubTab = 'visual' | 'glossary';

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const GlossaryPage: React.FC = () => {
  const glossaryFocusTermId = useProjectStore((s) => s.glossaryFocusTermId);
  const startTour = useProjectStore((s) => s.startTour);
  const setViewMode = useProjectStore((s) => s.setViewMode);
  const openGlossary = useProjectStore((s) => s.openGlossary);
  const navigateToControl = useProjectStore((s) => s.navigateToControl);

  const [subTab, setSubTab] = useState<GuideSubTab>(() =>
    glossaryFocusTermId ? 'glossary' : 'visual'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GlossaryCategory | 'Todos'>('Todos');
  const [highlightedTermId, setHighlightedTermId] = useState<string | null>(null);

  // Interactive callout pin state per visual guide card
  const [activeCallouts, setActiveCallouts] = useState<Record<string, number | null>>({});
  const [pinnedCallouts, setPinnedCallouts] = useState<Record<string, number | null>>({});

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const visualTabRef = useRef<HTMLButtonElement | null>(null);
  const glossaryTabRef = useRef<HTMLButtonElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const scrollFrameRef = useRef<number | null>(null);

  const focusTerm = (termId: string) => {
    setSubTab('glossary');
    setSearchQuery('');
    setSelectedCategory('Todos');
    setHighlightedTermId(termId);

    if (scrollFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollFrameRef.current);
    }
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = window.requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        const target = container?.querySelector<HTMLElement>(
          `[data-glossary-term="${termId}"]`
        );
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTermId(null);
    }, 2800);
  };

  // Automatically jump to Glossary tab and scroll/highlight when glossaryFocusTermId is set,
  // then consume the one-shot focus token so reopening Glosario later defaults to Guía Visual.
  useEffect(() => {
    if (!glossaryFocusTermId) return;
    focusTerm(glossaryFocusTermId);
    openGlossary(null);
  }, [glossaryFocusTermId, openGlossary]);

  useEffect(() => {
    return () => {
      if (scrollFrameRef.current !== null) {
        window.cancelAnimationFrame(scrollFrameRef.current);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: GLOSSARY_ITEMS.length };
    for (const cat of GLOSSARY_CATEGORIES) {
      counts[cat] = GLOSSARY_ITEMS.filter((item) => item.category === cat).length;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(searchQuery.trim());
    return GLOSSARY_ITEMS.filter((item) => {
      if (selectedCategory !== 'Todos' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const haystack = normalizeSearch(
        `${item.term} ${item.symbol} ${item.category} ${item.shortSummary} ${item.plainExplanation} ${item.ifHigher} ${item.ifLower}`
      );
      return haystack.includes(q);
    });
  }, [searchQuery, selectedCategory]);

  const termById = useMemo(() => {
    const map = new Map<string, (typeof GLOSSARY_ITEMS)[number]>();
    for (const item of GLOSSARY_ITEMS) {
      map.set(item.id, item);
    }
    return map;
  }, []);

  const handleJumpToTerm = (termId: string) => {
    focusTerm(termId);
  };

  const handleSubTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextTab: GuideSubTab = subTab === 'visual' ? 'glossary' : 'visual';
      setSubTab(nextTab);
      (nextTab === 'visual' ? visualTabRef : glossaryTabRef).current?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSubTab('visual');
      visualTabRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setSubTab('glossary');
      glossaryTabRef.current?.focus();
    }
  };

  return (
    <div className="h-full flex flex-col bg-paper overflow-hidden">
      {/* Compact Non-Wrapping Header Bar */}
      <div className="bg-panel border-b border-line px-3 sm:px-6 py-2 sm:py-2.5 shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-[6px] bg-accent/10 border border-accent/25 text-accent flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-semibold text-sm sm:text-base text-ink leading-tight truncate">
                Guía visual y Glosario técnico
              </h1>
              <p className="hidden sm:block text-xs text-ink-muted truncate">
                Aprende qué hace cada control de BaffleLab 3D con láminas interactivas y explicaciones claras.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => startTour(0)}
              title="Iniciar recorrido guiado"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[5px] bg-accent hover:bg-accent-hover text-panel text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Tour</span>
              <span className="hidden sm:inline">Iniciar recorrido guiado</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('xray')}
              title="Volver a vista 3D"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[5px] border border-line bg-panel hover:bg-subtle text-xs font-medium text-ink cursor-pointer transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">Volver a vista 3D</span>
            </button>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="max-w-6xl mx-auto mt-2 flex items-center justify-between gap-2 overflow-x-auto">
          <div
            role="tablist"
            aria-label="Secciones de la guía"
            className="inline-flex items-center bg-subtle border border-line rounded-[6px] p-0.5 shrink-0"
          >
            <button
              ref={visualTabRef}
              id="guide-tab-visual"
              type="button"
              role="tab"
              aria-selected={subTab === 'visual'}
              aria-controls="guide-panel-visual"
              tabIndex={subTab === 'visual' ? 0 : -1}
              onClick={() => setSubTab('visual')}
              onKeyDown={handleSubTabKeyDown}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-[5px] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                subTab === 'visual'
                  ? 'bg-panel text-accent shadow-[0_1px_2px_rgba(24,26,27,0.08)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Guía Visual</span>
              <span className="hidden sm:inline">Guía Visual (láminas interactivas)</span>
            </button>
            <button
              ref={glossaryTabRef}
              id="guide-tab-glossary"
              type="button"
              role="tab"
              aria-selected={subTab === 'glossary'}
              aria-controls="guide-panel-glossary"
              tabIndex={subTab === 'glossary' ? 0 : -1}
              onClick={() => setSubTab('glossary')}
              onKeyDown={handleSubTabKeyDown}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-[5px] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                subTab === 'glossary'
                  ? 'bg-panel text-accent shadow-[0_1px_2px_rgba(24,26,27,0.08)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Glosario ({GLOSSARY_ITEMS.length})</span>
              <span className="hidden sm:inline">
                Glosario completo ({GLOSSARY_ITEMS.length} controles)
              </span>
            </button>
          </div>

          <span className="text-[11px] text-ink-muted hidden md:inline truncate">
            Consejo: cualquier botón <span className="font-mono-num font-semibold text-accent">?</span> del inspector abre aquí su ficha exacta.
          </span>
        </div>
      </div>

      {/* Single Vertical Scrollable Content Area */}
      <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto">
        {subTab === 'visual' ? (
          <div
            id="guide-panel-visual"
            role="tabpanel"
            aria-labelledby="guide-tab-visual"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-8"
          >
            {/* 5-Step Workflow Section */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                    Ruta rápida · 5 pasos
                  </div>
                  <h2 className="font-display font-semibold text-lg text-ink">
                    Cómo diseñar tu primer monitor de principio a fin
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => startTour(0)}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer flex items-center gap-1"
                >
                  ¿Prefieres que te guíe en vivo por la pantalla? Inicia el tour
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {WORKFLOW_STEPS.map((step) => (
                  <div
                    key={step.number}
                    className="bg-panel border border-line rounded-[7px] p-3.5 flex flex-col justify-between gap-3 shadow-[0_1px_2px_rgba(24,26,27,0.03)]"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-accent text-panel font-mono-num text-xs font-semibold flex items-center justify-center shrink-0">
                          {step.number}
                        </span>
                        <h3 className="font-display font-semibold text-[13px] text-ink leading-snug">
                          {step.title}
                        </h3>
                      </div>
                      <p className="text-[11.5px] text-ink-muted leading-relaxed">
                        {step.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateToControl(step.target)}
                      className="inline-flex items-center justify-between w-full px-2.5 py-1.5 rounded-[5px] bg-paper hover:bg-subtle border border-line text-[11px] font-medium text-accent cursor-pointer transition-colors"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 4 Visual Lessons with Interactive Architectural SVGs */}
            <section className="space-y-6">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                  Manual ilustrado · Láminas interactivas
                </div>
                <h2 className="font-display font-semibold text-lg text-ink">
                  Los 4 conceptos clave antes de cortar madera
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Pasa el cursor o haz clic en los números de cada lámina (o en la leyenda inferior) para resaltar cada componente.
                </p>
              </div>

              <div className="space-y-6">
                {VISUAL_GUIDES.map((guide) => {
                  const activePin = activeCallouts[guide.id] ?? null;
                  const pinnedPin = pinnedCallouts[guide.id] ?? null;

                  return (
                    <article
                      key={guide.id}
                      className="bg-panel border border-line rounded-[8px] overflow-hidden shadow-[0_1px_4px_rgba(24,26,27,0.04)]"
                    >
                      {/* Lesson Header */}
                      <div className="px-4 sm:px-5 py-3.5 border-b border-line bg-subtle/35 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/25">
                              {guide.lessonNumber}
                            </span>
                            <span className="text-[11px] text-ink-muted">{guide.subtitle}</span>
                          </div>
                          <h3 className="font-display font-semibold text-base text-ink mt-1">
                            {guide.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigateToControl(guide.target)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-accent hover:bg-accent-hover text-panel text-xs font-medium cursor-pointer transition-colors shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {guide.actionLabel}
                        </button>
                      </div>

                      {/* Interactive Architectural Illustration Plate */}
                      <div className="bg-[#F6F5F1] border-b border-line p-3 sm:p-4">
                        <div className="max-w-4xl mx-auto rounded-[6px] overflow-hidden border border-line/80 bg-[#F6F5F1]">
                          <VisualIllustration
                            id={guide.id}
                            activeCallout={activePin}
                            onSelectCallout={(num) => {
                              setActiveCallouts((prev) => ({ ...prev, [guide.id]: num }));
                              setPinnedCallouts((prev) => ({ ...prev, [guide.id]: num }));
                            }}
                          />
                        </div>
                        <div className="max-w-4xl mx-auto mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                          <span>
                            {activePin !== null
                              ? `Punto #${activePin} resaltado — haz clic de nuevo o en otro número para comparar.`
                              : 'Haz clic o pasa el cursor sobre los pines numerados o sobre las tarjetas de abajo.'}
                          </span>
                          {activePin !== null && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCallouts((prev) => ({ ...prev, [guide.id]: null }));
                                setPinnedCallouts((prev) => ({ ...prev, [guide.id]: null }));
                              }}
                              className="text-accent hover:underline font-medium cursor-pointer"
                            >
                              Quitar resaltado
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Plain Explanation + Interactive Numbered Legend + Practical Takeaways */}
                      <div className="p-4 sm:p-5 space-y-4">
                        <p className="text-xs sm:text-[13px] text-ink leading-relaxed">
                          {guide.intro}
                        </p>

                        {/* Interactive Callout Legend Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {guide.callouts.map((c) => {
                            const isActive = activePin === c.number;
                            return (
                              <button
                                key={c.number}
                                type="button"
                                onMouseEnter={() =>
                                  setActiveCallouts((prev) => ({ ...prev, [guide.id]: c.number }))
                                }
                                onMouseLeave={() =>
                                  setActiveCallouts((prev) => ({
                                    ...prev,
                                    [guide.id]: pinnedPin,
                                  }))
                                }
                                onClick={() => {
                                  const next = pinnedPin === c.number ? null : c.number;
                                  setPinnedCallouts((prev) => ({ ...prev, [guide.id]: next }));
                                  setActiveCallouts((prev) => ({ ...prev, [guide.id]: next }));
                                }}
                                aria-pressed={isActive}
                                className={`flex items-start gap-2.5 p-2.5 rounded-[6px] border text-left transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-[#FFF4EE] border-alert/55 shadow-[0_1px_3px_rgba(196,81,31,0.12)]'
                                    : 'bg-paper/75 border-line hover:bg-subtle/70 hover:border-ink-muted/40'
                                }`}
                              >
                                <span
                                  className={`w-6 h-6 rounded-full font-mono-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                    isActive
                                      ? 'bg-alert text-panel'
                                      : 'bg-accent text-panel'
                                  }`}
                                >
                                  {c.number}
                                </span>
                                <div className="min-w-0">
                                  <div
                                    className={`text-xs font-semibold leading-snug ${
                                      isActive ? 'text-alert' : 'text-ink'
                                    }`}
                                  >
                                    {c.title}
                                  </div>
                                  <p className="text-[11.5px] text-ink-muted leading-snug mt-0.5">
                                    {c.detail}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Takeaways + Glossary Quick Links */}
                        <div className="pt-3 border-t border-line flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                          <div className="bg-[#FFF9ED] border border-warn/30 rounded-[6px] px-3 py-2.5 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7A520B] mb-1">
                              <Lightbulb className="w-3.5 h-3.5 text-warn shrink-0" />
                              En la práctica
                            </div>
                            <ul className="list-disc pl-4 space-y-1 text-[11.5px] text-ink leading-snug">
                              {guide.takeaways.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="flex flex-col gap-1.5 lg:w-64 shrink-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                              Profundizar en el glosario
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {guide.relatedTermIds.map((termId) => {
                                const term = termById.get(termId);
                                if (!term) return null;
                                return (
                                  <button
                                    key={termId}
                                    type="button"
                                    onClick={() => handleJumpToTerm(termId)}
                                    className="px-2 py-1 rounded-[4px] bg-paper hover:bg-accent/10 border border-line hover:border-accent/40 text-[11px] font-medium text-ink hover:text-accent cursor-pointer transition-colors"
                                  >
                                    {term.symbol} →
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Bottom CTA to switch to full glossary */}
              <div className="bg-panel border border-line rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-semibold text-sm text-ink">
                    ¿Buscas un parámetro o control concreto?
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Explora las {GLOSSARY_ITEMS.length} fichas del glosario con buscador instantáneo, diagramas y acceso directo a cada control.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('glossary')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-[5px] bg-accent hover:bg-accent-hover text-panel text-xs font-medium cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Abrir Glosario completo
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* === SUB-TAB 2: FULL GLOSSARY === */
          <div
            id="guide-panel-glossary"
            role="tabpanel"
            aria-labelledby="guide-tab-glossary"
            className="min-h-full flex flex-col"
          >
            {/* Sticky Search + Category Chips */}
            <div className="sticky top-0 z-10 bg-paper/95 backdrop-blur-xs border-b border-line px-4 sm:px-6 py-3">
              <div className="max-w-6xl mx-auto space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[230px]">
                    <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por término, símbolo o duda… (ej. Fb, Qts, Xmax, chaflán, DXF, rebaje)"
                      aria-label="Buscar en el glosario"
                      className="w-full bg-panel border border-line rounded-[6px] pl-9 pr-8 py-1.5 text-xs text-ink placeholder:text-ink-muted/80 focus:border-accent"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-subtle text-ink-muted hover:text-ink cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] font-mono-num text-ink-muted shrink-0">
                    Mostrando <strong className="text-ink">{filteredItems.length}</strong> de{' '}
                    {GLOSSARY_ITEMS.length}
                  </span>
                </div>

                {/* Category Filter Chips (horizontally scrollable on narrow screens) */}
                <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1">
                  {(['Todos', ...GLOSSARY_CATEGORIES] as const).map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={active}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                          active
                            ? 'bg-accent text-panel border-accent'
                            : 'bg-panel text-ink-muted border-line hover:text-ink hover:bg-subtle'
                        }`}
                      >
                        {cat}{' '}
                        <span
                          className={`font-mono-num text-[10px] ml-0.5 ${
                            active ? 'text-panel/85' : 'text-ink-muted/80'
                          }`}
                        >
                          ({categoryCounts[cat]})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Cards Grid */}
            <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-5">
              {filteredItems.length === 0 ? (
                <div className="bg-panel border border-line rounded-[8px] p-8 text-center space-y-2.5">
                  <p className="text-sm font-medium text-ink">
                    No hay fichas que coincidan con “{searchQuery}”.
                  </p>
                  <p className="text-xs text-ink-muted">
                    Prueba con términos como Fb, Qtc, Xmax, chaflán, polaridad, BSC o DXF.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Todos');
                    }}
                    className="px-3 py-1.5 rounded-[5px] bg-accent text-panel text-xs font-medium cursor-pointer hover:bg-accent-hover"
                  >
                    Limpiar filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredItems.map((item) => {
                    const isHighlighted = highlightedTermId === item.id;
                    return (
                      <article
                        key={item.id}
                        data-glossary-term={item.id}
                        className={`bg-panel rounded-[8px] border p-4 flex flex-col justify-between gap-3 transition-all duration-300 ${
                          isHighlighted
                            ? 'border-accent ring-2 ring-accent/35 shadow-[0_4px_18px_rgba(29,91,155,0.16)]'
                            : 'border-line shadow-[0_1px_2px_rgba(24,26,27,0.03)] hover:border-ink-muted/45'
                        }`}
                      >
                        <div className="space-y-2.5">
                          {/* Title + Symbol + Category */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                                {item.category}
                              </span>
                              <h3 className="font-display font-semibold text-sm text-ink leading-snug mt-0.5">
                                {item.term}
                              </h3>
                            </div>
                            <span className="font-mono-num text-[11px] font-semibold text-accent bg-accent/10 border border-accent/25 rounded px-2 py-0.5 shrink-0">
                              {item.symbol}
                            </span>
                          </div>

                          {/* Short Summary + Plain Explanation */}
                          <p className="text-xs font-medium text-ink leading-snug">
                            {item.shortSummary}
                          </p>
                          <p className="text-xs text-ink-muted leading-relaxed">
                            {item.plainExplanation}
                          </p>

                          {/* Optional Inline Technical SVG Diagram */}
                          {item.diagramId && (
                            <div className="bg-paper border border-line rounded-[6px] p-2">
                              <GuideDiagram id={item.diagramId} />
                            </div>
                          )}

                          {/* If Higher / If Lower Callouts */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                            <div className="bg-[#EEF6F2] border border-ok/25 rounded-[6px] p-2">
                              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-ok mb-0.5">
                                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                                Si lo subes
                              </div>
                              <p className="text-[11px] text-ink leading-snug">{item.ifHigher}</p>
                            </div>
                            <div className="bg-[#FFF9ED] border border-warn/30 rounded-[6px] p-2">
                              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#7A520B] mb-0.5">
                                <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                                Si lo bajas
                              </div>
                              <p className="text-[11px] text-ink leading-snug">{item.ifLower}</p>
                            </div>
                          </div>
                        </div>

                        {/* Footer CTA */}
                        <div className="pt-2.5 border-t border-line/70 flex items-center justify-between gap-2">
                          <span className="text-[10.5px] text-ink-muted font-mono-num">
                            #{item.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigateToControl(item.target)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-paper hover:bg-accent hover:text-panel border border-line hover:border-accent text-xs font-medium text-accent cursor-pointer transition-colors"
                          >
                            <span>{item.targetLabel}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GlossaryPage;
