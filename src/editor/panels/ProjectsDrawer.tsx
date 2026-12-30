import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore.ts';
import { PROJECT_TEMPLATES } from '../../domain/project/presets.ts';
import { deserializeProject, serializeProject } from '../../domain/project/serialization.ts';
import { triggerFileDownload } from '../../export/print/printBlueprints.ts';

function formatTimestamp(ms: number): string {
  try {
    return new Intl.DateTimeFormat('es', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export const ProjectsDrawer: React.FC = () => {
  const projectsOpen = useProjectStore((s) => s.projectsOpen);
  const setProjectsOpen = useProjectStore((s) => s.setProjectsOpen);
  const savedProjects = useProjectStore((s) => s.savedProjects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const project = useProjectStore((s) => s.project);
  const storageMode = useProjectStore((s) => s.storageMode);
  const openSavedProject = useProjectStore((s) => s.openSavedProject);
  const createProjectFromTemplate = useProjectStore((s) => s.createProjectFromTemplate);
  const duplicateSavedProject = useProjectStore((s) => s.duplicateSavedProject);
  const deleteSavedProject = useProjectStore((s) => s.deleteSavedProject);
  const replaceProject = useProjectStore((s) => s.replaceProject);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectsOpen) {
      setConfirmDeleteId(null);
      setImportError(null);
      return;
    }
    panelRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setProjectsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectsOpen, setProjectsOpen]);

  if (!projectsOpen) return null;

  const handleExportJson = () => {
    const safeName = project.name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '');
    triggerFileDownload(
      serializeProject(project),
      `${safeName || 'proyecto-bafflelab'}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = deserializeProject(text);
      replaceProject(loaded);
      setImportError(null);
      setProjectsOpen(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Archivo JSON inválido.');
    }
  };

  const isIdb = storageMode === 'indexeddb';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-ink/30 backdrop-blur-[1px]"
      onClick={() => setProjectsOpen(false)}
      role="presentation"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Mis proyectos guardados"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[min(86dvh,680px)] bg-panel border border-line rounded-[8px] shadow-[0_18px_48px_rgba(24,26,27,0.2)] flex flex-col overflow-hidden outline-none"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-line bg-subtle/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderOpen className="w-4 h-4 text-accent shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm sm:text-base text-ink truncate">
                Mis proyectos guardados
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-ink-muted mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-px rounded-full font-medium border ${
                    isIdb
                      ? 'bg-[#EEF6F2] border-ok/30 text-ok'
                      : 'bg-[#FFF9ED] border-warn/40 text-[#7A520B]'
                  }`}
                >
                  <Database className="w-2.5 h-2.5" />
                  {isIdb ? 'IndexedDB local' : 'Respaldo localStorage'}
                </span>
                <span className="hidden sm:inline truncate">
                  {isIdb
                    ? 'Listo para múltiples proyectos y modelos 3D'
                    : 'Modo de compatibilidad sin IndexedDB'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProjectsOpen(false)}
            aria-label="Cerrar proyectos"
            className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {importError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-[5px] bg-[#FFF4EE] border border-alert/40 text-xs text-alert"
            >
              <strong>Error al importar JSON:</strong> {importError}
            </div>
          )}

          {/* Quick new from template */}
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-2 flex items-center gap-1">
              <Plus className="w-3 h-3" /> Nuevo desde plantilla
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PROJECT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => void createProjectFromTemplate(tpl.id)}
                  className="text-left p-2.5 rounded-[5px] border border-line bg-paper hover:bg-subtle hover:border-accent/40 cursor-pointer transition-colors"
                >
                  <div className="text-xs font-semibold text-ink truncate">{tpl.label}</div>
                  <div className="text-[10px] font-mono-num text-ink-muted mt-0.5 truncate">
                    {tpl.summary}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Saved projects list */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Guardados en este navegador ({savedProjects.length})
              </h3>
            </div>

            {savedProjects.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-[6px] border border-dashed border-line bg-paper/60 text-xs text-ink-muted">
                Todavía no hay proyectos guardados. Crea uno desde una plantilla o edita el actual.
              </div>
            ) : (
              <ul className="space-y-2">
                {savedProjects.map((item) => {
                  const isActive = item.id === activeProjectId;
                  const confirming = confirmDeleteId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`p-3 rounded-[6px] border flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        isActive
                          ? 'bg-accent/5 border-accent/40'
                          : 'bg-paper border-line hover:bg-subtle/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-ink truncate">
                            {item.name}
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-accent text-panel text-[10px] font-medium">
                              <Check className="w-2.5 h-2.5" /> Abierto
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-subtle border border-line text-[10px] text-ink-muted">
                            {item.enclosureType === 'reflex' ? 'Bass-Reflex' : 'Sellada'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] font-mono-num text-ink-muted flex-wrap">
                          <span>
                            {item.widthMm}×{item.heightMm}×{item.depthMm} mm
                          </span>
                          <span>·</span>
                          <span>Actualizado: {formatTimestamp(item.updatedAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => void openSavedProject(item.id)}
                            className="px-2.5 py-1 rounded-[4px] bg-accent hover:bg-accent-hover text-panel text-xs font-medium cursor-pointer transition-colors"
                          >
                            Abrir
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void duplicateSavedProject(item.id)}
                          title="Duplicar proyecto"
                          className="p-1.5 rounded-[4px] border border-line bg-panel hover:bg-subtle text-ink cursor-pointer transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {confirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void deleteSavedProject(item.id);
                              }}
                              className="px-2 py-1 rounded-[4px] bg-alert text-panel text-[11px] font-medium cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 rounded-[4px] border border-line bg-panel text-[11px] text-ink-muted cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Eliminar proyecto"
                            aria-label={`Eliminar ${item.name}`}
                            className="p-1.5 rounded-[4px] border border-line bg-panel hover:bg-[#FFF4EE] hover:border-alert/40 hover:text-alert text-ink-muted cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-line bg-paper flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted shrink-0">
          <span>
            Los cambios se guardan automáticamente en este navegador (sin subir datos a servidores).
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center gap-1 px-2 py-1 rounded-[4px] border border-line bg-panel hover:bg-subtle text-ink font-medium cursor-pointer"
            >
              <Download className="w-3 h-3" /> Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2 py-1 rounded-[4px] border border-line bg-panel hover:bg-subtle text-ink font-medium cursor-pointer"
            >
              <Upload className="w-3 h-3" /> Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
