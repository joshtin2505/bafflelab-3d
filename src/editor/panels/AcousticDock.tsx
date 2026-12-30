import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { DockTab, useProjectStore } from '../../store/useProjectStore.ts';
import { AcousticsAnalysis } from '../../domain/acoustics/engine.ts';

interface AcousticDockProps {
  analysis: AcousticsAnalysis;
}

const LOG_MIN_BASS = Math.log10(20);
const LOG_MAX_BASS = Math.log10(300);
const LOG_MIN_FULL = Math.log10(20);
const LOG_MAX_FULL = Math.log10(20000);

function logX(f: number, fMinLog: number, fMaxLog: number, left: number, plotW: number): number {
  const ratio = (Math.log10(Math.max(1, f)) - fMinLog) / (fMaxLog - fMinLog);
  return left + Math.max(0, Math.min(1, ratio)) * plotW;
}

function linY(v: number, vMin: number, vMax: number, top: number, plotH: number): number {
  const ratio = (v - vMin) / (vMax - vMin);
  return top + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
}

function buildPolyline(
  pts: { x: number; y: number }[]
): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function formatFreq(f: number): string {
  return f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)}k` : `${Math.round(f)}`;
}

const StatPill: React.FC<{ label: string; value: string; accent?: boolean; alert?: boolean }> = ({
  label,
  value,
  accent,
  alert,
}) => (
  <div
    className={`px-2 py-1 rounded-[4px] border text-[10px] leading-tight shrink-0 ${
      alert
        ? 'bg-[#FFF4EE] border-alert/35 text-alert'
        : accent
          ? 'bg-accent/8 border-accent/30 text-accent'
          : 'bg-paper border-line text-ink'
    }`}
  >
    <span className="text-ink-muted mr-1">{label}</span>
    <span className="font-mono-num font-semibold">{value}</span>
  </div>
);

export const AcousticDock: React.FC<AcousticDockProps> = ({ analysis }) => {
  const dockTab = useProjectStore((s) => s.dockTab);
  const dockCollapsed = useProjectStore((s) => s.dockCollapsed);
  const viewMode = useProjectStore((s) => s.viewMode);
  const setDockTab = useProjectStore((s) => s.setDockTab);
  const setDockCollapsed = useProjectStore((s) => s.setDockCollapsed);
  const setViewMode = useProjectStore((s) => s.setViewMode);
  const selectComponent = useProjectStore((s) => s.selectComponent);
  const setSidebarTab = useProjectStore((s) => s.setSidebarTab);
  const setSidebarCollapsed = useProjectStore((s) => s.setSidebarCollapsed);

  const [miniMode, setMiniMode] = useState<'excursion' | 'velocity'>('excursion');
  const [bassHoverIdx, setBassHoverIdx] = useState<number | null>(null);
  const [crossHoverIdx, setCrossHoverIdx] = useState<number | null>(null);

  const errorCount = analysis.issues.filter((i) => i.severity === 'error').length;
  const warnCount = analysis.issues.filter((i) => i.severity === 'warning').length;
  const alertTotal = errorCount + warnCount;

  const isReflex = analysis.reflex !== null;
  const bassPoints = analysis.reflex
    ? analysis.reflex.points.map((p) => ({
        freqHz: p.freqHz,
        splDb: p.splDb,
        excursionMm: p.coneExcursionMm,
        portVelMs: p.portAirVelocityMs,
      }))
    : analysis.sealed
      ? analysis.sealed.points.map((p) => ({
          freqHz: p.freqHz,
          splDb: p.splDb,
          excursionMm: p.excursionMm,
          portVelMs: null as number | null,
        }))
      : [];

  const fbOrFc = analysis.reflex ? analysis.reflex.fbHz : analysis.sealed?.fcHz ?? null;
  const xmaxMm = analysis.reflex?.xmaxMm ?? analysis.sealed?.xmaxMm ?? null;
  const f3Band = analysis.reflex?.f3PassbandHz ?? analysis.sealed?.f3PassbandHz ?? null;
  const f3Peak = analysis.reflex?.f3PeakHz ?? analysis.sealed?.f3PeakHz ?? null;
  const bassAssumptions = analysis.reflex?.assumptions ?? analysis.sealed?.assumptions ?? [];

  // Mode axis matrix (n=1,2,3)
  const modeMatrix = useMemo(() => {
    const axes: ('Ancho (W)' | 'Alto (H)' | 'Profundidad (D)')[] = [
      'Ancho (W)',
      'Alto (H)',
      'Profundidad (D)',
    ];
    return axes.map((axis) => {
      const items = analysis.modes.modes.filter((m) => m.axis === axis);
      return {
        axis,
        lengthMm: items[0]?.lengthMm ?? 0,
        n1: items.find((m) => m.harmonic === 1)?.freqHz ?? null,
        n2: items.find((m) => m.harmonic === 2)?.freqHz ?? null,
        n3: items.find((m) => m.harmonic === 3)?.freqHz ?? null,
      };
    });
  }, [analysis.modes.modes]);

  const TABS: { id: DockTab; label: string }[] = [
    { id: 'bass', label: 'Graves T/S' },
    { id: 'crossover', label: 'Crossover (Teórico)' },
    { id: 'modes', label: 'Modos' },
    { id: 'issues', label: 'Validación' },
  ];

  // SVG constants for Bass SPL chart
  const splW = 460;
  const splH = 132;
  const splPad = { l: 32, r: 10, t: 10, b: 20 };
  const splPlotW = splW - splPad.l - splPad.r;
  const splPlotH = splH - splPad.t - splPad.b;

  // SVG constants for Mini Excursion / Velocity chart
  const miniW = 290;
  const miniH = 132;
  const miniPad = { l: 32, r: 10, t: 10, b: 20 };
  const miniPlotW = miniW - miniPad.l - miniPad.r;
  const miniPlotH = miniH - miniPad.t - miniPad.b;

  const effectiveMiniMode = isReflex ? miniMode : 'excursion';
  const miniMaxVal = useMemo(() => {
    if (effectiveMiniMode === 'excursion') {
      const peak = bassPoints.reduce((m, p) => Math.max(m, p.excursionMm ?? 0), 0);
      return Math.max((xmaxMm ?? 4) * 1.4, peak * 1.15, 2);
    }
    const peakV = bassPoints.reduce((m, p) => Math.max(m, p.portVelMs ?? 0), 0);
    return Math.max(22, peakV * 1.15);
  }, [bassPoints, effectiveMiniMode, xmaxMm]);

  // SVG constants for Crossover chart
  const crW = 620;
  const crH = 132;
  const crPad = { l: 34, r: 12, t: 8, b: 20 };
  const crPlotW = crW - crPad.l - crPad.r;
  const crPlotH = crH - crPad.t - crPad.b;

  const handleSvgHover = (
    e: React.MouseEvent<SVGSVGElement>,
    left: number,
    plotW: number,
    fMinLog: number,
    fMaxLog: number,
    freqs: { freqHz: number }[],
    setter: (idx: number | null) => void
  ) => {
    if (freqs.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const viewW = e.currentTarget.viewBox.baseVal.width || rect.width;
    const mx = ((e.clientX - rect.left) / rect.width) * viewW;
    const ratio = (mx - left) / plotW;
    if (ratio < 0 || ratio > 1) {
      setter(null);
      return;
    }
    const targetF = Math.pow(10, fMinLog + ratio * (fMaxLog - fMinLog));
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < freqs.length; i++) {
      const d = Math.abs(Math.log10(freqs[i].freqHz) - Math.log10(targetF));
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setter(best);
  };

  const activeBassHover = bassHoverIdx !== null ? bassPoints[bassHoverIdx] : null;
  const activeCrossHover =
    crossHoverIdx !== null && analysis.crossover
      ? analysis.crossover.points[crossHoverIdx]
      : null;

  return (
    <section className="relative shrink-0 z-20">
      {/* Overlay Drawer above the fixed 38px tab strip (ZERO 3D viewport resize!) */}
      {!dockCollapsed && (
        <div className="absolute bottom-[38px] left-0 right-0 z-20 h-[min(248px,44dvh)] bg-panel border-t border-line shadow-[0_-6px_20px_rgba(24,26,27,0.08)] overflow-y-auto px-3 py-2">
          {/* === TAB: GRAVES T/S === */}
          {dockTab === 'bass' &&
            (analysis.sealed === null && analysis.reflex === null ? (
              <div data-tour="tour-dock-bass" className="h-full flex items-center justify-center p-2">
                <div className="max-w-lg w-full bg-[#FFF4EE] border border-alert/35 rounded-[6px] p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-alert shrink-0 mt-0.5" />
                  <div className="space-y-1.5 min-w-0">
                    <h4 className="font-display font-semibold text-sm text-alert">
                      Simulación de graves no disponible
                    </h4>
                    <p className="text-xs text-ink leading-snug">
                      {analysis.acousticsUnavailableReason ??
                        'Revisa las dimensiones de la caja, el volumen físico neto o los parámetros del woofer asignado.'}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <StatPill
                        label="V neto"
                        value={`${analysis.volumes.physicalNetL.toFixed(2)} L`}
                        alert={analysis.volumes.physicalNetL <= 0}
                      />
                      <button
                        type="button"
                        onClick={() => setDockTab('issues')}
                        className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                      >
                        Ver validación →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
            <div data-tour="tour-dock-bass" className="h-full flex flex-col gap-1.5">
              {/* Top stat pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto shrink-0 pb-0.5">
                {isReflex ? (
                  <>
                    <StatPill
                      label="Fb"
                      value={analysis.reflex?.fbHz != null ? `${analysis.reflex.fbHz.toFixed(1)} Hz` : '—'}
                      accent
                    />
                    <StatPill
                      label="α"
                      value={analysis.reflex ? analysis.reflex.alpha.toFixed(2) : '—'}
                    />
                    <StatPill
                      label="h"
                      value={analysis.reflex?.hRatio != null ? analysis.reflex.hRatio.toFixed(2) : '—'}
                    />
                  </>
                ) : (
                  <>
                    <StatPill
                      label="Fc"
                      value={analysis.sealed ? `${analysis.sealed.fcHz.toFixed(1)} Hz` : '—'}
                      accent
                    />
                    <StatPill
                      label="Qtc"
                      value={analysis.sealed ? analysis.sealed.qtc.toFixed(2) : '—'}
                    />
                    <StatPill
                      label="α"
                      value={analysis.sealed ? analysis.sealed.alpha.toFixed(2) : '—'}
                    />
                  </>
                )}
                <StatPill
                  label="F3 (banda)"
                  value={f3Band != null ? `${f3Band.toFixed(1)} Hz` : '—'}
                />
                <StatPill
                  label="F3 (pico)"
                  value={f3Peak != null ? `${f3Peak.toFixed(1)} Hz` : '—'}
                />
                <StatPill
                  label="V neto"
                  value={`${analysis.volumes.physicalNetL.toFixed(2)} L`}
                  alert={analysis.volumes.physicalNetL <= 0}
                />
                <StatPill
                  label="V acústico"
                  value={`${analysis.volumes.effectiveAcousticL.toFixed(2)} L`}
                />
                {activeBassHover && (
                  <span className="ml-auto text-[10px] font-mono-num text-ink bg-subtle border border-line rounded px-1.5 py-0.5 whitespace-nowrap">
                    {activeBassHover.freqHz.toFixed(1)} Hz · {activeBassHover.splDb.toFixed(1)} dB
                    {activeBassHover.excursionMm != null
                      ? ` · ${activeBassHover.excursionMm.toFixed(2)} mm`
                      : ''}
                    {activeBassHover.portVelMs != null
                      ? ` · ${activeBassHover.portVelMs.toFixed(1)} m/s`
                      : ''}
                  </span>
                )}
              </div>

              {/* Dual SVG Plots */}
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {/* SPL Response */}
                <div className="min-h-[120px] bg-paper/60 border border-line rounded-[5px] p-1 flex flex-col">
                  <div className="flex items-center justify-between px-1 text-[10px] text-ink-muted shrink-0">
                    <span className="font-medium text-ink">Respuesta SPL relativa (20–300 Hz)</span>
                    <span className="font-mono-num">
                      {analysis.effectiveDriveVrms.toFixed(1)} Vrms
                    </span>
                  </div>
                  <svg
                    viewBox={`0 0 ${splW} ${splH}`}
                    className="w-full h-full min-h-0"
                    onMouseMove={(e) =>
                      handleSvgHover(
                        e,
                        splPad.l,
                        splPlotW,
                        LOG_MIN_BASS,
                        LOG_MAX_BASS,
                        bassPoints,
                        setBassHoverIdx
                      )
                    }
                    onMouseLeave={() => setBassHoverIdx(null)}
                  >
                    {/* Horizontal dB grid */}
                    {[-24, -18, -12, -6, -3, 0, 6].map((db) => {
                      const y = linY(db, -24, 6, splPad.t, splPlotH);
                      const isRef = db === 0 || db === -3;
                      return (
                        <g key={db}>
                          <line
                            x1={splPad.l}
                            y1={y}
                            x2={splW - splPad.r}
                            y2={y}
                            stroke={db === -3 ? '#1D5B9B' : db === 0 ? '#A9A69C' : '#E2DFD8'}
                            strokeWidth={isRef ? 0.9 : 0.7}
                            strokeDasharray={db === -3 ? '3,3' : undefined}
                            opacity={db === -3 ? 0.55 : 1}
                          />
                          <text
                            x={splPad.l - 4}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-ink-muted font-mono-num"
                            fontSize="8.5"
                          >
                            {db > 0 ? `+${db}` : db}
                          </text>
                        </g>
                      );
                    })}

                    {/* Log Frequency grid */}
                    {[20, 30, 40, 50, 60, 80, 100, 150, 200, 300].map((f) => {
                      const x = logX(f, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW);
                      return (
                        <g key={f}>
                          <line
                            x1={x}
                            y1={splPad.t}
                            x2={x}
                            y2={splH - splPad.b}
                            stroke="#E2DFD8"
                            strokeWidth="0.7"
                          />
                          <text
                            x={x}
                            y={splH - 6}
                            textAnchor="middle"
                            className="fill-ink-muted font-mono-num"
                            fontSize="8.5"
                          >
                            {f}
                          </text>
                        </g>
                      );
                    })}

                    {/* Fb / Fc Marker */}
                    {fbOrFc != null && fbOrFc >= 20 && fbOrFc <= 300 && (
                      <g>
                        <line
                          x1={logX(fbOrFc, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW)}
                          y1={splPad.t}
                          x2={logX(fbOrFc, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW)}
                          y2={splH - splPad.b}
                          stroke="#C4511F"
                          strokeWidth="1"
                          strokeDasharray="2,2"
                        />
                        <text
                          x={logX(fbOrFc, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW) + 3}
                          y={splPad.t + 9}
                          fill="#C4511F"
                          fontSize="8"
                          className="font-mono-num font-semibold"
                        >
                          {isReflex ? 'Fb' : 'Fc'} {fbOrFc.toFixed(0)}
                        </text>
                      </g>
                    )}

                    {/* SPL Curve */}
                    {bassPoints.length > 0 && (
                      <polyline
                        fill="none"
                        stroke="#1D5B9B"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        points={buildPolyline(
                          bassPoints.map((p) => ({
                            x: logX(p.freqHz, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW),
                            y: linY(p.splDb, -24, 6, splPad.t, splPlotH),
                          }))
                        )}
                      />
                    )}

                    {/* Hover dot */}
                    {activeBassHover && (
                      <circle
                        cx={logX(activeBassHover.freqHz, LOG_MIN_BASS, LOG_MAX_BASS, splPad.l, splPlotW)}
                        cy={linY(activeBassHover.splDb, -24, 6, splPad.t, splPlotH)}
                        r="3"
                        fill="#1D5B9B"
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                    )}
                  </svg>
                </div>

                {/* Mini Excursion / Port Velocity Chart */}
                <div className="min-h-[120px] bg-paper/60 border border-line rounded-[5px] p-1 flex flex-col">
                  <div className="flex items-center justify-between gap-1 px-1 shrink-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMiniMode('excursion')}
                        className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                          effectiveMiniMode === 'excursion'
                            ? 'bg-panel text-accent border border-line font-medium'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        Excursión
                      </button>
                      {isReflex && (
                        <button
                          type="button"
                          onClick={() => setMiniMode('velocity')}
                          className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                            effectiveMiniMode === 'velocity'
                              ? 'bg-panel text-accent border border-line font-medium'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Puerto m/s
                        </button>
                      )}
                    </div>
                    <span className="text-[9px] text-ink-muted truncate">
                      {effectiveMiniMode === 'excursion' ? 'mm pico' : 'm/s pico'}
                    </span>
                  </div>

                  <svg viewBox={`0 0 ${miniW} ${miniH}`} className="w-full h-full min-h-0">
                    {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                      const val = frac * miniMaxVal;
                      const y = linY(val, 0, miniMaxVal, miniPad.t, miniPlotH);
                      return (
                        <g key={frac}>
                          <line
                            x1={miniPad.l}
                            y1={y}
                            x2={miniW - miniPad.r}
                            y2={y}
                            stroke="#E2DFD8"
                            strokeWidth="0.7"
                          />
                          <text
                            x={miniPad.l - 3}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-ink-muted font-mono-num"
                            fontSize="8"
                          >
                            {val.toFixed(miniMaxVal < 10 ? 1 : 0)}
                          </text>
                        </g>
                      );
                    })}

                    {[20, 40, 60, 100, 200, 300].map((f) => {
                      const x = logX(f, LOG_MIN_BASS, LOG_MAX_BASS, miniPad.l, miniPlotW);
                      return (
                        <text
                          key={f}
                          x={x}
                          y={miniH - 6}
                          textAnchor="middle"
                          className="fill-ink-muted font-mono-num"
                          fontSize="8"
                        >
                          {f}
                        </text>
                      );
                    })}

                    {/* Limit line: Xmax or 17 m/s */}
                    {effectiveMiniMode === 'excursion' && xmaxMm != null && (
                      <g>
                        <line
                          x1={miniPad.l}
                          y1={linY(xmaxMm, 0, miniMaxVal, miniPad.t, miniPlotH)}
                          x2={miniW - miniPad.r}
                          y2={linY(xmaxMm, 0, miniMaxVal, miniPad.t, miniPlotH)}
                          stroke="#C4511F"
                          strokeWidth="1"
                          strokeDasharray="3,2"
                        />
                        <text
                          x={miniW - miniPad.r - 2}
                          y={Math.max(miniPad.t + 8, linY(xmaxMm, 0, miniMaxVal, miniPad.t, miniPlotH) - 3)}
                          textAnchor="end"
                          fill="#C4511F"
                          fontSize="7.5"
                          className="font-mono-num font-semibold"
                        >
                          Xmax {xmaxMm.toFixed(1)}
                        </text>
                      </g>
                    )}

                    {effectiveMiniMode === 'velocity' && (
                      <g>
                        <line
                          x1={miniPad.l}
                          y1={linY(17, 0, miniMaxVal, miniPad.t, miniPlotH)}
                          x2={miniW - miniPad.r}
                          y2={linY(17, 0, miniMaxVal, miniPad.t, miniPlotH)}
                          stroke="#C4511F"
                          strokeWidth="1"
                          strokeDasharray="3,2"
                        />
                        <text
                          x={miniW - miniPad.r - 2}
                          y={Math.max(miniPad.t + 8, linY(17, 0, miniMaxVal, miniPad.t, miniPlotH) - 3)}
                          textAnchor="end"
                          fill="#C4511F"
                          fontSize="7.5"
                          className="font-mono-num font-semibold"
                        >
                          17 m/s
                        </text>
                      </g>
                    )}

                    {/* Curve */}
                    {bassPoints.length > 0 && (
                      <polyline
                        fill="none"
                        stroke={effectiveMiniMode === 'excursion' ? '#1E7A50' : '#B57A10'}
                        strokeWidth="1.8"
                        points={buildPolyline(
                          bassPoints
                            .map((p) => {
                              const v =
                                effectiveMiniMode === 'excursion' ? p.excursionMm : p.portVelMs;
                              if (v === null) return null;
                              return {
                                x: logX(p.freqHz, LOG_MIN_BASS, LOG_MAX_BASS, miniPad.l, miniPlotW),
                                y: linY(v, 0, miniMaxVal, miniPad.t, miniPlotH),
                              };
                            })
                            .filter((x): x is { x: number; y: number } => x !== null)
                        )}
                      />
                    )}
                  </svg>
                </div>
              </div>

              {/* Compact Scrubber + Assumptions Note */}
              <div className="flex items-center gap-2 shrink-0">
                {bassPoints.length > 0 && (
                  <label className="flex items-center gap-1.5 text-[10px] text-ink-muted shrink-0">
                    <span>Explorar Hz:</span>
                    <input
                      type="range"
                      min={0}
                      max={bassPoints.length - 1}
                      step={1}
                      value={bassHoverIdx ?? 0}
                      onChange={(e) => setBassHoverIdx(Number(e.target.value))}
                      aria-label="Explorar frecuencia de graves en Hz"
                      className="w-24 sm:w-32 h-1 accent-accent cursor-pointer"
                    />
                  </label>
                )}
                <p className="text-[10px] text-ink-muted truncate flex-1">
                  mm pico / m/s pico, estimación lineal de pequeña señal · {bassAssumptions[0] ?? ''}
                </p>
              </div>
            </div>
            ))}

          {/* === TAB: CROSSOVER (TEÓRICO) === */}
          {dockTab === 'crossover' &&
            (analysis.crossover === null ? (
              <div data-tour="tour-dock-crossover" className="h-full flex items-center justify-center p-2">
                <div className="max-w-md w-full bg-paper border border-line rounded-[6px] p-4 flex items-start gap-3">
                  <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-display font-semibold text-sm text-ink">
                      Crossover no disponible
                    </h4>
                    <p className="text-xs text-ink-muted leading-snug">
                      Añade al menos un woofer o tweeter para visualizar la respuesta teórica del filtro.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
            <div data-tour="tour-dock-crossover" className="h-full flex flex-col gap-1.5">
              {/* Prominent disclaimer banner */}
              <div className="flex items-start gap-1.5 bg-[#FFF9ED] border border-warn/40 text-[#7A520B] rounded-[4px] px-2 py-1 text-[10px] leading-snug shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5" />
                <span className="flex-1 min-w-0">{analysis.crossover.disclaimer}</span>
                {analysis.crossover.mode === 'woofer-only' && (
                  <span className="px-1.5 py-0.5 rounded bg-accent/15 text-accent font-mono-num font-semibold shrink-0">
                    1 vía (sin tweeter)
                  </span>
                )}
                {analysis.crossover.mode === 'tweeter-only' && (
                  <span className="px-1.5 py-0.5 rounded bg-warn/20 text-[#7A520B] font-mono-num font-semibold shrink-0">
                    Solo tweeter
                  </span>
                )}
              </div>

              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_220px] gap-2.5">
                {/* Crossover SVG Plot */}
                <div className="min-h-[124px] bg-paper/60 border border-line rounded-[5px] p-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] shrink-0">
                    <div className="flex items-center gap-3 text-ink-muted">
                      <span className="flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-ink inline-block" /> Suma
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-3 border-t-2 border-dashed border-accent inline-block" />{' '}
                        Woofer
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-3 border-t-2 border-dashed border-warn inline-block" />{' '}
                        Tweeter
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-3 border-t border-dotted border-ink-muted inline-block" />{' '}
                        Baffle step
                      </span>
                    </div>
                    {activeCrossHover && (
                      <span className="font-mono-num text-ink bg-panel border border-line rounded px-1">
                        {formatFreq(activeCrossHover.freqHz)} Hz · Suma{' '}
                        {activeCrossHover.sumDb.toFixed(1)} dB
                      </span>
                    )}
                  </div>

                  <svg
                    viewBox={`0 0 ${crW} ${crH}`}
                    className="w-full h-full min-h-0"
                    onMouseMove={(e) =>
                      handleSvgHover(
                        e,
                        crPad.l,
                        crPlotW,
                        LOG_MIN_FULL,
                        LOG_MAX_FULL,
                        analysis.crossover!.points,
                        setCrossHoverIdx
                      )
                    }
                    onMouseLeave={() => setCrossHoverIdx(null)}
                  >
                    {[-30, -24, -18, -12, -6, 0, 6, 12].map((db) => {
                      const y = linY(db, -30, 12, crPad.t, crPlotH);
                      return (
                        <g key={db}>
                          <line
                            x1={crPad.l}
                            y1={y}
                            x2={crW - crPad.r}
                            y2={y}
                            stroke={db === 0 ? '#9E9B92' : '#E2DFD8'}
                            strokeWidth={db === 0 ? 1 : 0.7}
                          />
                          <text
                            x={crPad.l - 4}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-ink-muted font-mono-num"
                            fontSize="8.5"
                          >
                            {db > 0 ? `+${db}` : db}
                          </text>
                        </g>
                      );
                    })}

                    {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f) => {
                      const x = logX(f, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW);
                      return (
                        <g key={f}>
                          <line
                            x1={x}
                            y1={crPad.t}
                            x2={x}
                            y2={crH - crPad.b}
                            stroke="#E2DFD8"
                            strokeWidth="0.7"
                          />
                          <text
                            x={x}
                            y={crH - 6}
                            textAnchor="middle"
                            className="fill-ink-muted font-mono-num"
                            fontSize="8.5"
                          >
                            {formatFreq(f)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Baffle step approx (dotted muted) */}
                    <polyline
                      fill="none"
                      stroke="#7D8287"
                      strokeWidth="1.1"
                      strokeDasharray="1.5,2.5"
                      points={buildPolyline(
                        analysis.crossover.points.map((p) => ({
                          x: logX(p.freqHz, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW),
                          y: linY(p.baffleStepDb, -30, 12, crPad.t, crPlotH),
                        }))
                      )}
                    />

                    {/* Woofer (blue dashed) */}
                    <polyline
                      fill="none"
                      stroke="#1D5B9B"
                      strokeWidth="1.4"
                      strokeDasharray="4,3"
                      points={buildPolyline(
                        analysis.crossover.points.map((p) => ({
                          x: logX(p.freqHz, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW),
                          y: linY(p.wooferDb, -30, 12, crPad.t, crPlotH),
                        }))
                      )}
                    />

                    {/* Tweeter (amber dashed) */}
                    <polyline
                      fill="none"
                      stroke="#B57A10"
                      strokeWidth="1.4"
                      strokeDasharray="4,3"
                      points={buildPolyline(
                        analysis.crossover.points.map((p) => ({
                          x: logX(p.freqHz, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW),
                          y: linY(p.tweeterDb, -30, 12, crPad.t, crPlotH),
                        }))
                      )}
                    />

                    {/* Sum (graphite bold solid) */}
                    <polyline
                      fill="none"
                      stroke="#181A1B"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                      points={buildPolyline(
                        analysis.crossover.points.map((p) => ({
                          x: logX(p.freqHz, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW),
                          y: linY(p.sumDb, -30, 12, crPad.t, crPlotH),
                        }))
                      )}
                    />

                    {activeCrossHover && (
                      <circle
                        cx={logX(activeCrossHover.freqHz, LOG_MIN_FULL, LOG_MAX_FULL, crPad.l, crPlotW)}
                        cy={linY(activeCrossHover.sumDb, -30, 12, crPad.t, crPlotH)}
                        r="3"
                        fill="#181A1B"
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                    )}
                  </svg>
                </div>

                {/* Flatness Summary Card */}
                <div className="bg-paper border border-line rounded-[5px] p-2 flex flex-col justify-between text-[11px] overflow-y-auto">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                      Planicidad del modelo teórico
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-bold text-ink">
                        ±{analysis.crossover.modelFlatnessPlusMinusDb.toFixed(2)} dB
                      </span>
                      <span className="font-mono-num text-[11px] text-ink-muted">
                        RMS {analysis.crossover.modelFlatnessRmsDb.toFixed(2)} dB
                      </span>
                    </div>
                    <div className="text-[10px] text-ink-muted mt-0.5 leading-snug">
                      {analysis.crossover.flatnessBandLabel}
                    </div>
                    <div className="text-[10px] text-ink-muted mt-1 font-mono-num">
                      Baffle step f3 ≈ {analysis.crossover.baffleStepF3Hz} Hz
                    </div>
                  </div>
                  <div className="mt-1.5 pt-1.5 border-t border-line text-[10px] text-ink leading-snug">
                    {analysis.crossover.polarityTip}
                  </div>
                </div>
              </div>

              {analysis.crossover.points.length > 0 && (
                <div className="flex items-center gap-2 shrink-0 text-[10px] text-ink-muted">
                  <label className="flex items-center gap-1.5 shrink-0">
                    <span>Explorar Hz:</span>
                    <input
                      type="range"
                      min={0}
                      max={analysis.crossover.points.length - 1}
                      step={1}
                      value={crossHoverIdx ?? 0}
                      onChange={(e) => setCrossHoverIdx(Number(e.target.value))}
                      aria-label="Explorar frecuencia del crossover en Hz"
                      className="w-28 sm:w-40 h-1 accent-accent cursor-pointer"
                    />
                  </label>
                  {activeCrossHover && (
                    <span className="font-mono-num text-ink truncate">
                      {formatFreq(activeCrossHover.freqHz)} Hz · Suma{' '}
                      {activeCrossHover.sumDb.toFixed(1)} dB · WF{' '}
                      {activeCrossHover.wooferDb.toFixed(1)} · TW{' '}
                      {activeCrossHover.tweeterDb.toFixed(1)}
                    </span>
                  )}
                </div>
              )}
            </div>
            ))}

          {/* === TAB: MODOS === */}
          {dockTab === 'modes' && (
            <div data-tour="tour-dock-modes-val" className="h-full flex flex-col gap-2 overflow-y-auto">
              {analysis.modes.coincidences.length > 0 && (
                <div className="bg-[#FFF9ED] border border-warn/40 text-[#7A520B] rounded-[4px] px-2.5 py-1.5 text-[11px] flex items-start gap-1.5 shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <strong className="font-semibold">Coincidencias modales (&lt;5%):</strong>{' '}
                    {analysis.modes.coincidences.map((c) => c.label).join(' · ')}
                  </div>
                </div>
              )}

              <div className="border border-line rounded-[5px] overflow-hidden bg-paper shrink-0">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-subtle/70 border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="text-left px-2.5 py-1.5 font-semibold">Eje interior</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold">Dimensión</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold">n = 1</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold">n = 2</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold">n = 3</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modeMatrix.map((row) => (
                      <tr key={row.axis} className="border-b last:border-b-0 border-line/70">
                        <td className="px-2.5 py-1.5 font-medium text-ink">{row.axis}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono-num text-ink-muted">
                          {row.lengthMm.toFixed(0)} mm
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono-num text-ink">
                          {row.n1 != null ? `${row.n1.toFixed(0)} Hz` : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono-num text-ink">
                          {row.n2 != null ? `${row.n2.toFixed(0)} Hz` : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono-num text-ink">
                          {row.n3 != null ? `${row.n3.toFixed(0)} Hz` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-ink-muted leading-snug">{analysis.modes.note}</p>
            </div>
          )}

          {/* === TAB: VALIDACIÓN === */}
          {dockTab === 'issues' && (
            <div data-tour="tour-dock-modes-val" className="h-full overflow-y-auto pr-0.5">
              {analysis.issues.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-1.5 text-ok">
                  <CheckCircle2 className="w-6 h-6" />
                  <span className="text-sm font-medium">
                    Sin colisiones ni errores detectados
                  </span>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {analysis.issues.map((issue) => {
                    const hasComp = Boolean(issue.componentIds && issue.componentIds.length > 0);
                    const icon =
                      issue.severity === 'error' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-alert shrink-0 mt-0.5" />
                      ) : issue.severity === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                      );
                    const tone =
                      issue.severity === 'error'
                        ? 'bg-[#FFF4EE] border-alert/35 text-ink hover:border-alert'
                        : issue.severity === 'warning'
                          ? 'bg-[#FFF9ED] border-warn/35 text-ink hover:border-warn'
                          : 'bg-paper border-line text-ink hover:border-accent/50';

                    return (
                      <li key={issue.id}>
                        <div
                          className={`w-full flex items-start gap-2 px-2.5 py-1.5 rounded-[5px] border text-left text-xs transition-colors ${tone}`}
                        >
                          {icon}
                          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
                            <span className="leading-snug flex-1 min-w-[180px]">
                              {issue.message}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (viewMode === 'blueprints') setViewMode('xray');
                                setSidebarCollapsed(false);
                                if (issue.componentIds?.[0]) {
                                  selectComponent(issue.componentIds[0]);
                                  setSidebarTab('components');
                                } else {
                                  setSidebarTab('cabinet');
                                }
                              }}
                              className="px-2 py-0.5 rounded-[4px] border border-accent/35 bg-panel hover:bg-accent/10 text-[10.5px] font-medium text-accent cursor-pointer shrink-0 transition-colors"
                            >
                              {hasComp ? 'Abrir pieza →' : 'Ir a corregir →'}
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Fixed 38px Bottom Tab Bar */}
      <div className="h-[38px] px-2.5 flex items-center justify-between border-t border-line bg-panel shrink-0 relative z-20">
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto whitespace-nowrap no-scrollbar">
          {TABS.map((t) => {
            const active = !dockCollapsed && dockTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (!dockCollapsed && dockTab === t.id) {
                    setDockCollapsed(true);
                  } else {
                    setDockTab(t.id);
                    if (dockCollapsed) setDockCollapsed(false);
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-medium whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                  active
                    ? 'bg-accent/10 text-accent border border-accent/30'
                    : 'text-ink-muted hover:text-ink hover:bg-subtle border border-transparent'
                }`}
              >
                <span>{t.label}</span>
                {t.id === 'issues' && alertTotal > 0 && (
                  <span
                    className={`px-1.5 py-px rounded-full text-[10px] font-mono-num font-semibold text-panel ${
                      errorCount > 0 ? 'bg-alert' : 'bg-warn'
                    }`}
                  >
                    {alertTotal}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setDockCollapsed(!dockCollapsed)}
          aria-label={dockCollapsed ? 'Mostrar gráficas' : 'Ocultar gráficas'}
          className="flex items-center gap-1 px-2 py-1 rounded-[4px] text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0 ml-2 whitespace-nowrap"
        >
          <span className="hidden sm:inline">
            {dockCollapsed ? 'Mostrar gráficas' : 'Ocultar gráficas'}
          </span>
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>
    </section>
  );
};
