import React, { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Disc,
  Frame,
  HelpCircle,
  PanelRightClose,
  PanelRightOpen,
  Plug,
  Plus,
  Trash2,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { SidebarTab, useProjectStore } from '../../store/useProjectStore.ts';
import { AcousticsAnalysis } from '../../domain/acoustics/engine.ts';
import {
  CabinetComponent,
  CabinetFace,
  CrossoverTopology,
  DampingLevel,
  DriverSpec,
  END_CORRECTION_K,
  EndCorrectionPreset,
  FinishType,
} from '../../domain/project/types.ts';

interface SidebarInspectorProps {
  analysis: AcousticsAnalysis;
}

const TABS: { id: SidebarTab; label: string }[] = [
  { id: 'cabinet', label: 'Caja' },
  { id: 'components', label: 'Componentes' },
  { id: 'drivers', label: 'Drivers' },
  { id: 'acoustics', label: 'Acústica' },
];

const FACE_LABELS: Record<CabinetFace, string> = {
  front: 'Frente',
  back: 'Trasera',
  left: 'Lateral izq.',
  right: 'Lateral der.',
  top: 'Tapa sup.',
  bottom: 'Base inf.',
};

const FINISH_OPTIONS: { id: FinishType; label: string }[] = [
  { id: 'mdf', label: 'MDF crudo' },
  { id: 'birch', label: 'Abedul' },
  { id: 'studio-black', label: 'Negro estudio' },
];

const DAMPING_OPTIONS: { id: DampingLevel; label: string; factor: string }[] = [
  { id: 'none', label: 'Sin absorbente', factor: '×1.00' },
  { id: 'light', label: 'Ligero (paredes)', factor: '×1.06' },
  { id: 'medium', label: 'Medio', factor: '×1.12' },
  { id: 'heavy', label: 'Alto (relleno)', factor: '×1.18' },
];

const COMPONENT_ICON: Record<CabinetComponent['kind'], React.ReactNode> = {
  woofer: <Disc className="w-3.5 h-3.5" />,
  tweeter: <Disc className="w-3 h-3" />,
  port: <Wind className="w-3.5 h-3.5" />,
  brace: <Frame className="w-3.5 h-3.5" />,
  dspBoard: <Cpu className="w-3.5 h-3.5" />,
  terminal: <Plug className="w-3.5 h-3.5" />,
};

interface NumFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  title?: string;
}

const NumField: React.FC<NumFieldProps> = ({
  label,
  value,
  onChange,
  unit,
  step = 1,
  min,
  max,
  title,
}) => {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const [clampedNote, setClampedNote] = useState<string | null>(null);

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3))));
    }
  }, [value, focused]);

  useEffect(() => {
    if (!clampedNote) return;
    const t = window.setTimeout(() => setClampedNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [clampedNote]);

  const commit = (raw: string) => {
    const parsed = parseFloat(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setDraft(Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3))));
      return;
    }
    let clamped = parsed;
    if (min !== undefined) clamped = Math.max(min, clamped);
    if (max !== undefined) clamped = Math.min(max, clamped);
    if (clamped !== parsed) {
      const rangeStr =
        min !== undefined && max !== undefined
          ? `[${min}–${max}]`
          : min !== undefined
            ? `[≥ ${min}]`
            : `[≤ ${max}]`;
      setClampedNote(`Ajustado al rango ${rangeStr}`);
    }
    onChange(clamped);
  };

  return (
    <label className="flex flex-col gap-0.5 min-w-0" title={title}>
      <span className="text-[11px] text-ink-muted truncate">{label}</span>
      <div className="relative flex items-center">
        <input
          type="number"
          step={step}
          min={min}
          max={max}
          value={draft}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commit(draft);
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            const parsed = parseFloat(e.target.value);
            if (Number.isFinite(parsed)) {
              const okMin = min === undefined || parsed >= min;
              const okMax = max === undefined || parsed <= max;
              if (okMin && okMax) onChange(parsed);
            }
          }}
          className="w-full font-mono-num text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink focus:border-accent"
          style={unit ? { paddingRight: unit.length > 2 ? '34px' : '24px' } : undefined}
        />
        {unit && (
          <span className="absolute right-2 text-[10px] font-mono-num text-ink-muted pointer-events-none">
            {unit}
          </span>
        )}
      </div>
      {clampedNote && (
        <span className="text-[9.5px] font-mono-num text-warn leading-tight">
          {clampedNote}
        </span>
      )}
    </label>
  );
};

const NullableNumField: React.FC<{
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  step?: number;
  min?: number;
}> = ({ label, value, onChange, unit, step = 0.1, min = 0 }) => (
  <label className="flex flex-col gap-0.5 min-w-0">
    <span className="text-[11px] text-ink-muted truncate">{label}</span>
    <div className="relative flex items-center">
      <input
        type="number"
        step={step}
        min={min}
        placeholder="—"
        value={value ?? ''}
        onChange={(e) => {
          const raw = e.target.value.trim();
          if (raw === '') {
            onChange(null);
            return;
          }
          const parsed = parseFloat(raw);
          if (Number.isFinite(parsed) && parsed >= min) onChange(parsed);
        }}
        className="w-full font-mono-num text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink focus:border-accent"
        style={unit ? { paddingRight: unit.length > 2 ? '34px' : '24px' } : undefined}
      />
      {unit && (
        <span className="absolute right-2 text-[10px] font-mono-num text-ink-muted pointer-events-none">
          {unit}
        </span>
      )}
    </div>
  </label>
);

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-2 flex items-center gap-1.5">
    {children}
  </h3>
);

const GlossaryHint: React.FC<{ termId: string; onOpen: (id: string) => void }> = ({
  termId,
  onOpen,
}) => (
  <button
    type="button"
    onClick={() => onOpen(termId)}
    title="Ver explicación en el glosario"
    aria-label="Ver explicación en el glosario"
    className="ml-auto p-0.5 rounded-full text-ink-muted hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer shrink-0"
  >
    <HelpCircle className="w-3.5 h-3.5" />
  </button>
);

