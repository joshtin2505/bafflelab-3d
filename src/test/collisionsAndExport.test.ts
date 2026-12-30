import { describe, expect, it } from 'vitest';
import { createMonitor525Reflex } from '../domain/project/presets.ts';
import { PortComponent } from '../domain/project/types.ts';
import { buildPanels } from '../domain/geometry/panels.ts';
import { checkCutoutMargins, detectCollisions } from '../domain/geometry/collisions.ts';
import { solvePortLengthForTargetFb } from '../domain/acoustics/reflex.ts';
import { deserializeProject, serializeProject } from '../domain/project/serialization.ts';
import { generateCutList } from '../domain/fabrication/cutList.ts';
import {
  evaluateBlueprintsLayout,
  generateBlueprintsSvg,
  SVG_SHEET_HEIGHT_MM,
  SVG_SHEET_WIDTH_MM,
} from '../export/svg/blueprintsSvg.ts';
import { generateDxf } from '../export/dxf/exportDxf.ts';

function parseDxfOutlineBoxes(dxf: string): { x0: number; y0: number; x1: number; y1: number }[] {
  const lines = dxf.split('\n');
  const segs: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === 'LINE' && lines[i + 2] === 'OUTLINE') {
      segs.push({
        x1: parseFloat(lines[i + 4]),
        y1: parseFloat(lines[i + 6]),
        x2: parseFloat(lines[i + 10]),
        y2: parseFloat(lines[i + 12]),
      });
    }
  }
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let i = 0; i + 3 < segs.length; i += 4) {
    const xs = [segs[i].x1, segs[i].x2, segs[i + 1].x1, segs[i + 1].x2, segs[i + 2].x1, segs[i + 2].x2];
    const ys = [segs[i].y1, segs[i].y2, segs[i + 1].y1, segs[i + 1].y2, segs[i + 2].y1, segs[i + 2].y2];
    boxes.push({
      x0: Math.min(...xs),
      y0: Math.min(...ys),
      x1: Math.max(...xs),
      y1: Math.max(...ys),
    });
  }
  return boxes;
}

