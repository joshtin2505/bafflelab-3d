import {
  BraceComponent,
  DriverSpec,
  PortComponent,
  SpeakerProject,
} from '../../domain/project/types.ts';
import {
  BraceGeometry,
  buildBraceGeometries,
  buildPanels,
  PanelSpec,
} from '../../domain/geometry/panels.ts';

export const SVG_SHEET_WIDTH_MM = 400;
export const SVG_SHEET_HEIGHT_MM = 277;

function esc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function drawPanel(
  panel: PanelSpec,
  x: number,
  y: number,
  scale: number,
  title: string
): string {
  const w = panel.widthMm * scale;
  const h = panel.heightMm * scale;
  const parts: string[] = [];

  parts.push(`<g data-view="${esc(panel.face)}" transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})">`);
  parts.push(
    `<text x="0" y="-3.5" font-family="Space Grotesk, sans-serif" font-size="3.0" font-weight="600" fill="#181A1B">${esc(title)}</text>`
  );
  // Outer rectangle
  parts.push(
    `<rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="#FFFFFF" stroke="#181A1B" stroke-width="0.55" />`
  );

  // Dimension line bottom (width)
  parts.push(
    `<line x1="0" y1="${(h + 4.5).toFixed(2)}" x2="${w.toFixed(2)}" y2="${(h + 4.5).toFixed(2)}" stroke="#1D5B9B" stroke-width="0.32" marker-start="url(#arrow)" marker-end="url(#arrow)" />`
  );
  parts.push(
    `<text x="${(w / 2).toFixed(2)}" y="${(h + 7.6).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.5" fill="#1D5B9B">${panel.widthMm.toFixed(1)} mm</text>`
  );

  // Dimension line left (height)
  parts.push(
    `<line x1="-4.5" y1="0" x2="-4.5" y2="${h.toFixed(2)}" stroke="#1D5B9B" stroke-width="0.32" marker-start="url(#arrow)" marker-end="url(#arrow)" />`
  );
  parts.push(
    `<text x="-6.4" y="${(h / 2).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.5" fill="#1D5B9B" transform="rotate(-90 -6.4 ${(h / 2).toFixed(2)})">${panel.heightMm.toFixed(1)} mm</text>`
  );

  // Center vertical dashed axis
  parts.push(
    `<line x1="${(w / 2).toFixed(2)}" y1="0" x2="${(w / 2).toFixed(2)}" y2="${h.toFixed(2)}" stroke="#B0AEA6" stroke-width="0.25" stroke-dasharray="2.5,1.8" />`
  );

  // Cutouts (SVG y goes down, panel v goes up)
  for (const c of panel.cutouts) {
    const cx = (panel.widthMm / 2 + c.uMm) * scale;
    const cy = (panel.heightMm / 2 - c.vMm) * scale;
    const rThrough = c.throughRadiusMm * scale;
    const rOuter = c.recessRadiusMm !== null ? c.recessRadiusMm * scale : rThrough;
    const fromBottomMm = panel.heightMm / 2 + c.vMm;
    const fromLeftMm = panel.widthMm / 2 + c.uMm;

    if (c.recessRadiusMm !== null) {
      const rRec = c.recessRadiusMm * scale;
      parts.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${rRec.toFixed(2)}" fill="none" stroke="#C4511F" stroke-width="0.4" stroke-dasharray="1.8,1.2" />`
      );
    }
    parts.push(
      `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${rThrough.toFixed(2)}" fill="#F3F2EE" stroke="#181A1B" stroke-width="0.45" />`
    );
    // Crosshair
    parts.push(
      `<line x1="${(cx - 1.8).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + 1.8).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#1D5B9B" stroke-width="0.28" />`
    );
    parts.push(
      `<line x1="${cx.toFixed(2)}" y1="${(cy - 1.8).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + 1.8).toFixed(2)}" stroke="#1D5B9B" stroke-width="0.28" />`
    );

    const lines: { text: string; color: string }[] = [
      { text: `Ø${(c.throughRadiusMm * 2).toFixed(1)}`, color: '#181A1B' },
    ];
    if (c.recessRadiusMm !== null) {
      lines.push({
        text: `Reb. Ø${(c.recessRadiusMm * 2).toFixed(0)}×${c.recessDepthMm.toFixed(1)}`,
        color: '#C4511F',
      });
    }
    lines.push({
      text: `X=${fromLeftMm.toFixed(1)} Y=${fromBottomMm.toFixed(1)}`,
      color: '#5C6166',
    });

    const lineStep = 2.6;
    const isSmall = rThrough * 2 < 28;
    if (isSmall) {
      // Leader tick outside circle so text never overwrites small cutouts
      const placeLeft = cx > w * 0.58;
      const dir = placeLeft ? -1 : 1;
      const lx0 = cx + dir * rOuter;
      const lx1 = cx + dir * (rOuter + 2.2);
      const tx = cx + dir * (rOuter + 2.9);
      const anchor = placeLeft ? 'end' : 'start';
      const startY = cy - ((lines.length - 1) * lineStep) / 2 + 0.7;
      parts.push(
        `<line x1="${lx0.toFixed(2)}" y1="${cy.toFixed(2)}" x2="${lx1.toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#5C6166" stroke-width="0.25" />`
      );
      lines.forEach((ln, idx) => {
        parts.push(
          `<text x="${tx.toFixed(2)}" y="${(startY + idx * lineStep).toFixed(2)}" text-anchor="${anchor}" font-family="IBM Plex Mono, monospace" font-size="2.0" fill="${ln.color}">${ln.text}</text>`
        );
      });
    } else {
      // Large cutout: stack cleanly inside circle, clear of crosshair
      parts.push(
        `<text x="${cx.toFixed(2)}" y="${(cy - 3.6).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.0" fill="${lines[0].color}">${lines[0].text}</text>`
      );
      lines.slice(1).forEach((ln, idx) => {
        parts.push(
          `<text x="${cx.toFixed(2)}" y="${(cy + 4.4 + idx * lineStep).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.0" fill="${ln.color}">${ln.text}</text>`
        );
      });
    }
  }

  parts.push(`</g>`);
  return parts.join('\n');
}