export const SidebarInspector: React.FC<SidebarInspectorProps> = ({ analysis }) => {
  const project = useProjectStore((s) => s.project);
  const sidebarTab = useProjectStore((s) => s.sidebarTab);
  const collapsed = useProjectStore((s) => s.sidebarCollapsed);
  const experienceMode = useProjectStore((s) => s.experienceMode);
  const selectedComponentId = useProjectStore((s) => s.selectedComponentId);

  const setSidebarTab = useProjectStore((s) => s.setSidebarTab);
  const setCollapsed = useProjectStore((s) => s.setSidebarCollapsed);
  const openGlossary = useProjectStore((s) => s.openGlossary);
  const updateCabinet = useProjectStore((s) => s.updateCabinet);
  const updateAcoustics = useProjectStore((s) => s.updateAcoustics);
  const updateCrossover = useProjectStore((s) => s.updateCrossover);
  const updateComponent = useProjectStore((s) => s.updateComponent);
  const updateDriver = useProjectStore((s) => s.updateDriver);
  const addComponent = useProjectStore((s) => s.addComponent);
  const removeComponent = useProjectStore((s) => s.removeComponent);
  const selectComponent = useProjectStore((s) => s.selectComponent);
  const applySolvedPortLength = useProjectStore((s) => s.applySolvedPortLength);

  const [addFace, setAddFace] = useState<'auto' | CabinetFace>('auto');
  const [selectedDriverId, setSelectedDriverId] = useState<string>(() => {
    return analysis.woofer?.id ?? project.drivers[0]?.id ?? '';
  });
  const isBeginner = experienceMode === 'beginner';

  const activeDriver: DriverSpec | undefined =
    project.drivers.find((d) => d.id === selectedDriverId) ??
    analysis.woofer ??
    project.drivers[0];

  const selectedComp = project.components.find((c) => c.id === selectedComponentId) ?? null;
  const collidingSet = new Set(analysis.collisions.collidingIds);
  const cab = project.cabinet;
  const cross = project.acoustics.crossover;
  const vol = analysis.volumes;

  if (collapsed) {
    return (
      <aside className="hidden lg:flex w-10 bg-panel border-l border-line flex-col items-center py-2 px-1 shrink-0 z-10">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expandir inspector"
          aria-label="Expandir inspector"
          className="p-1.5 rounded-[4px] hover:bg-subtle text-ink-muted hover:text-ink cursor-pointer"
        >
          <PanelRightOpen className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <>
      {/* Backdrop for slide-over drawer below 1024px */}
      <div
        className="fixed inset-0 top-12 z-30 bg-ink/25 lg:hidden"
        onClick={() => setCollapsed(true)}
        aria-hidden="true"
      />
      <aside className="fixed top-12 right-0 bottom-0 z-40 w-[min(340px,92vw)] shadow-2xl border-l border-line bg-panel flex flex-col min-h-0 lg:static lg:z-10 lg:w-[310px] xl:w-[324px] lg:shadow-none lg:shrink-0">
        {/* Tabs Header */}
        <div className="flex items-center border-b border-line bg-subtle/40 px-1 shrink-0">
          <div className="flex-1 flex items-center gap-0.5 py-1 min-w-0">
            {TABS.map((t) => {
              const active = sidebarTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSidebarTab(t.id)}
                  className={`py-1.5 px-2 text-[10.5px] font-medium rounded-[4px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-panel text-accent shadow-[0_1px_2px_rgba(24,26,27,0.06)] border border-line/80'
                      : 'text-ink-muted hover:text-ink border border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Contraer inspector"
            aria-label="Contraer inspector"
            className="p-1.5 ml-0.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0"
          >
            <PanelRightClose className="hidden lg:block w-3.5 h-3.5" />
            <X className="lg:hidden w-4 h-4" />
          </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* === TAB: CAJA === */}
        {sidebarTab === 'cabinet' && (
          <>
            <div data-tour="tour-cabinet-dims" className="space-y-4">
              <section>
                <SectionTitle>
                  <Box className="w-3 h-3" /> Dimensiones exteriores
                  <GlossaryHint termId="width-height-depth" onOpen={openGlossary} />
                </SectionTitle>
              <div className="grid grid-cols-3 gap-2">
                <NumField
                  label="Ancho W"
                  value={cab.widthMm}
                  min={80}
                  max={1200}
                  unit="mm"
                  onChange={(v) => updateCabinet({ widthMm: v })}
                />
                <NumField
                  label="Alto H"
                  value={cab.heightMm}
                  min={100}
                  max={2000}
                  unit="mm"
                  onChange={(v) => updateCabinet({ heightMm: v })}
                />
                <NumField
                  label="Prof. D"
                  value={cab.depthMm}
                  min={80}
                  max={1200}
                  unit="mm"
                  onChange={(v) => updateCabinet({ depthMm: v })}
                />
              </div>

              <div className="mt-2.5">
                <NumField
                  label="Espesor real (t)"
                  value={cab.thicknessMm}
                  min={6}
                  max={50}
                  step={0.1}
                  unit="mm"
                  onChange={(v) => updateCabinet({ thicknessMm: v })}
                />
              </div>
              <p className="mt-1.5 text-[10px] leading-snug text-ink-muted bg-subtle/60 border border-line/70 rounded px-2 py-1">
                Mide el tablero real con calibrador: el MDF nominal de 18 mm suele oscilar entre 17.5 y 18.4 mm.
              </p>
            </section>

            <section className="pt-3 border-t border-line">
              <SectionTitle>Arquitectura y acabado</SectionTitle>
              <div className="grid grid-cols-2 gap-1 bg-subtle p-0.5 rounded-[5px] border border-line mb-2.5">
                <button
                  type="button"
                  onClick={() => updateCabinet({ enclosureType: 'reflex' })}
                  className={`py-1.5 rounded-[4px] text-xs font-medium cursor-pointer transition-colors ${
                    cab.enclosureType === 'reflex'
                      ? 'bg-panel text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Bass-Reflex
                </button>
                <button
                  type="button"
                  onClick={() => updateCabinet({ enclosureType: 'sealed' })}
                  className={`py-1.5 rounded-[4px] text-xs font-medium cursor-pointer transition-colors ${
                    cab.enclosureType === 'sealed'
                      ? 'bg-panel text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Sellada
                </button>
              </div>

              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-ink-muted">Acabado</span>
                <select
                  value={cab.finish}
                  onChange={(e) => updateCabinet({ finish: e.target.value as FinishType })}
                  className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                >
                  {FINISH_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-0.5 mt-2">
                <span className="text-[11px] text-ink-muted">Absorbente interno</span>
                <select
                  value={cab.damping}
                  onChange={(e) => updateCabinet({ damping: e.target.value as DampingLevel })}
                  className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                >
                  {DAMPING_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} ({d.factor})
                    </option>
                  ))}
                </select>
              </label>

              {isBeginner ? (
                <details className="mt-2.5 rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                  <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                    Ajustes técnicos avanzados (modo experto)
                  </summary>
                  <div className="grid grid-cols-2 gap-2 mt-2 pb-1">
                    <NumField
                      label="Chaflán frontal"
                      value={cab.chamferMm}
                      min={0}
                      max={40}
                      step={1}
                      unit="mm"
                      onChange={(v) => updateCabinet({ chamferMm: v })}
                    />
                    <NumField
                      label="Margen borde mín."
                      value={cab.minEdgeMarginMm}
                      min={4}
                      max={60}
                      unit="mm"
                      onChange={(v) => updateCabinet({ minEdgeMarginMm: v })}
                    />
                  </div>
                </details>
              ) : (
                <div className="grid grid-cols-2 gap-2 mt-2.5">
                  <NumField
                    label="Chaflán frontal"
                    value={cab.chamferMm}
                    min={0}
                    max={40}
                    step={1}
                    unit="mm"
                    onChange={(v) => updateCabinet({ chamferMm: v })}
                  />
                  <NumField
                    label="Margen borde mín."
                    value={cab.minEdgeMarginMm}
                    min={4}
                    max={60}
                    unit="mm"
                    onChange={(v) => updateCabinet({ minEdgeMarginMm: v })}
                  />
                </div>
              )}
            </section>
            </div>

            {/* Contabilidad de Litraje */}
            <section data-tour="tour-volume-card" className="pt-3 border-t border-line">
              <SectionTitle>
                Contabilidad de litraje
                <GlossaryHint termId="volume-accounting" onOpen={openGlossary} />
              </SectionTitle>
              <div className="bg-paper border border-line rounded-[6px] p-2.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-medium">
                  <span className="text-ink">Bruto interno</span>
                  <span className="font-mono-num text-ink">
                    {vol.grossInternalL.toFixed(2)} L
                  </span>
                </div>

                <div className="border-t border-line/70 pt-1.5 space-y-1">
                  {vol.displacements.length === 0 ? (
                    <div className="text-[11px] text-ink-muted italic">
                      Sin desplazamientos registrados
                    </div>
                  ) : (
                    vol.displacements.map((item) => (
                      <div key={item.componentId} className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="text-ink-muted truncate">{item.label}</div>
                          {item.note && (
                            <div className="text-[10px] text-ink-muted/80 leading-tight">
                              {item.note}
                            </div>
                          )}
                        </div>
                        <span className="font-mono-num text-alert shrink-0">
                          −{item.volumeL.toFixed(2)} L
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="border-t border-line pt-1.5 flex items-center justify-between">
                  <span className="text-ink font-medium">Físico neto</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      vol.physicalNetL <= 0 ? 'text-alert' : 'text-ink'
                    }`}
                  >
                    {vol.physicalNetL.toFixed(2)} L
                  </span>
                </div>

                <div className="flex items-center justify-between bg-panel border border-accent/25 rounded px-2 py-1.5">
                  <span className="text-accent font-semibold">Acústico efectivo</span>
                  <span className="font-mono-num font-bold text-accent text-sm">
                    {vol.effectiveAcousticL.toFixed(2)} L
                  </span>
                </div>

                <p className="text-[10px] leading-snug text-ink-muted pt-0.5">
                  {vol.dampingNote}
                </p>
              </div>
            </section>
          </>
        )}

        {/* === TAB: COMPONENTES === */}
        {sidebarTab === 'components' && (
          <>
            <div data-tour="tour-components-list" className="space-y-4">
            <section>
              <SectionTitle>
                <Plus className="w-3 h-3" /> Añadir componente
              </SectionTitle>
              <label className="flex items-center justify-between gap-2 mb-2 text-[11px] text-ink-muted">
                <span>Cara destino</span>
                <select
                  value={addFace}
                  onChange={(e) => setAddFace(e.target.value as 'auto' | CabinetFace)}
                  className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                >
                  <option value="auto">Automática</option>
                  {(Object.keys(FACE_LABELS) as CabinetFace[]).map((f) => (
                    <option key={f} value={f}>
                      {FACE_LABELS[f]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { kind: 'port', label: 'Puerto' },
                    { kind: 'brace', label: 'Refuerzo' },
                    { kind: 'dspBoard', label: 'DSP' },
                    { kind: 'terminal', label: 'Bornera' },
                    { kind: 'woofer', label: 'Woofer' },
                    { kind: 'tweeter', label: 'Tweeter' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() =>
                      addComponent(
                        item.kind,
                        addFace === 'auto' || item.kind === 'brace' ? undefined : { face: addFace }
                      )
                    }
                    className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-[4px] border border-line bg-paper hover:bg-subtle hover:border-ink-muted/50 text-[11px] font-medium text-ink cursor-pointer transition-colors"
                  >
                    {COMPONENT_ICON[item.kind]}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="pt-3 border-t border-line">
              <SectionTitle>Piezas en caja ({project.components.length})</SectionTitle>
              <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                {project.components.map((comp) => {
                  const selected = comp.id === selectedComponentId;
                  const colliding = collidingSet.has(comp.id);
                  return (
                    <div
                      key={comp.id}
                      className={`flex items-center gap-1 rounded-[4px] border transition-colors ${
                        selected
                          ? 'bg-accent/10 border-accent/40 text-accent font-medium'
                          : 'bg-paper border-line/80 text-ink hover:bg-subtle'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectComponent(comp.id)}
                        className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left text-xs cursor-pointer"
                      >
                        <span className={selected ? 'text-accent' : 'text-ink-muted'}>
                          {COMPONENT_ICON[comp.kind]}
                        </span>
                        <span className="flex-1 truncate">{comp.label}</span>
                        {colliding && (
                          <span
                            className="w-2 h-2 rounded-full bg-alert shrink-0"
                            title="Colisión o margen insuficiente"
                          />
                        )}
                        <span className="text-[10px] font-mono-num text-ink-muted uppercase shrink-0">
                          {comp.kind === 'brace' ? comp.orientation[0] : comp.face.slice(0, 3)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeComponent(comp.id);
                        }}
                        title="Eliminar pieza"
                        aria-label={`Eliminar ${comp.label}`}
                        className="p-1 mr-1 rounded-[3px] text-ink-muted hover:text-alert hover:bg-[#FFF4EE] cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
            </div>

            {selectedComp ? (
              <section data-tour="tour-component-editor" className="pt-3 border-t border-line space-y-2.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted truncate">
                      Inspector de pieza
                    </h3>
                    {selectedComp.kind === 'port' && (
                      <GlossaryHint termId="port-fb" onOpen={openGlossary} />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeComponent(selectedComp.id)}
                    className="flex items-center gap-1 text-[11px] font-medium text-alert bg-[#FFF4EE]/60 hover:bg-[#FFF4EE] px-2 py-1 rounded border border-alert/30 cursor-pointer shrink-0"
                    title="Eliminar componente (Supr)"
                  >
                    <Trash2 className="w-3 h-3" /> Eliminar (Supr)
                  </button>
                </div>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-ink-muted">Etiqueta</span>
                  <input
                    type="text"
                    value={selectedComp.label}
                    onChange={(e) => updateComponent(selectedComp.id, { label: e.target.value })}
                    className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink"
                  />
                </label>

                {/* WOOFER / TWEETER */}
                {(selectedComp.kind === 'woofer' || selectedComp.kind === 'tweeter') && (
                  <>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-ink-muted">Transductor</span>
                      <select
                        value={selectedComp.driverId}
                        onChange={(e) =>
                          updateComponent(selectedComp.id, { driverId: e.target.value })
                        }
                        className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                      >
                        {project.drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.manufacturer} — {d.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-ink-muted">Cara de montaje</span>
                      <select
                        value={selectedComp.face}
                        onChange={(e) =>
                          updateComponent(selectedComp.id, {
                            face: e.target.value as CabinetFace,
                          })
                        }
                        className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                      >
                        {(Object.keys(FACE_LABELS) as CabinetFace[]).map((f) => (
                          <option key={f} value={f}>
                            {FACE_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <NumField
                        label="Pos. horiz. U"
                        value={selectedComp.uMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { uMm: v })}
                      />
                      <NumField
                        label="Pos. vert. V"
                        value={selectedComp.vMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { vMm: v })}
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-ink cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={selectedComp.flushMount}
                        onChange={(e) =>
                          updateComponent(selectedComp.id, { flushMount: e.target.checked })
                        }
                        className="accent-accent rounded cursor-pointer"
                      />
                      Montaje al ras (rebaje fresado)
                    </label>
                  </>
                )}

                {/* PORT */}
                {selectedComp.kind === 'port' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[11px] text-ink-muted">Cara de montaje</span>
                        <select
                          value={selectedComp.face}
                          onChange={(e) =>
                            updateComponent(selectedComp.id, {
                              face: e.target.value as CabinetFace,
                            })
                          }
                          className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                        >
                          {(Object.keys(FACE_LABELS) as CabinetFace[]).map((f) => (
                            <option key={f} value={f}>
                              {FACE_LABELS[f]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <NumField
                        label="Ø interior"
                        value={selectedComp.innerDiaMm}
                        min={10}
                        max={250}
                        step={0.5}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { innerDiaMm: v })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <NumField
                        label="Pos. horiz. U"
                        value={selectedComp.uMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { uMm: v })}
                      />
                      <NumField
                        label="Pos. vert. V"
                        value={selectedComp.vMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { vMm: v })}
                      />
                    </div>

                    {isBeginner ? (
                      <details className="rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                        <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                          Pared y corrección k (modo experto)
                        </summary>
                        <div className="space-y-2 mt-2 pb-1">
                          <div className="grid grid-cols-2 gap-2">
                            <NumField
                              label="Pared tubo"
                              value={selectedComp.wallThicknessMm}
                              min={1}
                              max={20}
                              step={0.5}
                              unit="mm"
                              onChange={(v) =>
                                updateComponent(selectedComp.id, { wallThicknessMm: v })
                              }
                            />
                            <label className="flex flex-col gap-0.5">
                              <span className="text-[11px] text-ink-muted">Corrección (k)</span>
                              <select
                                value={selectedComp.endCorrection}
                                onChange={(e) =>
                                  updateComponent(selectedComp.id, {
                                    endCorrection: e.target.value as EndCorrectionPreset,
                                  })
                                }
                                className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                              >
                                <option value="free-free">Libre-libre (0.614)</option>
                                <option value="one-flange">1 brida (0.732)</option>
                                <option value="two-flanges">2 bridas (0.850)</option>
                                <option value="custom">Personalizado</option>
                              </select>
                            </label>
                          </div>
                          {selectedComp.endCorrection === 'custom' && (
                            <NumField
                              label="Factor k personalizado"
                              value={selectedComp.customK}
                              min={0}
                              max={2}
                              step={0.01}
                              onChange={(v) => updateComponent(selectedComp.id, { customK: v })}
                            />
                          )}
                        </div>
                      </details>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <NumField
                            label="Pared tubo"
                            value={selectedComp.wallThicknessMm}
                            min={1}
                            max={20}
                            step={0.5}
                            unit="mm"
                            onChange={(v) =>
                              updateComponent(selectedComp.id, { wallThicknessMm: v })
                            }
                          />
                          <label className="flex flex-col gap-0.5">
                            <span className="text-[11px] text-ink-muted">Corrección (k)</span>
                            <select
                              value={selectedComp.endCorrection}
                              onChange={(e) =>
                                updateComponent(selectedComp.id, {
                                  endCorrection: e.target.value as EndCorrectionPreset,
                                })
                              }
                              className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                            >
                              <option value="free-free">Libre-libre (0.614)</option>
                              <option value="one-flange">1 brida (0.732)</option>
                              <option value="two-flanges">2 bridas (0.850)</option>
                              <option value="custom">Personalizado</option>
                            </select>
                          </label>
                        </div>
                        {selectedComp.endCorrection === 'custom' && (
                          <NumField
                            label="Factor k personalizado"
                            value={selectedComp.customK}
                            min={0}
                            max={2}
                            step={0.01}
                            onChange={(v) => updateComponent(selectedComp.id, { customK: v })}
                          />
                        )}
                      </>
                    )}

                    {analysis.primaryPort?.id === selectedComp.id && (
                      <div className="grid grid-cols-2 gap-1 bg-subtle p-0.5 rounded-[5px] border border-line">
                        <button
                          type="button"
                          onClick={() =>
                            updateComponent(selectedComp.id, { solverMode: 'length-to-fb' })
                          }
                          className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer transition-colors ${
                            selectedComp.solverMode === 'length-to-fb'
                              ? 'bg-panel text-accent shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Longitud → Fb
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateComponent(selectedComp.id, { solverMode: 'fb-to-length' })
                          }
                          className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer transition-colors ${
                            selectedComp.solverMode === 'fb-to-length'
                              ? 'bg-panel text-accent shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Fb obj. → Long.
                        </button>
                      </div>
                    )}

                    {analysis.primaryPort?.id !== selectedComp.id ||
                    selectedComp.solverMode === 'length-to-fb' ? (
                      <NumField
                        label="Longitud física"
                        value={selectedComp.lengthMm}
                        min={10}
                        max={600}
                        step={1}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { lengthMm: v })}
                      />
                    ) : (
                      <NumField
                        label="Fb objetivo"
                        value={selectedComp.targetFbHz}
                        min={15}
                        max={160}
                        step={0.5}
                        unit="Hz"
                        onChange={(v) => updateComponent(selectedComp.id, { targetFbHz: v })}
                      />
                    )}

                    <div className="text-[10px] font-mono-num text-ink-muted">
                      k actual ={' '}
                      {(selectedComp.endCorrection === 'custom'
                        ? selectedComp.customK
                        : END_CORRECTION_K[selectedComp.endCorrection]
                      ).toFixed(3)}
                      {analysis.primaryPort?.id === selectedComp.id &&
                        analysis.reflex?.fbHz != null && (
                          <> · Fb actual = {analysis.reflex.fbHz.toFixed(1)} Hz</>
                        )}
                    </div>

                    {analysis.primaryPort?.id !== selectedComp.id ? (
                      <div className="rounded-[5px] border border-line bg-subtle/60 p-2 text-[11px] text-ink-muted leading-snug">
                        V1 simula acústicamente solo el primer puerto (principal). Este puerto secundario sí se contabiliza en volumen, colisiones y planos.
                      </div>
                    ) : (
                      selectedComp.solverMode === 'fb-to-length' && (
                        <>
                          <NumField
                            label="Longitud física aplicada (actual)"
                            value={selectedComp.lengthMm}
                            min={10}
                            max={600}
                            step={1}
                            unit="mm"
                            onChange={(v) => updateComponent(selectedComp.id, { lengthMm: v })}
                          />
                          {analysis.portSolver && (
                            <div
                              className={`rounded-[5px] border p-2 text-[11px] space-y-1.5 ${
                                analysis.portSolver.status === 'ok'
                                  ? 'bg-[#EEF6F2] border-ok/30 text-ok'
                                  : 'bg-[#FFF4EE] border-alert/30 text-alert'
                              }`}
                            >
                              <div className="text-[10px] font-semibold uppercase tracking-wide">
                                Propuesta de sintonía (no aplicada)
                              </div>
                              <p className="leading-snug">{analysis.portSolver.reason}</p>
                              <p className="text-[10px] leading-snug text-ink-muted">
                                La caja, el 3D, las colisiones y los planos siguen usando{' '}
                                <span className="font-mono-num">
                                  L = {selectedComp.lengthMm.toFixed(1)} mm
                                </span>{' '}
                                hasta aplicar la propuesta.
                              </p>
                              {analysis.portSolver.multipleSolutions && (
                                <p className="text-[10px] leading-snug text-[#7A520B] bg-[#FFF9ED] border border-warn/30 rounded px-1.5 py-1">
                                  Existen múltiples longitudes posibles para esta Fb; se propone la más corta válida.
                                </p>
                              )}
                              {analysis.portSolver.status === 'ok' &&
                                analysis.portSolver.solvedLengthMm !== null && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      applySolvedPortLength(
                                        selectedComp.id,
                                        analysis.portSolver!.solvedLengthMm!
                                      )
                                    }
                                    className="w-full py-1 px-2 rounded-[4px] bg-ok text-panel text-[11px] font-medium hover:bg-ok/90 cursor-pointer transition-colors"
                                  >
                                    Aplicar longitud calculada (
                                    {analysis.portSolver.solvedLengthMm.toFixed(1)} mm)
                                  </button>
                                )}
                            </div>
                          )}
                        </>
                      )
                    )}
                  </>
                )}

                {/* BRACE */}
                {selectedComp.kind === 'brace' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 bg-subtle p-0.5 rounded-[5px] border border-line">
                      <button
                        type="button"
                        onClick={() =>
                          updateComponent(selectedComp.id, { orientation: 'horizontal' })
                        }
                        className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer ${
                          selectedComp.orientation === 'horizontal'
                            ? 'bg-panel text-accent shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        Horizontal
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateComponent(selectedComp.id, { orientation: 'vertical' })
                        }
                        className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer ${
                          selectedComp.orientation === 'vertical'
                            ? 'bg-panel text-accent shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        Vertical
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <NumField
                        label="Offset"
                        value={selectedComp.offsetMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { offsetMm: v })}
                      />
                      <NumField
                        label="Espesor"
                        value={selectedComp.thicknessMm}
                        min={6}
                        max={40}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { thicknessMm: v })}
                      />
                      <NumField
                        label="Marco"
                        value={selectedComp.rimWidthMm}
                        min={10}
                        max={80}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { rimWidthMm: v })}
                      />
                    </div>
                  </>
                )}

                {/* DSP BOARD */}
                {selectedComp.kind === 'dspBoard' && (
                  <>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-ink-muted">Cara de montaje</span>
                      <select
                        value={selectedComp.face}
                        onChange={(e) =>
                          updateComponent(selectedComp.id, {
                            face: e.target.value as CabinetFace,
                          })
                        }
                        className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                      >
                        {(Object.keys(FACE_LABELS) as CabinetFace[]).map((f) => (
                          <option key={f} value={f}>
                            {FACE_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <NumField
                        label="Pos. U"
                        value={selectedComp.uMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { uMm: v })}
                      />
                      <NumField
                        label="Pos. V"
                        value={selectedComp.vMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { vMm: v })}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <NumField
                        label="Ancho"
                        value={selectedComp.widthMm}
                        min={20}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { widthMm: v })}
                      />
                      <NumField
                        label="Alto"
                        value={selectedComp.heightMm}
                        min={20}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { heightMm: v })}
                      />
                      <NumField
                        label="Prof."
                        value={selectedComp.depthMm}
                        min={4}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { depthMm: v })}
                      />
                    </div>
                  </>
                )}

                {/* TERMINAL */}
                {selectedComp.kind === 'terminal' && (
                  <>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-ink-muted">Cara de montaje</span>
                      <select
                        value={selectedComp.face}
                        onChange={(e) =>
                          updateComponent(selectedComp.id, {
                            face: e.target.value as CabinetFace,
                          })
                        }
                        className="text-xs bg-panel border border-line rounded-[4px] px-2 py-1 text-ink cursor-pointer"
                      >
                        {(Object.keys(FACE_LABELS) as CabinetFace[]).map((f) => (
                          <option key={f} value={f}>
                            {FACE_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <NumField
                        label="Pos. horiz. U"
                        value={selectedComp.uMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { uMm: v })}
                      />
                      <NumField
                        label="Pos. vert. V"
                        value={selectedComp.vMm}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { vMm: v })}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <NumField
                        label="Ø ext."
                        value={selectedComp.outerDiaMm}
                        min={20}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { outerDiaMm: v })}
                      />
                      <NumField
                        label="Ø corte"
                        value={selectedComp.cutoutDiaMm}
                        min={15}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { cutoutDiaMm: v })}
                      />
                      <NumField
                        label="Prof."
                        value={selectedComp.depthMm}
                        min={5}
                        unit="mm"
                        onChange={(v) => updateComponent(selectedComp.id, { depthMm: v })}
                      />
                    </div>
                  </>
                )}
              </section>
            ) : (
              <p className="text-xs text-ink-muted italic pt-2">
                Selecciona una pieza de la lista o haz clic en el modelo 3D para editarla.
              </p>
            )}
          </>
        )}

        {/* === TAB: DRIVERS === */}
        {sidebarTab === 'drivers' && activeDriver && (
          <div data-tour="tour-drivers-tab" className="space-y-4">
            <section>
              <SectionTitle>
                <Disc className="w-3 h-3" /> Driver editable
              </SectionTitle>
              <select
                value={activeDriver.id}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="w-full text-xs bg-panel border border-line rounded-[4px] px-2 py-1.5 text-ink cursor-pointer"
              >
                {project.drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.role === 'woofer' ? 'WF' : 'TW'}] {d.manufacturer} — {d.name}
                  </option>
                ))}
              </select>
              <div className="mt-1.5 text-[10px] text-ink-muted font-mono-num">
                {activeDriver.manufacturer} · {activeDriver.nominalSizeIn}" · {activeDriver.role}
              </div>
            </section>

            <section className="pt-3 border-t border-line">
              <SectionTitle>
                Parámetros Thiele / Small
                <GlossaryHint termId="fs" onOpen={openGlossary} />
              </SectionTitle>
              <div className="grid grid-cols-2 gap-2">
                <NumField
                  label="Fs"
                  value={activeDriver.fsHz}
                  min={10}
                  step={0.5}
                  unit="Hz"
                  onChange={(v) => updateDriver(activeDriver.id, { fsHz: v })}
                />
                <NumField
                  label="Vas"
                  value={activeDriver.vasL}
                  min={0.01}
                  step={0.1}
                  unit="L"
                  onChange={(v) => updateDriver(activeDriver.id, { vasL: v })}
                />
                <NumField
                  label="Qts"
                  value={activeDriver.qts}
                  min={0.05}
                  step={0.01}
                  onChange={(v) => updateDriver(activeDriver.id, { qts: v })}
                />
                <NumField
                  label="Sensibilidad"
                  value={activeDriver.sensitivityDb}
                  min={60}
                  max={115}
                  step={0.1}
                  unit="dB"
                  onChange={(v) => updateDriver(activeDriver.id, { sensitivityDb: v })}
                />
              </div>

              {isBeginner ? (
                <details className="mt-2.5 rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                  <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                    Ajustes técnicos avanzados (modo experto)
                  </summary>
                  <div className="grid grid-cols-2 gap-2 mt-2 pb-1">
                    <NumField
                      label="Qes"
                      value={activeDriver.qes}
                      min={0.05}
                      step={0.01}
                      onChange={(v) => updateDriver(activeDriver.id, { qes: v })}
                    />
                    <NumField
                      label="Qms"
                      value={activeDriver.qms}
                      min={0.1}
                      step={0.1}
                      onChange={(v) => updateDriver(activeDriver.id, { qms: v })}
                    />
                    <NullableNumField
                      label="Sd"
                      value={activeDriver.sdCm2}
                      unit="cm²"
                      step={0.5}
                      onChange={(v) => updateDriver(activeDriver.id, { sdCm2: v })}
                    />
                    <NullableNumField
                      label="Xmax (pico)"
                      value={activeDriver.xmaxMm}
                      unit="mm"
                      step={0.1}
                      onChange={(v) => updateDriver(activeDriver.id, { xmaxMm: v })}
                    />
                    <NullableNumField
                      label="Re (DC)"
                      value={activeDriver.reOhm}
                      unit="Ω"
                      step={0.1}
                      onChange={(v) => updateDriver(activeDriver.id, { reOhm: v })}
                    />
                    <NumField
                      label="Imped. nom."
                      value={activeDriver.rNomOhm}
                      min={1}
                      step={0.5}
                      unit="Ω"
                      onChange={(v) => updateDriver(activeDriver.id, { rNomOhm: v })}
                    />
                  </div>
                </details>
              ) : (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <NumField
                    label="Qes"
                    value={activeDriver.qes}
                    min={0.05}
                    step={0.01}
                    onChange={(v) => updateDriver(activeDriver.id, { qes: v })}
                  />
                  <NumField
                    label="Qms"
                    value={activeDriver.qms}
                    min={0.1}
                    step={0.1}
                    onChange={(v) => updateDriver(activeDriver.id, { qms: v })}
                  />
                  <NullableNumField
                    label="Sd"
                    value={activeDriver.sdCm2}
                    unit="cm²"
                    step={0.5}
                    onChange={(v) => updateDriver(activeDriver.id, { sdCm2: v })}
                  />
                  <NullableNumField
                    label="Xmax (pico)"
                    value={activeDriver.xmaxMm}
                    unit="mm"
                    step={0.1}
                    onChange={(v) => updateDriver(activeDriver.id, { xmaxMm: v })}
                  />
                  <NullableNumField
                    label="Re (DC)"
                    value={activeDriver.reOhm}
                    unit="Ω"
                    step={0.1}
                    onChange={(v) => updateDriver(activeDriver.id, { reOhm: v })}
                  />
                  <NumField
                    label="Imped. nom."
                    value={activeDriver.rNomOhm}
                    min={1}
                    step={0.5}
                    unit="Ω"
                    onChange={(v) => updateDriver(activeDriver.id, { rNomOhm: v })}
                  />
                </div>
              )}
            </section>

            <section className="pt-3 border-t border-line">
              <SectionTitle>Cotas mecánicas y desplazamiento</SectionTitle>
              <div className="grid grid-cols-2 gap-2">
                <NumField
                  label="Ø exterior"
                  value={activeDriver.outerDiaMm}
                  min={10}
                  step={0.5}
                  unit="mm"
                  onChange={(v) => updateDriver(activeDriver.id, { outerDiaMm: v })}
                />
                <NumField
                  label="Ø calado"
                  value={activeDriver.cutoutDiaMm}
                  min={5}
                  step={0.5}
                  unit="mm"
                  onChange={(v) => updateDriver(activeDriver.id, { cutoutDiaMm: v })}
                />
                <NumField
                  label="Prof. montaje"
                  value={activeDriver.mountingDepthMm}
                  min={5}
                  step={0.5}
                  unit="mm"
                  onChange={(v) => updateDriver(activeDriver.id, { mountingDepthMm: v })}
                />
                <NumField
                  label="Desplazamiento"
                  value={activeDriver.displacementL}
                  min={0}
                  step={0.01}
                  unit="L"
                  onChange={(v) => updateDriver(activeDriver.id, { displacementL: v })}
                />
              </div>

              {isBeginner ? (
                <details className="mt-2.5 rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                  <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                    Rebaje fresado e imán (modo experto)
                  </summary>
                  <div className="grid grid-cols-2 gap-2 mt-2 pb-1">
                    <NumField
                      label="Ø rebaje"
                      value={activeDriver.recessDiaMm}
                      min={10}
                      step={0.5}
                      unit="mm"
                      onChange={(v) => updateDriver(activeDriver.id, { recessDiaMm: v })}
                    />
                    <NumField
                      label="Prof. rebaje"
                      value={activeDriver.recessDepthMm}
                      min={0}
                      step={0.1}
                      unit="mm"
                      onChange={(v) => updateDriver(activeDriver.id, { recessDepthMm: v })}
                    />
                    <div className="col-span-2">
                      <NumField
                        label="Ø imán"
                        value={activeDriver.magnetDiaMm}
                        min={5}
                        step={0.5}
                        unit="mm"
                        onChange={(v) => updateDriver(activeDriver.id, { magnetDiaMm: v })}
                      />
                    </div>
                  </div>
                </details>
              ) : (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <NumField
                    label="Ø rebaje"
                    value={activeDriver.recessDiaMm}
                    min={10}
                    step={0.5}
                    unit="mm"
                    onChange={(v) => updateDriver(activeDriver.id, { recessDiaMm: v })}
                  />
                  <NumField
                    label="Prof. rebaje"
                    value={activeDriver.recessDepthMm}
                    min={0}
                    step={0.1}
                    unit="mm"
                    onChange={(v) => updateDriver(activeDriver.id, { recessDepthMm: v })}
                  />
                  <div className="col-span-2">
                    <NumField
                      label="Ø imán"
                      value={activeDriver.magnetDiaMm}
                      min={5}
                      step={0.5}
                      unit="mm"
                      onChange={(v) => updateDriver(activeDriver.id, { magnetDiaMm: v })}
                    />
                  </div>
                </div>
              )}
              <p className="mt-2 text-[10px] leading-snug text-ink-muted bg-subtle/60 border border-line/70 rounded px-2 py-1">
                Verifica los parámetros reales con hoja de datos o medición antes de fresar rebajes.
              </p>
            </section>
          </div>
        )}

        {/* === TAB: ACÚSTICA === */}
        {sidebarTab === 'acoustics' && (
          <div data-tour="tour-acoustics-tab" className="space-y-4">
            <section>
              <SectionTitle>
                <Activity className="w-3 h-3" /> Excitación y caja
              </SectionTitle>
              <div className="grid grid-cols-2 gap-1 bg-subtle p-0.5 rounded-[5px] border border-line mb-2.5">
                <button
                  type="button"
                  onClick={() => updateAcoustics({ driveMode: 'power' })}
                  className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer ${
                    project.acoustics.driveMode === 'power'
                      ? 'bg-panel text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Potencia (W)
                </button>
                <button
                  type="button"
                  onClick={() => updateAcoustics({ driveMode: 'vrms' })}
                  className={`py-1 rounded-[4px] text-[11px] font-medium cursor-pointer ${
                    project.acoustics.driveMode === 'vrms'
                      ? 'bg-panel text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Tensión (Vrms)
                </button>
              </div>

              {project.acoustics.driveMode === 'power' ? (
                <NumField
                  label="Potencia de referencia"
                  value={project.acoustics.referencePowerW}
                  min={0.1}
                  max={1000}
                  step={1}
                  unit="W"
                  onChange={(v) => updateAcoustics({ referencePowerW: v })}
                />
              ) : (
                <NumField
                  label="Tensión de excitación"
                  value={project.acoustics.driveVrms}
                  min={0.1}
                  max={120}
                  step={0.1}
                  unit="Vrms"
                  onChange={(v) => updateAcoustics({ driveVrms: v })}
                />
              )}

              <div className="mt-1.5 text-[11px] font-mono-num text-ink-muted flex justify-between bg-paper border border-line/70 rounded px-2 py-1">
                <span>Vrms efectivo:</span>
                <span className="text-ink font-medium">
                  {analysis.effectiveDriveVrms.toFixed(2)} Vrms (Rnom{' '}
                  {analysis.woofer?.rNomOhm ?? 8} Ω)
                </span>
              </div>

              {isBeginner ? (
                <details className="mt-2.5 rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                  <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                    Ajustes técnicos avanzados (modo experto)
                  </summary>
                  <div className="grid grid-cols-2 gap-2 mt-2 pb-1">
                    <NumField
                      label="Pérdidas QL"
                      value={project.acoustics.boxLossQL}
                      min={2}
                      max={50}
                      step={0.5}
                      onChange={(v) => updateAcoustics({ boxLossQL: v })}
                    />
                    <NumField
                      label="Vel. sonido (c)"
                      value={project.acoustics.speedOfSoundMs}
                      min={320}
                      max={360}
                      step={0.5}
                      unit="m/s"
                      onChange={(v) => updateAcoustics({ speedOfSoundMs: v })}
                    />
                    <p className="col-span-2 text-[10px] leading-snug text-ink-muted">
                      QL es un parámetro agregado editable (no una propiedad medida del material).
                    </p>
                  </div>
                </details>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 mt-2.5">
                    <NumField
                      label="Pérdidas QL"
                      value={project.acoustics.boxLossQL}
                      min={2}
                      max={50}
                      step={0.5}
                      onChange={(v) => updateAcoustics({ boxLossQL: v })}
                    />
                    <NumField
                      label="Vel. sonido (c)"
                      value={project.acoustics.speedOfSoundMs}
                      min={320}
                      max={360}
                      step={0.5}
                      unit="m/s"
                      onChange={(v) => updateAcoustics({ speedOfSoundMs: v })}
                    />
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-ink-muted">
                    QL es un parámetro agregado editable (no una propiedad medida del material).
                  </p>
                </>
              )}
            </section>

            <section className="pt-3 border-t border-line space-y-2.5">
              <SectionTitle>
                <Waves className="w-3 h-3" /> Crossover DSP (Teórico)
                <GlossaryHint termId="crossover-topology" onOpen={openGlossary} />
              </SectionTitle>

              <div className="grid grid-cols-3 gap-1 bg-subtle p-0.5 rounded-[5px] border border-line">
                {(['LR2', 'LR4', 'BW2'] as CrossoverTopology[]).map((topo) => (
                  <button
                    key={topo}
                    type="button"
                    onClick={() => updateCrossover({ topology: topo })}
                    className={`py-1 rounded-[4px] text-[11px] font-mono-num font-medium cursor-pointer ${
                      cross.topology === topo
                        ? 'bg-panel text-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {topo}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <NumField
                  label="Frecuencia Fc"
                  value={cross.fcHz}
                  min={200}
                  max={10000}
                  step={50}
                  unit="Hz"
                  onChange={(v) => updateCrossover({ fcHz: v })}
                />
                <NumField
                  label="Nivel tweeter"
                  value={cross.tweeterTrimDb}
                  min={-24}
                  max={12}
                  step={0.1}
                  unit="dB"
                  onChange={(v) => updateCrossover({ tweeterTrimDb: v })}
                />
              </div>

              <div className="flex items-center justify-between bg-paper border border-line rounded-[4px] px-2 py-1.5">
                <span className="text-[11px] text-ink-muted">Polaridad tweeter</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateCrossover({ tweeterPolarity: 1 })}
                    className={`w-7 py-0.5 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                      cross.tweeterPolarity === 1
                        ? 'bg-accent text-panel border-accent'
                        : 'bg-panel text-ink-muted border-line hover:text-ink'
                    }`}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCrossover({ tweeterPolarity: -1 })}
                    className={`w-7 py-0.5 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                      cross.tweeterPolarity === -1
                        ? 'bg-alert text-panel border-alert'
                        : 'bg-panel text-ink-muted border-line hover:text-ink'
                    }`}
                  >
                    −
                  </button>
                </div>
              </div>

              {isBeginner ? (
                <details className="rounded-[5px] border border-line bg-paper/70 px-2.5 py-1.5">
                  <summary className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
                    BSC, fase y retardo DSP (modo experto)
                  </summary>
                  <div className="space-y-2 mt-2 pb-1">
                    <div className="grid grid-cols-2 gap-2">
                      <NumField
                        label="BSC ganancia"
                        value={cross.bscGainDb}
                        min={-10}
                        max={3}
                        step={0.1}
                        unit="dB"
                        onChange={(v) => updateCrossover({ bscGainDb: v })}
                      />
                      <NumField
                        label="BSC frecuencia"
                        value={cross.bscFreqHz}
                        min={100}
                        max={2500}
                        step={10}
                        unit="Hz"
                        onChange={(v) => updateCrossover({ bscFreqHz: v })}
                      />
                      <NumField
                        label="Offset acústico Z"
                        value={cross.zOffsetMm}
                        min={-80}
                        max={80}
                        step={1}
                        unit="mm"
                        onChange={(v) => updateCrossover({ zOffsetMm: v })}
                      />
                      <NumField
                        label="Retardo DSP TW"
                        value={cross.dspDelayMs}
                        min={0}
                        max={5}
                        step={0.01}
                        unit="ms"
                        onChange={(v) => updateCrossover({ dspDelayMs: v })}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-ink cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={cross.hybridWithBoxBass}
                        onChange={(e) => updateCrossover({ hybridWithBoxBass: e.target.checked })}
                        className="accent-accent rounded cursor-pointer"
                      />
                      Combinar con respuesta de graves de la caja
                    </label>
                  </div>
                </details>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <NumField
                      label="BSC ganancia"
                      value={cross.bscGainDb}
                      min={-10}
                      max={3}
                      step={0.1}
                      unit="dB"
                      onChange={(v) => updateCrossover({ bscGainDb: v })}
                    />
                    <NumField
                      label="BSC frecuencia"
                      value={cross.bscFreqHz}
                      min={100}
                      max={2500}
                      step={10}
                      unit="Hz"
                      onChange={(v) => updateCrossover({ bscFreqHz: v })}
                    />
                    <NumField
                      label="Offset acústico Z"
                      value={cross.zOffsetMm}
                      min={-80}
                      max={80}
                      step={1}
                      unit="mm"
                      onChange={(v) => updateCrossover({ zOffsetMm: v })}
                    />
                    <NumField
                      label="Retardo DSP TW"
                      value={cross.dspDelayMs}
                      min={0}
                      max={5}
                      step={0.01}
                      unit="ms"
                      onChange={(v) => updateCrossover({ dspDelayMs: v })}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-ink cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={cross.hybridWithBoxBass}
                      onChange={(e) => updateCrossover({ hybridWithBoxBass: e.target.checked })}
                      className="accent-accent rounded cursor-pointer"
                    />
                    Combinar con respuesta de graves de la caja
                  </label>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </aside>
    </>
  );
};