describe('Collisions and CAD exports', () => {
  it('default 5.25" reflex preset has zero hard errors', () => {
    const project = createMonitor525Reflex();
    const report = detectCollisions(project);
    const errors = report.issues.filter((i) => i.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('detects collision when rear port hits woofer magnet', () => {
    const project = createMonitor525Reflex();
    const port = project.components.find((c): c is PortComponent => c.kind === 'port')!;
    port.vMm = -42; // align with woofer at -42 mm
    port.lengthMm = 210; // push right into woofer magnet
    const report = detectCollisions(project);
    expect(report.issues.some((i) => i.code === 'internal-collision')).toBe(true);
    expect(report.collidingIds).toContain('port-1');
    expect(report.collidingIds).toContain('woofer-1');
  });

  it('does not flag internal object passing cleanly through horizontal brace window', () => {
    const project = createMonitor525Reflex();
    const brace = project.components.find((c) => c.kind === 'brace')!;
    if (brace.kind === 'brace') {
      brace.orientation = 'horizontal';
      brace.offsetMm = 28; // clears woofer & port, y in [19, 37]
    }
    const dsp = project.components.find((c) => c.kind === 'dspBoard')!;
    if (dsp.kind === 'dspBoard') {
      dsp.face = 'bottom';
      dsp.uMm = 0;
      dsp.vMm = 0;
      dsp.widthMm = 60;
      dsp.heightMm = 60;
      dsp.depthMm = 190; // rises from y=-142 to y=+48, straight through the brace window
    }
    const report = detectCollisions(project);
    expect(report.issues.some((i) => i.code === 'internal-collision')).toBe(false);

    // Shifting it into the brace rim must trigger a brace/dsp collision
    if (dsp.kind === 'dspBoard') {
      dsp.uMm = 45;
    }
    const hitReport = detectCollisions(project);
    expect(
      hitReport.issues.some(
        (i) =>
          i.code === 'internal-collision' &&
          i.componentIds?.includes('dsp-1') &&
          i.componentIds?.includes('brace-1')
      )
    ).toBe(true);
  });

  it('accounts for adjacent wall thickness on side, top, and bottom faces', () => {
    const project = createMonitor525Reflex();
    // On top face (W=200, D=265, t=18), usable half-height is 265/2 - 18 = 114.5 mm
    const topMargin = checkCutoutMargins('top', 0, 110, 10, 12, project);
    expect(topMargin.minMarginMm).toBeCloseTo(-5.5, 4);
    // On left face (D=265, H=320, t=18), usable half-width is 114.5 mm
    const leftMargin = checkCutoutMargins('left', 110, 0, 10, 12, project);
    expect(leftMargin.minMarginMm).toBeCloseTo(-5.5, 4);
  });

  it('detects cutout placed outside panel edge', () => {
    const project = createMonitor525Reflex();
    const woofer = project.components.find((c) => c.kind === 'woofer')!;
    if (woofer.kind === 'woofer') {
      woofer.uMm = 90;
    }
    const report = detectCollisions(project);
    expect(report.issues.some((i) => i.code === 'cutout-outside-panel' || i.code === 'cutout-hits-wall')).toBe(true);
  });

  it('generates valid DXF with INSUNITS, LTYPE, layers, LINE, CIRCLE, and non-overlapping panels', () => {
    const project = createMonitor525Reflex();
    const dxf = generateDxf(project);
    expect(dxf).toContain('$INSUNITS\n70\n4');
    expect(dxf).toContain('LTYPE');
    expect(dxf).toContain('DASHED');
    expect(dxf).toContain('OUTLINE');
    expect(dxf).toContain('CUTOUT');
    expect(dxf).toContain('RECESS');
    expect(dxf).toContain('\nLINE\n');
    expect(dxf).toContain('\nCIRCLE\n');
    expect(dxf.trim().endsWith('EOF')).toBe(true);

    // Ensure wide cabinets never overlap panels in DXF layout (regression for cursorX > 900 wrap bug)
    const wide = createMonitor525Reflex();
    wide.cabinet.widthMm = 500;
    wide.cabinet.heightMm = 600;
    wide.cabinet.depthMm = 500;
    const boxes = parseDxfOutlineBoxes(generateDxf(wide));
    expect(boxes.length).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlaps = a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
        expect(overlaps).toBe(false);
      }
    }
  });

  it('checks recess bounds/depth, port-clearance vs brace, and same-orientation brace overlaps', () => {
    const project = createMonitor525Reflex();
    // Recess too deep
    const woofer = project.drivers.find((d) => d.id === 'dayton-dsa135-8')!;
    woofer.recessDepthMm = project.cabinet.thicknessMm;
    expect(detectCollisions(project).issues.some((i) => i.code === 'recess-too-deep')).toBe(true);
    woofer.recessDepthMm = 4;

    // Port flow clearance blocked by DSP board directly behind port mouth
    const port = project.components.find((c): c is PortComponent => c.kind === 'port')!;
    const dsp = project.components.find((c) => c.kind === 'dspBoard')!;
    if (dsp.kind === 'dspBoard') {
      dsp.face = 'bottom';
      dsp.uMm = 0;
      dsp.vMm = 15; // z in [-5, 35]: clears port tube ending at z=-12.5, blocks port flow zone [-12.5, 33.5]
      dsp.widthMm = 60;
      dsp.heightMm = 40;
      dsp.depthMm = 210; // rises up to y=68 in front of port mouth (v=82, r=23 -> y=59..105)
    }
    const flowReport = detectCollisions(project);
    expect(flowReport.issues.some((i) => i.code === 'port-flow-blocked')).toBe(true);

    // Same-orientation brace overlap
    const clean = createMonitor525Reflex();
    clean.components.push({
      id: 'brace-2',
      kind: 'brace',
      label: 'Refuerzo solapado',
      orientation: 'horizontal',
      offsetMm: 34, // overlaps brace-1 at 28 (thickness 18)
      thicknessMm: 18,
      rimWidthMm: 26,
    });
    const braceHit = detectCollisions(clean);
    expect(
      braceHit.issues.some(
        (i) =>
          i.code === 'internal-collision' &&
          i.componentIds?.includes('brace-1') &&
          i.componentIds?.includes('brace-2')
      )
    ).toBe(true);

    // Orthogonal braces are allowed without emitting brace-brace error here
    const ortho = createMonitor525Reflex();
    ortho.components.push({
      id: 'brace-v',
      kind: 'brace',
      label: 'Refuerzo vertical',
      orientation: 'vertical',
      offsetMm: 0,
      thicknessMm: 18,
      rimWidthMm: 26,
    });
    const orthoReport = detectCollisions(ortho);
    expect(
      orthoReport.issues.some(
        (i) =>
          i.code === 'internal-collision' &&
          i.componentIds?.includes('brace-1') &&
          i.componentIds?.includes('brace-v')
      )
    ).toBe(false);
    expect(
      orthoReport.issues.some(
        (i) =>
          i.code === 'brace-intersection' &&
          i.severity === 'warning' &&
          i.componentIds?.includes('brace-1') &&
          i.componentIds?.includes('brace-v')
      )
    ).toBe(true);
    void port;
  });

  it('uses exact orthogonal cylinder-cylinder distance (no AABB corner false positive)', () => {
    const project = createMonitor525Reflex();
    project.cabinet.widthMm = 300;
    project.cabinet.heightMm = 300;
    project.cabinet.depthMm = 300;
    // Cylinder A (from back along Z): y=0, x=0, rA=24 (innerDia=40, wall=4), len=160 -> z in [-132, 10]
    // Cylinder B (from right along X): u=-10 -> z=10 (just inside A's front edge), v=38 -> y=38, rB=24
    // Their AABBs overlap (y in [14, 24], z in [-14, 10]), yet exact distance check:
    //   du=0, dv=14 (wait: y=38, b0..b1 along X crosses x=0), dw=|aZ-bZ|=10? Use z=10 -> shift B to y=30, z=40:
    //   Actually A is along Z (x=0, y=0, r=24, z in [-132, 10]); B is along X (y=40, z=10, r=24, x in [-100, 132]).
    //   Wait: AABBs overlap in X=[-24,24], Y=[16,24], Z=[-14,10]!
    //   Shift B along Y to y=40 (so B y in [16,64], overlapping A's y in [-24,24]) and z=30 (so B z in [6,54], overlapping A's z in [-14,10])!
    //   Wait: B's x spans [-10, 132], A's x=0 -> du=0; B's z=30, A ends at z=10 -> dv = 20 <= 24 -> hwA = sqrt(576-400) = 13.27, hwB = 24, sum = 37.27 < |0 - 40| = 40 -> NO HIT!
    project.components = [
      {
        id: 'port-z',
        kind: 'port',
        label: 'Puerto Z',
        face: 'back',
        uMm: 0,
        vMm: 0,
        innerDiaMm: 40,
        wallThicknessMm: 4,
        lengthMm: 160, // depthIn=142 -> z from -132 to +10
        endCorrection: 'one-flange',
        customK: 0.732,
        solverMode: 'length-to-fb',
        targetFbHz: 50,
      },
      {
        id: 'port-x',
        kind: 'port',
        label: 'Puerto X',
        face: 'right',
        uMm: -30, // on right face, uAxis=(0,0,-1) => z=+30
        vMm: 40, // y=+40
        innerDiaMm: 40,
        wallThicknessMm: 4,
        lengthMm: 160, // depthIn=142 -> x from +132 to -10
        endCorrection: 'one-flange',
        customK: 0.732,
        solverMode: 'length-to-fb',
        targetFbHz: 50,
      },
    ];
    const missReport = detectCollisions(project);
    expect(missReport.issues.some((i) => i.code === 'internal-collision')).toBe(false);

    // Move Puerto X closer along Y (vMm: 30): sum 37.27 > 30 -> real physical collision!
    const px = project.components[1] as PortComponent;
    px.vMm = 30;
    const hitReport = detectCollisions(project);
    expect(hitReport.issues.some((i) => i.code === 'internal-collision')).toBe(true);
  });

  it('detects terminal hitting opposite wall and overhanging non-recessed flange', () => {
    const project = createMonitor525Reflex();
    const term = project.components.find((c) => c.kind === 'terminal')!;
    if (term.kind === 'terminal') {
      term.depthMm = project.cabinet.depthMm; // punches straight through to opposite wall
    }
    expect(
      detectCollisions(project).issues.some(
        (i) => i.code === 'hits-opposite-wall' && i.componentIds?.includes('terminal-1')
      )
    ).toBe(true);

    const flangeProj = createMonitor525Reflex();
    flangeProj.components = [
      {
        id: 'port-edge',
        kind: 'port',
        label: 'Puerto borde',
        face: 'front',
        uMm: 72, // cutout r=23 fits panel halfW=100 (72+23=95), flange r=33 overhangs (72+33=105)
        vMm: 0,
        innerDiaMm: 46,
        wallThicknessMm: 4,
        lengthMm: 80,
        endCorrection: 'one-flange',
        customK: 0.732,
        solverMode: 'length-to-fb',
        targetFbHz: 55,
      },
    ];
    expect(
      detectCollisions(flangeProj).issues.some(
        (i) => i.code === 'flange-outside-panel' && i.severity === 'warning'
      )
    ).toBe(true);
  });

  it('flags overflowWarning in evaluateBlueprintsLayout for oversized cabinets', () => {
    const normal = createMonitor525Reflex();
    expect(evaluateBlueprintsLayout(normal).overflowWarning).toBeNull();

    const huge = createMonitor525Reflex();
    huge.cabinet.widthMm = 1400;
    huge.cabinet.heightMm = 2000;
    huge.cabinet.depthMm = 1200;
    const layout = evaluateBlueprintsLayout(huge);
    expect(layout.overflowWarning).toBeTruthy();
    expect(generateBlueprintsSvg(huge)).toContain('AVISO:');
  });

  it('generates SVG blueprint fitting inside 400x277mm with fractional coords, extra machined faces, and all braces', () => {
    const project = createMonitor525Reflex();
    project.components[0].label = 'Tweeter <1"> & domo';
    const woofer = project.components.find((c) => c.kind === 'woofer')!;
    if (woofer.kind === 'woofer') {
      woofer.uMm = 20.5;
    }
    // Add a side-mounted woofer/driver and a second brace
    project.components.push({
      id: 'tweeter-side',
      kind: 'tweeter',
      label: 'Super-tweeter lateral',
      face: 'left',
      uMm: 0,
      vMm: 40,
      driverId: 'dayton-nd25fa-4',
      flushMount: false,
    });
    project.components.push({
      id: 'brace-2',
      kind: 'brace',
      label: 'Refuerzo 2',
      orientation: 'horizontal',
      offsetMm: -80,
      thicknessMm: 18,
      rimWidthMm: 24,
    });

    const svg = generateBlueprintsSvg(project);
    expect(svg).toContain(`width="${SVG_SHEET_WIDTH_MM}mm" height="${SVG_SHEET_HEIGHT_MM}mm"`);
    expect(svg).toContain(`viewBox="0 0 ${SVG_SHEET_WIDTH_MM} ${SVG_SHEET_HEIGHT_MM}"`);
    expect(svg).toContain('100 mm');
    expect(svg).toContain('width="100"');
    expect(svg).not.toContain('Tweeter <1">');
    expect(svg).toContain('Tweeter &lt;1&quot;&gt; &amp; domo');
    expect(svg).toContain('X=120.5'); // 200/2 + 20.5 fractional coordinate
    expect(svg).toContain('data-view="left"'); // extra machined face included
    expect(svg).toContain('data-view="brace-brace-1"');
    expect(svg).toContain('data-view="brace-brace-2"');
    expect(svg).toContain('Proy. lateral');
    // Side tweeter must NOT be misdrawn inside side-schematic projection
    const schematicPart = svg.split('data-view="side-schematic"')[1]?.split('</g>')[0] ?? '';
    expect(schematicPart).not.toContain('Super-tweeter lateral');

    // Every translated view rect must stay strictly inside [0..400, 0..277]
    const viewMatches = [...svg.matchAll(/<g data-view="[^"]+" transform="translate\(([\d.-]+),\s*([\d.-]+)\)">\s*(?:<text[^>]*>.*?<\/text>\s*)+<rect x="0" y="0" width="([\d.-]+)" height="([\d.-]+)"/g)];
    expect(viewMatches.length).toBeGreaterThanOrEqual(6);
    for (const m of viewMatches) {
      const x = parseFloat(m[1]);
      const y = parseFloat(m[2]);
      const w = parseFloat(m[3]);
      const h = parseFloat(m[4]);
      expect(x).toBeGreaterThan(8);
      expect(y).toBeGreaterThan(24);
      expect(x + w).toBeLessThan(SVG_SHEET_WIDTH_MM - 8);
      expect(y + h).toBeLessThan(240);
    }

    const cutList = generateCutList(project);
    expect(cutList.items.length).toBeGreaterThanOrEqual(8); // 6 panels + 2 braces
    expect(cutList.totalAreaM2).toBeGreaterThan(0.2);
  });

  it('supports placing woofer, port, dspBoard, and terminal on any of the 6 cabinet faces', () => {
    const project = createMonitor525Reflex();
    project.cabinet.widthMm = 260;
    project.cabinet.heightMm = 380;
    project.cabinet.depthMm = 280;
    // Remove brace & existing dsp/terminal/port overlaps so placement is clean
    project.components = [
      {
        id: 'woofer-right',
        kind: 'woofer',
        label: 'Woofer lateral der.',
        face: 'right',
        uMm: 0,
        vMm: 40,
        driverId: 'dayton-dsa135-8',
        flushMount: true,
      },
      {
        id: 'port-bottom',
        kind: 'port',
        label: 'Puerto inferior',
        face: 'bottom',
        uMm: -40,
        vMm: 0,
        innerDiaMm: 46,
        wallThicknessMm: 4,
        lengthMm: 120,
        endCorrection: 'one-flange',
        customK: 0.732,
        solverMode: 'length-to-fb',
        targetFbHz: 50,
      },
      {
        id: 'terminal-left',
        kind: 'terminal',
        label: 'Bornera izq.',
        face: 'left',
        uMm: 0,
        vMm: -80,
        outerDiaMm: 74,
        cutoutDiaMm: 50,
        depthMm: 22,
      },
      {
        id: 'dsp-top',
        kind: 'dspBoard',
        label: 'DSP superior',
        face: 'top',
        uMm: 0,
        vMm: 0,
        widthMm: 100,
        heightMm: 70,
        depthMm: 18,
      },
    ];

    const panels = buildPanels(project);
    const byFace = new Map(panels.map((p) => [p.face, p]));
    expect(byFace.get('right')?.cutouts).toHaveLength(1);
    expect(byFace.get('bottom')?.cutouts).toHaveLength(1);
    expect(byFace.get('left')?.cutouts).toHaveLength(1);

    const report = detectCollisions(project);
    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([]);

    const bottomPort = project.components[1] as PortComponent;
    const solver = solvePortLengthForTargetFb(project, bottomPort, 50);
    expect(solver.status).toBe('ok');

    // Serialization roundtrip preserves non-front/back faces
    const restored = deserializeProject(serializeProject(project));
    expect(restored.components.find((c) => c.id === 'port-bottom')).toMatchObject({ face: 'bottom' });
    expect(restored.components.find((c) => c.id === 'terminal-left')).toMatchObject({ face: 'left' });
    expect(restored.components.find((c) => c.id === 'dsp-top')).toMatchObject({ face: 'top' });

    // DXF emits CIRCLE entities for all 3 cutouts (woofer cutout + recess, port, terminal = 4 circles)
    const dxf = generateDxf(project);
    const circleCount = (dxf.match(/\nCIRCLE\n/g) ?? []).length;
    expect(circleCount).toBe(4);

    // SVG includes extra machined faces and omits them from front/back schematic projection
    const svg = generateBlueprintsSvg(project);
    expect(svg).toContain('data-view="right"');
    expect(svg).toContain('data-view="bottom"');
    expect(svg).toContain('data-view="left"');
    const schematic = svg.split('data-view="side-schematic"')[1]?.split('</g>')[0] ?? '';
    expect(schematic).not.toContain('Woofer lateral der.');
    expect(schematic).not.toContain('Puerto L=');
  });
});