function drawSideCutaway(
  project: SpeakerProject,
  x: number,
  y: number,
  scale: number
): string {
  const { depthMm: D, heightMm: H, thicknessMm: t } = project.cabinet;
  const w = D * scale;
  const h = H * scale;
  const tS = t * scale;
  const driverMap = new Map<string, DriverSpec>(project.drivers.map((d) => [d.id, d]));

  const parts: string[] = [];
  parts.push(`<g data-view="side-schematic" transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})">`);
  parts.push(
    `<text x="0" y="-3.5" font-family="Space Grotesk, sans-serif" font-size="3.0" font-weight="600" fill="#181A1B">Proy. lateral (${D.toFixed(0)}×${H.toFixed(0)})</text>`
  );
  parts.push(
    `<text x="0" y="-1.0" font-family="IBM Plex Mono, monospace" font-size="1.9" fill="#5C6166">esquemática, solo frente/trasera</text>`
  );
  // Outer box
  parts.push(
    `<rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="#E5DEC9" stroke="#181A1B" stroke-width="0.55" />`
  );
  // Inner cavity
  parts.push(
    `<rect x="${tS.toFixed(2)}" y="${tS.toFixed(2)}" width="${Math.max(0, w - 2 * tS).toFixed(2)}" height="${Math.max(0, h - 2 * tS).toFixed(2)}" fill="#FFFFFF" stroke="#181A1B" stroke-width="0.38" />`
  );

  // Only project front/back components so side/top/bottom drivers are never misdrawn on the rear
  for (const comp of project.components) {
    if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
      if (comp.face !== 'front' && comp.face !== 'back') continue;
      const driver = driverMap.get(comp.driverId);
      if (!driver) continue;
      const cy = (H / 2 - comp.vMm) * scale;
      const dDepth = driver.mountingDepthMm * scale;
      const rMag = (driver.magnetDiaMm / 2) * scale;
      const xFace = comp.face === 'front' ? w : 0;
      const rectX = comp.face === 'front' ? xFace - dDepth : xFace;
      parts.push(
        `<rect x="${rectX.toFixed(2)}" y="${(cy - rMag).toFixed(2)}" width="${dDepth.toFixed(2)}" height="${(2 * rMag).toFixed(2)}" fill="#1D5B9B" fill-opacity="0.16" stroke="#1D5B9B" stroke-width="0.38" />`
      );
      parts.push(
        `<text x="${(rectX + dDepth / 2).toFixed(2)}" y="${(cy + 0.7).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.0" fill="#1D5B9B">${esc(comp.label)}</text>`
      );
    } else if (comp.kind === 'port') {
      const p = comp as PortComponent;
      if (p.face !== 'front' && p.face !== 'back') continue;
      const cy = (H / 2 - p.vMm) * scale;
      const pLen = p.lengthMm * scale;
      const rOut = (p.innerDiaMm / 2 + p.wallThicknessMm) * scale;
      const xFace = p.face === 'front' ? w : 0;
      const rectX = p.face === 'front' ? xFace - pLen : xFace;
      parts.push(
        `<rect x="${rectX.toFixed(2)}" y="${(cy - rOut).toFixed(2)}" width="${pLen.toFixed(2)}" height="${(2 * rOut).toFixed(2)}" fill="#C4511F" fill-opacity="0.14" stroke="#C4511F" stroke-width="0.38" />`
      );
      parts.push(
        `<text x="${(rectX + pLen / 2).toFixed(2)}" y="${(cy + 0.7).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.0" fill="#C4511F">Puerto L=${p.lengthMm.toFixed(0)}</text>`
      );
    } else if (comp.kind === 'brace' && comp.orientation === 'horizontal') {
      const by = (H / 2 - comp.offsetMm - comp.thicknessMm / 2) * scale;
      parts.push(
        `<rect x="${tS.toFixed(2)}" y="${by.toFixed(2)}" width="${Math.max(0, w - 2 * tS).toFixed(2)}" height="${(comp.thicknessMm * scale).toFixed(2)}" fill="#D4C9AE" stroke="#181A1B" stroke-width="0.32" />`
      );
    }
  }

  // Depth dimension
  parts.push(
    `<line x1="0" y1="${(h + 4.5).toFixed(2)}" x2="${w.toFixed(2)}" y2="${(h + 4.5).toFixed(2)}" stroke="#1D5B9B" stroke-width="0.32" marker-start="url(#arrow)" marker-end="url(#arrow)" />`
  );
  parts.push(
    `<text x="${(w / 2).toFixed(2)}" y="${(h + 7.6).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.5" fill="#1D5B9B">${D.toFixed(1)} mm</text>`
  );
  parts.push(`</g>`);
  return parts.join('\n');
}

