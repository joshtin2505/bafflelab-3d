import { SpeakerProject } from '../../domain/project/types.ts';
import { generateCutList } from '../../domain/fabrication/cutList.ts';

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function csvRow(cells: (string | number)[]): string {
  return cells.map(csvEscape).join(',');
}

/**
 * Generates an RFC-4180 CSV cut-order spreadsheet for woodshops/carpentry.
 * Prefixed with UTF-8 BOM so Windows Excel renders Spanish accents and Ø cleanly.
 */
export function generateCutListCsv(project: SpeakerProject): string {
  const cutList = generateCutList(project);
  const { widthMm: W, heightMm: H, depthMm: D, thicknessMm: t } = project.cabinet;
  const totalQty = cutList.items.reduce((sum, item) => sum + item.quantity, 0);
  const withWasteM2 = cutList.totalAreaM2 * 1.25;

  const rows: string[] = [
    csvRow(['Proyecto', project.name]),
    csvRow(['Medidas exteriores (mm)', `${W.toFixed(1)} x ${H.toFixed(1)} x ${D.toFixed(1)}`]),
    csvRow(['Espesor real tablero (mm)', t.toFixed(1)]),
    csvRow(['Convención de ensamblaje', cutList.convention]),
    csvRow(['Nota de taller', cutList.verificationNotice]),
    '',
    csvRow([
      'Pieza',
      'Cantidad',
      'Ancho (mm)',
      'Alto (mm)',
      'Espesor (mm)',
      'Area (m2)',
      'Mecanizados y recortes',
    ]),
  ];

  for (const item of cutList.items) {
    rows.push(
      csvRow([
        item.piece,
        item.quantity,
        item.widthMm.toFixed(1),
        item.heightMm.toFixed(1),
        item.thicknessMm.toFixed(1),
        item.areaM2.toFixed(4),
        item.machiningNotes,
      ])
    );
  }

  rows.push('');
  rows.push(csvRow(['Total piezas', totalQty]));
  rows.push(csvRow(['Area neta total (m2)', cutList.totalAreaM2.toFixed(4)]));
  rows.push(csvRow(['Estimacion compra con +25% merma/sierra (m2)', withWasteM2.toFixed(4)]));

  return '\uFEFF' + rows.join('\r\n') + '\r\n';
}
