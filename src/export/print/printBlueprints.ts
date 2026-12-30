import { SpeakerProject } from '../../domain/project/types.ts';
import { generateCutList } from '../../domain/fabrication/cutList.ts';
import { generateBlueprintsSvg } from '../svg/blueprintsSvg.ts';

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function openPrintableBlueprint(project: SpeakerProject): void {
  const svg = generateBlueprintsSvg(project);
  const cutList = generateCutList(project);
  const rowsHtml = cutList.items
    .map(
      (item) => `
      <tr>
        <td>${escHtml(item.piece)}</td>
        <td style="text-align:center">${item.quantity}</td>
        <td style="text-align:right">${item.widthMm.toFixed(1)} × ${item.heightMm.toFixed(1)}</td>
        <td style="text-align:right">${item.thicknessMm.toFixed(1)}</td>
        <td>${escHtml(item.machiningNotes)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Planos — ${escHtml(project.name)}</title>
  <style>
    @page { size: A3 landscape; margin: 10mm; }
    body { font-family: Inter, system-ui, sans-serif; color: #181A1B; margin: 0; padding: 12px; }
    h1 { font-size: 16px; margin: 0 0 6px; }
    p { font-size: 11px; color: #5C6166; margin: 0 0 10px; }
    .svg-wrap { width: 100%; margin-bottom: 12px; page-break-after: always; }
    .svg-wrap svg { max-width: 100%; height: auto; display: block; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 8px; }
    th, td { border: 1px solid #DCDAD3; padding: 6px 8px; }
    th { background: #F3F2EE; text-align: left; }
    .note { margin-top: 10px; padding: 8px; border: 1px solid #C4511F; background: #FFF7F3; font-size: 10px; }
    .checklist { margin-top: 10px; padding: 8px 10px; border: 1px solid #DCDAD3; background: #F8F7F4; font-size: 11px; }
    .checklist strong { display: block; margin-bottom: 4px; font-size: 11px; }
    .checklist ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
    .no-print { margin-bottom: 12px; }
    @media print {
      .no-print { display: none; }
      body { padding: 0; margin: 0; }
      .svg-wrap { width: 400mm; height: 277mm; margin: 0; overflow: hidden; }
      .svg-wrap svg { width: 400mm; height: 277mm; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" style="padding:8px 14px;background:#1D5B9B;color:#fff;border:0;border-radius:4px;cursor:pointer;font-weight:600;">Imprimir / Guardar PDF</button>
    <span style="font-size:12px;margin-left:10px;color:#5C6166;">Configura escala al 100% (sin ajustar a página) para comprobar la barra de 100 mm.</span>
  </div>
  <div class="svg-wrap">${svg}</div>
  <h1>Lista de cortes — ${escHtml(project.name)}</h1>
  <p>${cutList.convention}</p>
  <table>
    <thead>
      <tr>
        <th>Pieza</th>
        <th style="text-align:center">Cant.</th>
        <th style="text-align:right">Medidas (mm)</th>
        <th style="text-align:right">Espesor (mm)</th>
        <th>Mecanizados</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p style="margin-top:8px;">${cutList.recommendedSheetNote}</p>
  <div class="checklist">
    <strong>Checklist de taller (antes de cortar)</strong>
    <ul>
      <li>[ ] Espesor real del tablero verificado con calibrador (${project.cabinet.thicknessMm.toFixed(1)} mm nominal en plano)</li>
      <li>[ ] Diámetros de corte y rebajes verificados contra drivers reales</li>
      <li>[ ] Superficie neta: ${cutList.totalAreaM2.toFixed(2)} m² · Estimación compra (+25% merma/sierra): ${(cutList.totalAreaM2 * 1.25).toFixed(2)} m²</li>
    </ul>
  </div>
  <div class="note">${cutList.verificationNotice}</div>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    triggerFileDownload(html, `${project.name.toLowerCase().replace(/\s+/g, '-')}-planos.html`, 'text/html;charset=utf-8');
  }
}