function drawBrace(b: BraceGeometry, x: number, y: number, scale: number): string {
  const bw = b.widthMm * scale;
  const bh = b.heightMm * scale;
  const parts: string[] = [];
  parts.push(`<g data-view="brace-${esc(b.componentId)}" transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})">`);
  parts.push(
    `<text x="0" y="-3.5" font-family="Space Grotesk, sans-serif" font-size="3.0" font-weight="600" fill="#181A1B">${esc(b.label)} (${b.widthMm.toFixed(0)}×${b.heightMm.toFixed(0)})</text>`
  );
  parts.push(
    `<text x="0" y="-1.0" font-family="IBM Plex Mono, monospace" font-size="1.9" fill="#5C6166">t=${b.thicknessMm} mm · marco ${b.rimWidthMm} mm</text>`
  );
  parts.push(
    `<rect x="0" y="0" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" fill="#FFFFFF" stroke="#181A1B" stroke-width="0.5" />`
  );
  if (b.hasValidWindow) {
    const rw = b.rimWidthMm * scale;
    parts.push(
      `<rect x="${rw.toFixed(2)}" y="${rw.toFixed(2)}" width="${(b.windowWidthMm * scale).toFixed(2)}" height="${(b.windowHeightMm * scale).toFixed(2)}" fill="#F3F2EE" stroke="#1D5B9B" stroke-width="0.35" stroke-dasharray="1.8,1.2" />`
    );
  }
  parts.push(
    `<line x1="0" y1="${(bh + 4.5).toFixed(2)}" x2="${bw.toFixed(2)}" y2="${(bh + 4.5).toFixed(2)}" stroke="#1D5B9B" stroke-width="0.3" marker-start="url(#arrow)" marker-end="url(#arrow)" />`
  );
  parts.push(
    `<text x="${(bw / 2).toFixed(2)}" y="${(bh + 7.6).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.5" fill="#1D5B9B">${b.widthMm.toFixed(1)} mm</text>`
  );
  parts.push(`</g>`);
  return parts.join('\n');
}

interface LayoutItem {
  widthMm: number;
  heightMm: number;
  render: (x: number, y: number, scale: number) => string;
}

function getPanelTitle(p: PanelSpec): string {
  const dims = `${p.widthMm.toFixed(0)}×${p.heightMm.toFixed(0)}`;
  switch (p.face) {
    case 'front':
      return `Frente (${dims})`;
    case 'back':
      return `Trasera (${dims}, ext.)`;
    case 'top':
      return `Tapa (${dims})`;
    case 'bottom':
      return `Base (${dims})`;
    case 'left':
      return `Lat. izq. (${dims})`;
    case 'right':
      return `Lat. der. (${dims})`;
  }
}

