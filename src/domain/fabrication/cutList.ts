import { BraceComponent, SpeakerProject } from '../project/types.ts';
import { buildBraceGeometries, buildPanels } from '../geometry/panels.ts';

export interface CutListItem {
  id: string;
  piece: string;
  quantity: number;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  areaM2: number;
  machiningNotes: string;
}

export interface CutListSummary {
  convention: string;
  items: CutListItem[];
  totalAreaM2: number;
  recommendedSheetNote: string;
  verificationNotice: string;
}

export function generateCutList(project: SpeakerProject): CutListSummary {
  const panels = buildPanels(project);
  const braces = project.components.filter((c): c is BraceComponent => c.kind === 'brace');
  const braceGeos = buildBraceGeometries(project.cabinet, braces);

  const byKey = new Map<string, CutListItem>();
  const items: CutListItem[] = [];

  for (const p of panels) {
    const cutoutsText =
      p.cutouts.length === 0
        ? 'Sin recortes'
        : p.cutouts
            .map((c) => {
              const through = `Ø${(c.throughRadiusMm * 2).toFixed(1)}`;
              const rec =
                c.recessRadiusMm !== null
                  ? ` + rebaje Ø${(c.recessRadiusMm * 2).toFixed(1)}×${c.recessDepthMm.toFixed(1)}mm`
                  : '';
              return `${c.label}: ${through}${rec}`;
            })
            .join('; ');

    const id = p.id;
    items.push({
      id,
      piece: p.name,
      quantity: 1,
      widthMm: p.widthMm,
      heightMm: p.heightMm,
      thicknessMm: p.thicknessMm,
      areaM2: (p.widthMm * p.heightMm) / 1_000_000,
      machiningNotes: cutoutsText,
    });
    void byKey;
  }

  for (const b of braceGeos) {
    items.push({
      id: b.componentId,
      piece: `${b.label} (${b.orientation === 'horizontal' ? 'horiz.' : 'vert.'})`,
      quantity: 1,
      widthMm: b.widthMm,
      heightMm: b.heightMm,
      thicknessMm: b.thicknessMm,
      areaM2: (b.widthMm * b.heightMm) / 1_000_000,
      machiningNotes: b.hasValidWindow
        ? `Ventana interior ${b.windowWidthMm.toFixed(0)} × ${b.windowHeightMm.toFixed(0)} mm (marco ${b.rimWidthMm} mm)`
        : 'Marco sólido (ventana no válida)',
    });
  }

  const totalAreaM2 = items.reduce((sum, item) => sum + item.areaM2 * item.quantity, 0);

  return {
    convention:
      'Junta a tope (butt-front-back-cap): Frente y Trasera cubren todos los cantos (W×H); Tapa y Base cubren cantos de laterales (W×(D−2t)); Laterales embutidos ((H−2t)×(D−2t)).',
    items,
    totalAreaM2,
    recommendedSheetNote: `Superficie neta total: ${totalAreaM2.toFixed(2)} m² (añade ~20–30% extra para desperdicio y grosor de hoja de sierra). Esta suma orienta la compra; no sustituye un plano de corte verificable.`,
    verificationNotice:
      'Verifica físicamente el espesor real del tablero MDF/abedul (puede ser 17.5–18.4 mm) y las medidas reales de drivers, bornera y tubo antes de cortar.',
  };
}
