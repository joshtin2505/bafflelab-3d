import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Download,
  FileCode2,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SpeakerProject } from '../../domain/project/types.ts';
import { AcousticsAnalysis } from '../../domain/acoustics/engine.ts';
import { useProjectStore } from '../../store/useProjectStore.ts';
import { generateCutList } from '../../domain/fabrication/cutList.ts';
import {
  evaluateBlueprintsLayout,
  generateBlueprintsSvg,
} from '../../export/svg/blueprintsSvg.ts';
import { generateDxf } from '../../export/dxf/exportDxf.ts';
import { generateCutListCsv } from '../../export/csv/exportCutListCsv.ts';
import {
  openPrintableBlueprint,
  triggerFileDownload,
} from '../../export/print/printBlueprints.ts';

interface BlueprintStudioProps {
  project: SpeakerProject;
  analysis: AcousticsAnalysis;
}

export const BlueprintStudio: React.FC<BlueprintStudioProps> = ({ project, analysis }) => {
  const [zoom, setZoom] = useState(1);
  const [confirmUnsafeExport, setConfirmUnsafeExport] = useState(false);

  const setViewMode = useProjectStore((s) => s.setViewMode);
  const setSidebarCollapsed = useProjectStore((s) => s.setSidebarCollapsed);
  const setSidebarTab = useProjectStore((s) => s.setSidebarTab);
  const selectComponent = useProjectStore((s) => s.selectComponent);

  const hardErrors = useMemo(
    () => analysis.issues.filter((i) => i.severity === 'error'),
    [analysis.issues]
  );
  const errorSignature = useMemo(
    () => hardErrors.map((e) => `${e.id}:${e.message}`).join('|'),
    [hardErrors]
  );

  useEffect(() => {
    setConfirmUnsafeExport(false);
  }, [errorSignature]);

  const exportBlocked = hardErrors.length > 0 && !confirmUnsafeExport;

  const layoutInfo = useMemo(() => evaluateBlueprintsLayout(project), [project]);
  const svgMarkup = useMemo(() => generateBlueprintsSvg(project), [project]);
  const cutList = useMemo(() => generateCutList(project), [project]);

  const jumpToFix = (componentId?: string) => {
    setViewMode('xray');
    setSidebarCollapsed(false);
    if (componentId) {
      selectComponent(componentId);
      setSidebarTab('components');
    } else {
      setSidebarTab('cabinet');
    }
  };

  const [blobUrl, setBlobUrl] = useState<string>('');
  useEffect(() => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [svgMarkup]);

  const fileSlug = useMemo(
    () =>
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'bafflelab-planos',
    [project.name]
  );

  const handleDownloadSvg = () => {
    triggerFileDownload(svgMarkup, `${fileSlug}.svg`, 'image/svg+xml;charset=utf-8');
  };

  const handleDownloadDxf = () => {
    const dxf = generateDxf(project);
    triggerFileDownload(dxf, `${fileSlug}.dxf`, 'application/dxf;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const csv = generateCutListCsv(project);
    triggerFileDownload(csv, `${fileSlug}-orden-corte.csv`, 'text/csv;charset=utf-8');
  };

  return (
    <div data-tour="tour-blueprints" className="h-full flex flex-col bg-paper overflow-hidden">
      {/* Action Bar */}
      <div className="min-h-[44px] flex items-center justify-between gap-2 px-3 py-1.5 bg-panel border-b border-line shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <h2 className="font-display font-semibold text-sm text-ink whitespace-nowrap">
            Planos 2D<span className="hidden sm:inline"> y lista de cortes</span>
          </h2>
          <span className="hidden md:inline text-[11px] font-mono-num text-ink-muted bg-subtle border border-line rounded px-1.5 py-0.5 whitespace-nowrap">
            {project.cabinet.widthMm}×{project.cabinet.heightMm}×{project.cabinet.depthMm} mm
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Zoom Controls */}
          <div className="flex items-center gap-0.5 bg-subtle border border-line rounded-[4px] p-0.5 mr-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Alejar plano"
              className="p-1 rounded hover:bg-panel text-ink cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 text-[11px] font-mono-num text-ink min-w-[38px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              aria-label="Acercar plano"
              className="p-1 rounded hover:bg-panel text-ink cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Ajustar al ancho"
              aria-label="Restablecer zoom"
              className="p-1 rounded hover:bg-panel text-ink-muted hover:text-ink cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            disabled={exportBlocked}
            title={exportBlocked ? 'Resuelve los errores de fabricación o confirma la exportación manual' : 'SVG — Vector para ver o compartir'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-line bg-panel hover:bg-subtle disabled:opacity-45 disabled:hover:bg-panel disabled:cursor-not-allowed text-left cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <span className="leading-tight">
              <span className="block text-xs font-medium text-ink">SVG</span>
              <span className="hidden 2xl:block text-[9.5px] text-ink-muted">Vector / compartir</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadDxf}
            disabled={exportBlocked}
            title={exportBlocked ? 'Resuelve los errores de fabricación o confirma la exportación manual' : 'DXF — Archivo CAD para corte CNC'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-line bg-panel hover:bg-subtle disabled:opacity-45 disabled:hover:bg-panel disabled:cursor-not-allowed text-left cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <span className="leading-tight">
              <span className="block text-xs font-medium text-ink">DXF</span>
              <span className="hidden 2xl:block text-[9.5px] text-ink-muted">Corte CNC / CAD</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={exportBlocked}
            title={exportBlocked ? 'Resuelve los errores de fabricación o confirma la exportación manual' : 'CSV — Orden de corte para Excel o maderería'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-line bg-panel hover:bg-subtle disabled:opacity-45 disabled:hover:bg-panel disabled:cursor-not-allowed text-left cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-ok shrink-0" />
            <span className="leading-tight">
              <span className="block text-xs font-medium text-ink">
                CSV <span className="hidden sm:inline">Taller</span>
              </span>
              <span className="hidden 2xl:block text-[9.5px] text-ink-muted">Orden de corte · Excel</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => openPrintableBlueprint(project)}
            disabled={exportBlocked}
            title={exportBlocked ? 'Resuelve los errores de fabricación o confirma la exportación manual' : 'PDF — Imprimir en casa a escala 100%'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-accent hover:bg-accent-hover disabled:opacity-45 disabled:hover:bg-accent disabled:cursor-not-allowed text-panel text-left cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-tight">
              <span className="block text-xs font-medium">PDF</span>
              <span className="hidden 2xl:block text-[9.5px] text-panel/80">En casa al 100%</span>
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable Sheet + Cut List */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Manufacturing Block Alert for Hard Errors */}
        {hardErrors.length > 0 && (
          <div
            role="alert"
            className="bg-[#FFF0EA] border border-alert text-alert rounded-[6px] px-3.5 py-2.5 text-xs space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-semibold">
                  Exportación bloqueada por {hardErrors.length}{' '}
                  {hardErrors.length === 1 ? 'error' : 'errores'} de fabricación
                </p>
                <ul className="list-disc pl-4 space-y-1 text-ink">
                  {hardErrors.map((err) => (
                    <li key={err.id} className="leading-snug flex flex-wrap items-center justify-between gap-2">
                      <span className="flex-1 min-w-[200px]">{err.message}</span>
                      <button
                        type="button"
                        onClick={() => jumpToFix(err.componentIds?.[0])}
                        className="px-2 py-0.5 rounded border border-alert/40 bg-panel hover:bg-[#FFF8F5] text-alert text-[11px] font-medium cursor-pointer shrink-0"
                      >
                        Corregir en 3D →
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1.5 border-t border-alert/25 text-ink font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmUnsafeExport}
                onChange={(e) => setConfirmUnsafeExport(e.target.checked)}
                className="accent-alert cursor-pointer"
              />
              Entiendo que existen errores de fabricación y quiero exportar igualmente
            </label>
          </div>
        )}

        {/* Layout Overflow Banner */}
        {layoutInfo.overflowWarning && (
          <div className="flex items-start gap-2 bg-[#FFF9ED] border border-warn/40 text-[#7A520B] rounded-[6px] px-3 py-2 text-xs">
            <AlertTriangle className="w-4 h-4 text-warn shrink-0 mt-0.5" />
            <p className="leading-snug">{layoutInfo.overflowWarning}</p>
          </div>
        )}

        {/* Verification Warning Banner */}
        <div className="flex items-start gap-2 bg-[#FFF4EE] border border-alert/40 text-alert rounded-[6px] px-3 py-2 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-snug">{cutList.verificationNotice}</p>
        </div>

        {/* SVG Preview Canvas */}
        <div className="bg-subtle/60 border border-line rounded-[6px] p-2 sm:p-3 overflow-auto">
          {blobUrl ? (
            <div className="w-full max-w-[960px] mx-auto">
              <img
                src={blobUrl}
                alt={`Plano técnico de ${project.name}`}
                className="bg-panel border border-line shadow-[0_2px_10px_rgba(24,26,27,0.08)] block h-auto mx-auto"
                style={{
                  width: zoom <= 1 ? `${Math.round(zoom * 100)}%` : `${Math.round(zoom * 100)}%`,
                  maxWidth: zoom <= 1 ? '100%' : 'none',
                }}
              />
            </div>
          ) : null}
        </div>

        {/* Cut List Table */}
        <section className="bg-panel border border-line rounded-[6px] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-line bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-semibold text-sm text-ink">Lista de cortes</h3>
              <p className="text-[11px] text-ink-muted mt-0.5">{cutList.convention}</p>
            </div>
            <div className="text-xs font-mono-num bg-panel border border-line rounded px-2 py-1 text-ink">
              Total neto: <strong>{cutList.totalAreaM2.toFixed(2)} m²</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-line bg-paper text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="text-left px-3 py-2 font-semibold">Pieza</th>
                  <th className="text-center px-2 py-2 font-semibold">Cant.</th>
                  <th className="text-right px-3 py-2 font-semibold">Medidas (mm)</th>
                  <th className="text-right px-3 py-2 font-semibold">Espesor</th>
                  <th className="text-right px-3 py-2 font-semibold">Área (m²)</th>
                  <th className="text-left px-3 py-2 font-semibold">Mecanizados</th>
                </tr>
              </thead>
              <tbody>
                {cutList.items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b last:border-b-0 border-line/70 hover:bg-subtle/30"
                  >
                    <td className="px-3 py-2 font-medium text-ink whitespace-nowrap">
                      {item.piece}
                    </td>
                    <td className="px-2 py-2 text-center font-mono-num text-ink">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num text-ink whitespace-nowrap">
                      {item.widthMm.toFixed(1)} × {item.heightMm.toFixed(1)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num text-ink-muted whitespace-nowrap">
                      {item.thicknessMm.toFixed(1)} mm
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num text-ink-muted whitespace-nowrap">
                      {(item.areaM2 * item.quantity).toFixed(3)}
                    </td>
                    <td className="px-3 py-2 text-ink-muted">{item.machiningNotes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-3.5 py-2 border-t border-line bg-paper text-[11px] text-ink-muted">
            {cutList.recommendedSheetNote}
          </div>
        </section>
      </div>
    </div>
  );
};