const LAYOUT_AVAIL_X0 = 14;
const LAYOUT_AVAIL_Y0 = 26;
const LAYOUT_AVAIL_W = SVG_SHEET_WIDTH_MM - 28; // 372 mm
const LAYOUT_AVAIL_H = 211; // y in [26..237]
const LAYOUT_LEFT_PAD = 12;
const LAYOUT_RIGHT_PAD = 4;
const LAYOUT_GAP_X = 16;
const LAYOUT_TOP_PAD = 8;
const LAYOUT_BOTTOM_PAD = 11;
const LAYOUT_ROW_GAP = 7;
export const MIN_READABLE_SVG_SCALE = 0.12;

function computeBlueprintLayout(project: SpeakerProject): {
  bestRows: LayoutItem[][];
  scale: number;
  overflowWarning: string | null;
} {
  const panels = buildPanels(project);
  const braces = project.components.filter((c): c is BraceComponent => c.kind === 'brace');
  const braceGeos = buildBraceGeometries(project.cabinet, braces);

  const items: LayoutItem[] = [];
  for (const p of panels) {
    if (p.face === 'front' || p.face === 'back' || p.cutouts.length > 0) {
      items.push({
        widthMm: Math.max(1, p.widthMm),
        heightMm: Math.max(1, p.heightMm),
        render: (x, y, s) => drawPanel(p, x, y, s, getPanelTitle(p)),
      });
    }
  }
  items.push({
    widthMm: Math.max(1, project.cabinet.depthMm),
    heightMm: Math.max(1, project.cabinet.heightMm),
    render: (x, y, s) => drawSideCutaway(project, x, y, s),
  });
  for (const b of braceGeos) {
    items.push({
      widthMm: Math.max(1, b.widthMm),
      heightMm: Math.max(1, b.heightMm),
      render: (x, y, s) => drawBrace(b, x, y, s),
    });
  }

  let bestScale = 0;
  let bestRows: LayoutItem[][] = [items];

  for (let numRows = 1; numRows <= items.length; numRows++) {
    const perRow = Math.ceil(items.length / numRows);
    const rows: LayoutItem[][] = [];
    for (let i = 0; i < items.length; i += perRow) {
      rows.push(items.slice(i, i + perRow));
    }
    const maxWScale = rows.reduce((minS, row) => {
      const sumW = row.reduce((s, it) => s + it.widthMm, 0);
      const padW = LAYOUT_LEFT_PAD + LAYOUT_RIGHT_PAD + Math.max(0, row.length - 1) * LAYOUT_GAP_X;
      return Math.min(minS, (LAYOUT_AVAIL_W - padW) / Math.max(1, sumW));
    }, Infinity);
    const sumRowMaxH = rows.reduce(
      (s, row) => s + row.reduce((mh, it) => Math.max(mh, it.heightMm), 0),
      0
    );
    const padH =
      rows.length * (LAYOUT_TOP_PAD + LAYOUT_BOTTOM_PAD) + Math.max(0, rows.length - 1) * LAYOUT_ROW_GAP;
    const hScale = (LAYOUT_AVAIL_H - padH) / Math.max(1, sumRowMaxH);
    const candidate = Math.min(0.42, maxWScale, hScale);
    if (candidate > bestScale) {
      bestScale = candidate;
      bestRows = rows;
    }
  }

  const scale = Math.max(0.02, bestScale);
  const overflowWarning =
    bestScale < MIN_READABLE_SVG_SCALE
      ? `Escala reducida (1:${(1 / scale).toFixed(1)}): los paneles son muy grandes o numerosos para una sola hoja A3 legible. Se recomienda exportar DXF para corte a escala real 1:1.`
      : null;

  return { bestRows, scale, overflowWarning };
}

export function evaluateBlueprintsLayout(project: SpeakerProject): {
  overflowWarning: string | null;
  scale: number;
} {
  const { scale, overflowWarning } = computeBlueprintLayout(project);
  return { scale, overflowWarning };
}

