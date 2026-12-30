import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Compass,
  Download,
  FileCode2,
  FolderOpen,
  Layers,
  MoreHorizontal,
  PanelRight,
  Redo2,
  Scan,
  Target,
  Undo2,
  X,
} from 'lucide-react';
import { useProjectStore, ViewMode } from '../../store/useProjectStore.ts';
import { PROJECT_TEMPLATES } from '../../domain/project/presets.ts';
import { deserializeProject, serializeProject } from '../../domain/project/serialization.ts';
import { triggerFileDownload } from '../../export/print/printBlueprints.ts';

const VIEW_MODES: { id: ViewMode; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'solid', label: 'Sólido', shortLabel: 'Sól.', icon: <Box className="w-3.5 h-3.5" /> },
  { id: 'xray', label: 'Rayos X', shortLabel: 'X-Ray', icon: <Scan className="w-3.5 h-3.5" /> },
  { id: 'exploded', label: 'Explosionada', shortLabel: 'Expl.', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'blueprints', label: 'Planos 2D', shortLabel: 'Planos', icon: <FileCode2 className="w-3.5 h-3.5" /> },
  { id: 'glossary', label: 'Glosario', shortLabel: 'Guía', icon: <BookOpen className="w-3.5 h-3.5" /> },
];

export const TopToolbar: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const pastCount = useProjectStore((s) => s.past.length);
  const futureCount = useProjectStore((s) => s.future.length);
  const viewMode = useProjectStore((s) => s.viewMode);
  const experienceMode = useProjectStore((s) => s.experienceMode);
  const missionOpen = useProjectStore((s) => s.missionOpen);
  const sidebarCollapsed = useProjectStore((s) => s.sidebarCollapsed);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const storageError = useProjectStore((s) => s.storageError);

  const setProjectName = useProjectStore((s) => s.setProjectName);
  const loadTemplate = useProjectStore((s) => s.loadTemplate);
  const replaceProject = useProjectStore((s) => s.replaceProject);
  const setViewMode = useProjectStore((s) => s.setViewMode);
  const setExperienceMode = useProjectStore((s) => s.setExperienceMode);
  const setMissionOpen = useProjectStore((s) => s.setMissionOpen);
  const setSidebarCollapsed = useProjectStore((s) => s.setSidebarCollapsed);
  const setProjectsOpen = useProjectStore((s) => s.setProjectsOpen);
  const clearStorageError = useProjectStore((s) => s.clearStorageError);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const startTour = useProjectStore((s) => s.startTour);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const handleSaveJson = () => {
    const safeName = project.name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '');
    triggerFileDownload(
      serializeProject(project),
      `${safeName || 'proyecto-bafflelab'}.json`,
      'application/json;charset=utf-8'
    );
    setMoreOpen(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = deserializeProject(text);
      replaceProject(loaded);
      setImportError(null);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.'
      );
    }
  };

  return (
    <>
      <header className="relative z-30 h-12 bg-panel border-b border-line shrink-0 flex items-center justify-between gap-2 px-2.5 flex-nowrap overflow-visible">
        {/* Left: Brand + Name (xl) + Template (sm) */}
        <div data-tour="tour-welcome" className="flex items-center gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0 select-none">
            <div className="w-6 h-6 rounded-[4px] bg-ink text-panel flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="4" y="2.5" width="16" height="19" rx="1.5" />
                <circle cx="12" cy="7.5" r="2" />
                <circle cx="12" cy="15" r="4.2" />
                <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <span className="hidden md:inline font-display font-semibold text-sm tracking-tight text-ink whitespace-nowrap">
              BaffleLab 3D
            </span>
          </div>

          <input
            type="text"
            aria-label="Nombre del proyecto"
            value={project.name}
            onChange={(e) => setProjectName(e.target.value)}
            className="hidden 2xl:block text-xs font-medium text-ink bg-transparent hover:bg-subtle/70 focus:bg-panel border border-transparent focus:border-line rounded px-2 py-1 w-[156px] truncate transition-colors"
            title="Editar nombre del proyecto"
          />

          <button
            type="button"
            onClick={() => setProjectsOpen(true)}
            title={
              saveStatus === 'error'
                ? 'Error al guardar — abrir proyectos'
                : saveStatus === 'saving'
                  ? 'Guardando cambios…'
                  : 'Abrir proyectos guardados (IndexedDB)'
            }
            className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] border border-line bg-panel hover:bg-subtle text-ink text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5 text-ink-muted" />
            <span className="hidden lg:inline">Proyectos</span>
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                saveStatus === 'error'
                  ? 'bg-alert'
                  : saveStatus === 'saving'
                    ? 'bg-warn animate-pulse'
                    : saveStatus === 'saved'
                      ? 'bg-ok'
                      : 'bg-line'
              }`}
              aria-hidden="true"
            />
          </button>

          <select
            aria-label="Cargar plantilla"
            value=""
            onChange={(e) => {
              if (e.target.value) {
                loadTemplate(e.target.value);
                setImportError(null);
              }
            }}
            className="hidden 2xl:block text-xs bg-subtle border border-line rounded px-1.5 py-1 text-ink cursor-pointer hover:border-ink-muted/60 transition-colors whitespace-nowrap shrink-0 min-w-[104px] max-w-[132px]"
          >
            <option value="">Plantillas…</option>
            {PROJECT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>

        {/* Center: View Modes (scrollable inside itself on ultra-narrow screens, zero wrapping) */}
        <div
          data-tour="tour-viewmodes"
          role="group"
          aria-label="Modo de vista"
          className="flex items-center bg-subtle border border-line rounded-[5px] p-0.5 min-w-0 overflow-x-auto no-scrollbar shrink"
        >
          {VIEW_MODES.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                aria-pressed={active}
                title={m.label}
                className={`flex items-center gap-1 px-2 py-1 rounded-[4px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-panel text-accent shadow-[0_1px_2px_rgba(24,26,27,0.08)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {m.icon}
                <span className="hidden lg:inline">{m.label}</span>
                <span className="hidden sm:inline lg:hidden text-[11px]">{m.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Mode, Mission, Tour, Undo/Redo, Inspector toggle (<1024px), More dropdown */}
        <div data-tour="tour-templates" className="flex items-center gap-1 shrink-0">
          <div
            role="group"
            aria-label="Modo de experiencia"
            title="Principiante agrupa parámetros avanzados; Avanzado muestra todos los controles."
            className="hidden lg:flex items-center bg-subtle border border-line rounded-[5px] p-0.5"
          >
            <button
              type="button"
              onClick={() => setExperienceMode('beginner')}
              aria-pressed={experienceMode === 'beginner'}
              className={`px-1.5 py-0.5 rounded-[3px] text-[10.5px] font-medium cursor-pointer transition-colors ${
                experienceMode === 'beginner'
                  ? 'bg-panel text-ok shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Principiante
            </button>
            <button
              type="button"
              onClick={() => setExperienceMode('advanced')}
              aria-pressed={experienceMode === 'advanced'}
              className={`px-1.5 py-0.5 rounded-[3px] text-[10.5px] font-medium cursor-pointer transition-colors ${
                experienceMode === 'advanced'
                  ? 'bg-panel text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Avanzado
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMissionOpen(!missionOpen)}
            aria-pressed={missionOpen}
            title="Checklist interactiva Mi primer parlante"
            className={`hidden 2xl:inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              missionOpen
                ? 'border-ok/40 bg-[#EEF6F2] text-ok'
                : 'border-line bg-panel hover:bg-subtle text-ink'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Mi primer parlante</span>
          </button>

          <button
            type="button"
            onClick={() => startTour(0)}
            title="Iniciar recorrido guiado interactivo"
            className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-accent/35 bg-accent/10 hover:bg-accent/15 text-accent text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Tour</span>
          </button>

          <div className="flex items-center gap-0.5 pl-0.5 border-l border-line">
            <button
              type="button"
              onClick={undo}
              disabled={pastCount === 0}
              title="Deshacer (Ctrl+Z)"
              aria-label="Deshacer"
              className="p-1.5 rounded-[4px] text-ink hover:bg-subtle disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={futureCount === 0}
              title="Rehacer (Ctrl+Shift+Z)"
              aria-label="Rehacer"
              className="p-1.5 rounded-[4px] text-ink hover:bg-subtle disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {viewMode !== 'glossary' && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'Abrir inspector' : 'Cerrar inspector'}
              title="Mostrar u ocultar inspector"
              className={`lg:hidden p-1.5 rounded-[4px] border cursor-pointer transition-colors ${
                !sidebarCollapsed
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-line bg-panel text-ink hover:bg-subtle'
              }`}
            >
              <PanelRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Overflow "Más" menu keeping Save/Load/Templates/Mission/Tour accessible on any width */}
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              aria-label="Más opciones"
              aria-expanded={moreOpen}
              title="Guardar, cargar JSON y más opciones"
              className={`p-1.5 rounded-[4px] border cursor-pointer transition-colors ${
                moreOpen
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-line bg-panel text-ink hover:bg-subtle'
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-60 bg-panel border border-line rounded-[6px] shadow-[0_10px_28px_rgba(24,26,27,0.16)] py-1.5 text-xs text-ink z-50"
              >
                <div className="px-3 pb-1.5 mb-1 border-b border-line 2xl:hidden">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                    Nombre del proyecto
                  </label>
                  <input
                    type="text"
                    value={project.name}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full text-xs bg-paper border border-line rounded px-2 py-1 text-ink"
                  />
                </div>

                <div className="px-3 pb-1.5 mb-1 border-b border-line 2xl:hidden">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                    Plantilla
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        loadTemplate(e.target.value);
                        setImportError(null);
                        setMoreOpen(false);
                      }
                    }}
                    className="w-full text-xs bg-paper border border-line rounded px-2 py-1 text-ink"
                  >
                    <option value="">Elegir plantilla…</option>
                    {PROJECT_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="px-3 py-1.5 border-b border-line mb-1 lg:hidden">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                    Modo de experiencia
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-subtle p-0.5 rounded-[4px] border border-line">
                    <button
                      type="button"
                      onClick={() => {
                        setExperienceMode('beginner');
                        setMoreOpen(false);
                      }}
                      className={`py-1 rounded-[3px] text-[11px] font-medium cursor-pointer ${
                        experienceMode === 'beginner' ? 'bg-panel text-ok shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Principiante
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExperienceMode('advanced');
                        setMoreOpen(false);
                      }}
                      className={`py-1 rounded-[3px] text-[11px] font-medium cursor-pointer ${
                        experienceMode === 'advanced' ? 'bg-panel text-accent shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Avanzado
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setProjectsOpen(true);
                  }}
                  className="w-full flex sm:hidden items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-accent" />
                  <span>Mis proyectos guardados</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSaveJson}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Guardar proyecto (JSON)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Cargar proyecto (JSON)</span>
                </button>

                <div className="my-1 border-t border-line 2xl:hidden" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMissionOpen(!missionOpen);
                    setMoreOpen(false);
                  }}
                  className="w-full flex 2xl:hidden items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5 text-ok" />
                  <span>{missionOpen ? 'Ocultar' : 'Abrir'} Mi primer parlante</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    startTour(0);
                  }}
                  className="w-full flex md:hidden items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer text-accent font-medium"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Iniciar Tour guiado</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </header>

      {/* Floating import or storage error toast (never pushes header height!) */}
      {(importError || storageError) && (
        <div
          role="alert"
          className="fixed top-14 right-4 z-50 max-w-sm flex items-center justify-between gap-2 px-3 py-2 bg-[#FFF4EE] border border-alert/40 rounded-[6px] shadow-md text-xs text-alert"
        >
          <span className="leading-snug">
            <strong>{importError ? 'Error al cargar JSON:' : 'Almacenamiento:'}</strong>{' '}
            {importError ?? storageError}
          </span>
          <button
            type="button"
            onClick={() => {
              if (importError) setImportError(null);
              else clearStorageError();
            }}
            aria-label="Cerrar error"
            className="p-0.5 rounded hover:bg-alert/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
