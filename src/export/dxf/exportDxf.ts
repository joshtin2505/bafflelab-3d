import { BraceComponent, SpeakerProject } from '../../domain/project/types.ts';
import { buildBraceGeometries, buildPanels } from '../../domain/geometry/panels.ts';

function dxfLine(x1: number, y1: number, x2: number, y2: number, layer: string): string {
  return [
    '0',
    'LINE',
    '8',
    layer,
    '10',
    x1.toFixed(3),
    '20',
    y1.toFixed(3),
    '30',
    '0.0',
    '11',
    x2.toFixed(3),
    '21',
    y2.toFixed(3),
    '31',
    '0.0',
  ].join('\n');
}

function dxfRect(x: number, y: number, w: number, h: number, layer: string): string {
  return [
    dxfLine(x, y, x + w, y, layer),
    dxfLine(x + w, y, x + w, y + h, layer),
    dxfLine(x + w, y + h, x, y + h, layer),
    dxfLine(x, y + h, x, y, layer),
  ].join('\n');
}

function dxfCircle(cx: number, cy: number, r: number, layer: string): string {
  return [
    '0',
    'CIRCLE',
    '8',
    layer,
    '10',
    cx.toFixed(3),
    '20',
    cy.toFixed(3),
    '30',
    '0.0',
    '40',
    r.toFixed(3),
  ].join('\n');
}

function dxfText(x: number, y: number, height: number, text: string, layer: string): string {
  // Keep ASCII-safe text for maximum R12 CAD compatibility
  const clean = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '');
  return [
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    x.toFixed(3),
    '20',
    y.toFixed(3),
    '30',
    '0.0',
    '40',
    height.toFixed(2),
    '1',
    clean,
  ].join('\n');
}

/**
 * Exports a clean R12-compatible ASCII DXF in millimeters ($INSUNITS = 4).
 * Layers:
 * - OUTLINE: outer panel perimeter (closed LINE rectangle)
 * - CUTOUT: through-holes and brace window openings
 * - RECESS: flush-mount rabbet circles (depth annotated in TEXT layer)
 * - TEXT: labels, panel sizes, recess depth notes
 */
export function generateDxf(project: SpeakerProject): string {
  const panels = buildPanels(project);
  const braces = project.components.filter((c): c is BraceComponent => c.kind === 'brace');
  const braceGeos = buildBraceGeometries(project.cabinet, braces);

  const entities: string[] = [];
  const gapX = 40;
  const rowGap = 60;

  const row1Faces = new Set(['front', 'back', 'top']);
  const row1 = panels.filter((p) => row1Faces.has(p.face));
  const row2 = panels.filter((p) => !row1Faces.has(p.face));
  const row2MaxH = row2.reduce((m, p) => Math.max(m, p.heightMm), 0);

  const emitPanel = (p: (typeof panels)[number], x: number, y: number) => {
    entities.push(dxfRect(x, y, p.widthMm, p.heightMm, 'OUTLINE'));
    entities.push(
      dxfText(
        x,
        y + p.heightMm + 8,
        10,
        `${p.name} ${p.widthMm.toFixed(1)}x${p.heightMm.toFixed(1)}mm t=${p.thicknessMm}mm`,
        'TEXT'
      )
    );

    for (const c of p.cutouts) {
      const cx = x + p.widthMm / 2 + c.uMm;
      const cy = y + p.heightMm / 2 + c.vMm;
      entities.push(dxfCircle(cx, cy, c.throughRadiusMm, 'CUTOUT'));
      if (c.recessRadiusMm !== null) {
        entities.push(dxfCircle(cx, cy, c.recessRadiusMm, 'RECESS'));
        entities.push(
          dxfText(
            cx - c.recessRadiusMm * 0.4,
            cy - c.recessRadiusMm - 9,
            6,
            `REBAJE D=${(c.recessRadiusMm * 2).toFixed(1)} PROF=${c.recessDepthMm.toFixed(1)}mm`,
            'TEXT'
          )
        );
      }
      entities.push(
        dxfText(cx - 10, cy + 2, 6, `${c.label} D=${(c.throughRadiusMm * 2).toFixed(1)}`, 'TEXT')
      );
    }
  };

  let cursorX = 0;
  let maxRowWidth = 0;
  for (const p of row1) {
    emitPanel(p, cursorX, 0);
    cursorX += p.widthMm + gapX;
  }
  maxRowWidth = Math.max(maxRowWidth, cursorX);

  const row2Y = -(rowGap + row2MaxH);
  cursorX = 0;
  for (const p of row2) {
    emitPanel(p, cursorX, row2Y);
    cursorX += p.widthMm + gapX;
  }
  maxRowWidth = Math.max(maxRowWidth, cursorX, 1);

  let braceX = 0;
  let braceRowMaxH = 0;
  let braceTopY = row2Y - rowGap;
  for (const b of braceGeos) {
    if (braceX > 0 && braceX + b.widthMm > maxRowWidth) {
      braceTopY -= braceRowMaxH + rowGap;
      braceX = 0;
      braceRowMaxH = 0;
    }
    const braceY = braceTopY - b.heightMm;
    braceRowMaxH = Math.max(braceRowMaxH, b.heightMm);
    entities.push(dxfRect(braceX, braceY, b.widthMm, b.heightMm, 'OUTLINE'));
    if (b.hasValidWindow) {
      entities.push(
        dxfRect(
          braceX + b.rimWidthMm,
          braceY + b.rimWidthMm,
          b.windowWidthMm,
          b.windowHeightMm,
          'CUTOUT'
        )
      );
    }
    entities.push(
      dxfText(
        braceX,
        braceY + b.heightMm + 8,
        9,
        `${b.label} ${b.widthMm.toFixed(1)}x${b.heightMm.toFixed(1)}mm t=${b.thicknessMm}mm`,
        'TEXT'
      )
    );
    braceX += b.widthMm + gapX;
  }

  const header = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$INSUNITS',
    '70',
    '4',
    '0',
    'ENDSEC',
  ].join('\n');

  const tables = [
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LTYPE',
    '70',
    '2',
    '0',
    'LTYPE',
    '2',
    'CONTINUOUS',
    '70',
    '0',
    '3',
    'Solid line',
    '72',
    '65',
    '73',
    '0',
    '40',
    '0.0',
    '0',
    'LTYPE',
    '2',
    'DASHED',
    '70',
    '0',
    '3',
    'Dashed __ __ __',
    '72',
    '65',
    '73',
    '2',
    '40',
    '6.0',
    '49',
    '4.0',
    '49',
    '-2.0',
    '0',
    'ENDTAB',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    '4',
    '0',
    'LAYER',
    '2',
    'OUTLINE',
    '70',
    '0',
    '62',
    '7',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'CUTOUT',
    '70',
    '0',
    '62',
    '5',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'RECESS',
    '70',
    '0',
    '62',
    '1',
    '6',
    'DASHED',
    '0',
    'LAYER',
    '2',
    'TEXT',
    '70',
    '0',
    '62',
    '3',
    '6',
    'CONTINUOUS',
    '0',
    'ENDTAB',
    '0',
    'ENDSEC',
  ].join('\n');

  const entitiesSection = ['0', 'SECTION', '2', 'ENTITIES', ...entities, '0', 'ENDSEC'].join('\n');

  return [header, tables, entitiesSection, '0', 'EOF'].join('\n') + '\n';
}