export function generateBlueprintsSvg(project: SpeakerProject): string {
  // Exact A3 landscape minus 10 mm margins on all 4 sides (420-20 x 297-20).
  // Printing at 100% makes the 100 mm calibration bar measure EXACTLY 100.0 mm.
  const sheetW = SVG_SHEET_WIDTH_MM;
  const sheetH = SVG_SHEET_HEIGHT_MM;
  const { bestRows, scale, overflowWarning } = computeBlueprintLayout(project);
  const scaleLabel = `Escala dibujo: 1:${(1 / scale).toFixed(2)}`;

  const renderedViews: string[] = [];
  let cursorY = LAYOUT_AVAIL_Y0 + LAYOUT_TOP_PAD;
  for (const row of bestRows) {
    let cursorX = LAYOUT_AVAIL_X0 + LAYOUT_LEFT_PAD;
    const rowMaxH = row.reduce((mh, it) => Math.max(mh, it.heightMm), 0);
    for (const item of row) {
      renderedViews.push(item.render(cursorX, cursorY, scale));
      cursorX += item.widthMm * scale + LAYOUT_GAP_X;
    }
    cursorY += rowMaxH * scale + LAYOUT_BOTTOM_PAD + LAYOUT_ROW_GAP + LAYOUT_TOP_PAD;
  }

  const overflowBanner = overflowWarning
    ? `<text x="${sheetW - 12}" y="20.5" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="2.2" fill="#B57A10">${esc('AVISO: escala < 1:8 — usa DXF 1:1 para corte')}</text>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}mm" height="${sheetH}mm" viewBox="0 0 ${sheetW} ${sheetH}">
  <defs>
    <marker id="arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
      <path d="M 0 1 L 8 4 L 0 7 z" fill="#1D5B9B" />
    </marker>
  </defs>
  <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="#FFFFFF" />
  <rect x="8" y="8" width="${sheetW - 16}" height="${sheetH - 16}" fill="none" stroke="#181A1B" stroke-width="0.45" />

  <!-- Header -->
  <text x="14" y="15.5" font-family="Space Grotesk, sans-serif" font-size="5.5" font-weight="700" fill="#181A1B">BaffleLab 3D — ${esc(project.name)}</text>
  <text x="${sheetW - 12}" y="14.5" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="2.8" font-weight="600" fill="#C4511F">VERIFICAR MEDIDAS REALES ANTES DE CORTAR</text>
  <text x="14" y="20.5" font-family="IBM Plex Mono, monospace" font-size="2.6" fill="#5C6166">Ext: ${project.cabinet.widthMm} × ${project.cabinet.heightMm} × ${project.cabinet.depthMm} mm | Tablero t=${project.cabinet.thicknessMm} mm | Junta a tope (frente/trasera cubren cantos) | ${scaleLabel}</text>
  ${overflowBanner}
  <line x1="12" y1="23.2" x2="${sheetW - 12}" y2="23.2" stroke="#DCDAD3" stroke-width="0.3" />

  <!-- Views -->
  ${renderedViews.join('\n  ')}

  <!-- Footer separator -->
  <line x1="12" y1="242" x2="${sheetW - 12}" y2="242" stroke="#DCDAD3" stroke-width="0.3" />

  <!-- Legend -->
  <g transform="translate(14, 247.5)">
    <text x="0" y="0" font-family="Space Grotesk, sans-serif" font-size="2.5" font-weight="600" fill="#181A1B">LEYENDA</text>
    <line x1="0" y1="4.8" x2="10" y2="4.8" stroke="#181A1B" stroke-width="0.5" />
    <text x="12.5" y="5.6" font-family="Inter, sans-serif" font-size="2.3" fill="#5C6166">Corte pasante / contorno exterior</text>
    <line x1="0" y1="9.6" x2="10" y2="9.6" stroke="#C4511F" stroke-width="0.45" stroke-dasharray="1.8,1.2" />
    <text x="12.5" y="10.4" font-family="Inter, sans-serif" font-size="2.3" fill="#5C6166">Rebaje fresado para montaje al ras (profundidad anotada)</text>
    <text x="0" y="15.4" font-family="Inter, sans-serif" font-size="2.2" fill="#5C6166">Coordenadas (X, Y) referidas a la esquina inferior-izquierda de cada panel visto desde afuera.</text>
  </g>

  <!-- 100mm Exact Calibration Bar (drawn at 1:1 mm in sheet coordinates!) -->
  <g transform="translate(${sheetW - 114}, 250)">
    <text x="0" y="-2.5" font-family="IBM Plex Mono, monospace" font-size="2.5" font-weight="600" fill="#181A1B">ESCALA 1:1 — 100 mm</text>
    <rect x="0" y="0" width="100" height="5" fill="none" stroke="#181A1B" stroke-width="0.35" />
    <rect x="0" y="0" width="50" height="5" fill="#181A1B" />
    <text x="0" y="8.2" font-family="IBM Plex Mono, monospace" font-size="2.2" fill="#181A1B">0</text>
    <text x="50" y="8.2" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="2.2" fill="#181A1B">50</text>
    <text x="100" y="8.2" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="2.2" fill="#181A1B">100 mm</text>
    <text x="0" y="12.2" font-family="Inter, sans-serif" font-size="2.0" fill="#5C6166">Imprimir al 100% (sin "ajustar a página") y medir con regla.</text>
  </g>
</svg>`;
}
