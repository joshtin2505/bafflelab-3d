import React, { useId, useRef } from 'react';

export type VisualIllustrationId =
  | 'enclosure-anatomy'
  | 'sealed-vs-reflex'
  | 'baffle-step-diffraction'
  | 'woodworking-butt-joint';

export interface VisualIllustrationProps {
  id: VisualIllustrationId;
  activeCallout?: number | null;
  onSelectCallout?: (num: number | null) => void;
}

// ============================================================================
// Palette — Inspired by Genelec / Teenage Engineering / classic Braun manuals
// ============================================================================
const C = {
  paper: '#F6F5F1',
  gridFine: '#E4E2DA',
  gridMajor: '#DAD7CE',
  frameLine: '#D4D1C7',
  mdfTop: '#DFCFB2',
  mdfLight: '#D2BF9E',
  mdfMid: '#BFA782',
  mdfShadow: '#A38B67',
  mdfDeep: '#8A7352',
  ink: '#181A1B',
  inkSoft: '#494E52',
  inkMuted: '#6D7278',
  cone: '#24272B',
  coneLight: '#454B52',
  coneDark: '#16181B',
  metal: '#6E757D',
  metalLight: '#A2A9B0',
  blue: '#1D5B9B',
  blueLight: '#4A83BD',
  copper: '#C4511F',
  copperDark: '#9A3D15',
  pcb: '#2E6F4E',
  pcbDark: '#1E4D35',
  pcbTrace: '#58A37C',
  polyfill: '#FFFFFF',
  polyfillShade: '#E9E7E0',
  polyfillStroke: '#C6C2B6',
} as const;

const FONT_DISPLAY = '"Space Grotesk", ui-sans-serif, system-ui, sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';

// ============================================================================
// 3D Orthographic Axonometric Projection Helpers
// ============================================================================
type Pt2 = readonly [number, number];
type Pt3 = readonly [number, number, number];

interface IsoConfig {
  ox: number;
  oy: number;
  scale: number;
  cx: number;
  cy: number;
  cz: number;
  ux: Pt2;
  uy: Pt2;
  uz: Pt2;
}

function makeProjector(cfg: IsoConfig) {
  const pt = (x: number, y: number, z: number): Pt2 => {
    const rx = x - cfg.cx;
    const ry = y - cfg.cy;
    const rz = z - cfg.cz;
    return [
      cfg.ox + (rx * cfg.ux[0] + ry * cfg.uy[0] + rz * cfg.uz[0]) * cfg.scale,
      cfg.oy + (rx * cfg.ux[1] + ry * cfg.uy[1] + rz * cfg.uz[1]) * cfg.scale,
    ];
  };

  const ptsStr = (points: readonly Pt3[]): string =>
    points
      .map((p) => {
        const [sx, sy] = pt(p[0], p[1], p[2]);
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');

  const pathClosed = (points: readonly Pt3[]): string => {
    if (points.length === 0) return '';
    return (
      points
        .map((p, idx) => {
          const [sx, sy] = pt(p[0], p[1], p[2]);
          return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)} ${sy.toFixed(1)}`;
        })
        .join(' ') + ' Z'
    );
  };

  const circleXY = (
    cx: number,
    cy: number,
    z: number,
    radius: number,
    segments = 32
  ): string => {
    const ring: Pt3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z]);
    }
    return pathClosed(ring);
  };

  return { pt, ptsStr, pathClosed, circleXY };
}

interface BoxFaces {
  top: string;
  bottom: string;
  front: string;
  back: string;
  left: string;
  right: string;
}

function projectBox(
  proj: ReturnType<typeof makeProjector>,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number
): BoxFaces {
  return {
    top: proj.ptsStr([
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ]),
    bottom: proj.ptsStr([
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ]),
    front: proj.ptsStr([
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ]),
    back: proj.ptsStr([
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
    ]),
    left: proj.ptsStr([
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ]),
    right: proj.ptsStr([
      [x1, y0, z0],
      [x1, y0, z1],
      [x1, y1, z1],
      [x1, y1, z0],
    ]),
  };
}

// ============================================================================
// Shared Drafting Paper Frame, Defs & Interactive Callout Pin
// ============================================================================
interface PinInteraction {
  activeCallout: number | null;
  onPinEnter: (num: number) => void;
  onPinLeave: (num: number) => void;
  onPinClick: (num: number) => void;
}

interface CalloutPinProps extends PinInteraction {
  num: number;
  px: number;
  py: number;
  tx: number;
  ty: number;
  elbow?: Pt2;
  label?: string;
  labelSide?: 'left' | 'right' | 'top' | 'bottom';
  ariaLabel: string;
}

function CalloutPin({
  num,
  px,
  py,
  tx,
  ty,
  elbow,
  label,
  labelSide = 'right',
  ariaLabel,
  activeCallout,
  onPinEnter,
  onPinLeave,
  onPinClick,
}: CalloutPinProps) {
  const isActive = activeCallout === num;
  const linePath = elbow
    ? `M ${tx.toFixed(1)} ${ty.toFixed(1)} L ${elbow[0].toFixed(1)} ${elbow[1].toFixed(1)} L ${px.toFixed(1)} ${py.toFixed(1)}`
    : `M ${tx.toFixed(1)} ${ty.toFixed(1)} L ${px.toFixed(1)} ${py.toFixed(1)}`;

  let labelX = px;
  let labelY = py;
  let labelAnchor: 'start' | 'end' | 'middle' = 'start';
  if (labelSide === 'right') {
    labelX = px + 16;
    labelY = py + 3;
    labelAnchor = 'start';
  } else if (labelSide === 'left') {
    labelX = px - 16;
    labelY = py + 3;
    labelAnchor = 'end';
  } else if (labelSide === 'top') {
    labelX = px;
    labelY = py - 16;
    labelAnchor = 'middle';
  } else {
    labelX = px;
    labelY = py + 23;
    labelAnchor = 'middle';
  }

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Referencia ${num}: ${ariaLabel}`}
      aria-pressed={isActive}
      style={{ cursor: 'pointer', outline: 'none' }}
      onMouseEnter={() => onPinEnter(num)}
      onMouseLeave={() => onPinLeave(num)}
      onFocus={() => onPinEnter(num)}
      onBlur={() => onPinLeave(num)}
      onClick={(e) => {
        e.stopPropagation();
        onPinClick(num);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onPinClick(num);
        }
      }}
    >
      {/* Knock-out white halo behind leader line */}
      <path
        d={linePath}
        fill="none"
        stroke={C.paper}
        strokeWidth={isActive ? 4.2 : 3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.9}
      />
      {/* Crisp leader line */}
      <path
        d={linePath}
        fill="none"
        stroke={isActive ? C.copper : C.ink}
        strokeWidth={isActive ? 1.8 : 1.05}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Target anchor dot */}
      <circle
        cx={tx}
        cy={ty}
        r={isActive ? 4.4 : 3.4}
        fill={C.paper}
        stroke={isActive ? C.copper : C.ink}
        strokeWidth={isActive ? 1.4 : 1}
      />
      <circle
        cx={tx}
        cy={ty}
        r={isActive ? 2.2 : 1.7}
        fill={isActive ? C.copper : C.ink}
      />

      {/* Outer active pulse ring */}
      {isActive && (
        <>
          <circle
            cx={px}
            cy={py}
            r={15.5}
            fill={C.copper}
            fillOpacity={0.14}
          />
          <circle
            cx={px}
            cy={py}
            r={14}
            fill="none"
            stroke={C.copper}
            strokeWidth={1.6}
            strokeOpacity={0.75}
          >
            <animate
              attributeName="r"
              values="12.5;20.5;12.5"
              dur="1.8s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="stroke-opacity"
              values="0.85;0.12;0.85"
              dur="1.8s"
              repeatCount="indefinite"
            />
          </circle>
        </>
      )}

      {/* Subtle shadow under badge */}
      <circle
        cx={px + 0.8}
        cy={py + 1.2}
        r={11.5}
        fill={C.ink}
        fillOpacity={isActive ? 0.16 : 0.08}
      />

      {/* Main pin circle */}
      <circle
        cx={px}
        cy={py}
        r={11.5}
        fill={isActive ? C.copper : '#FFFFFF'}
        stroke={isActive ? C.copperDark : C.ink}
        strokeWidth={isActive ? 2.1 : 1.5}
      />

      {/* Pin number */}
      <text
        x={px}
        y={py + 4}
        textAnchor="middle"
        fontFamily={FONT_MONO}
        fontSize={11}
        fontWeight={700}
        fill={isActive ? '#FFFFFF' : C.ink}
      >
        {num}
      </text>

      {/* Optional compact engineering caption */}
      {label && (
        <text
          x={labelX}
          y={labelY}
          textAnchor={labelAnchor}
          fontFamily={FONT_MONO}
          fontSize={8.5}
          fontWeight={isActive ? 600 : 500}
          fill={isActive ? C.copperDark : C.inkSoft}
          stroke={C.paper}
          strokeWidth={3}
          paintOrder="stroke"
        >
          {label}
        </text>
      )}

      {/* Generous invisible hit area */}
      <circle cx={px} cy={py} r={18} fill="transparent" />
    </g>
  );
}

interface DraftingSheetProps {
  uid: string;
  figCode: string;
  title: string;
  specBadge: string;
  onBackgroundClick: () => void;
  extraDefs?: React.ReactNode;
  children: React.ReactNode;
}

function DraftingSheet({
  uid,
  figCode,
  title,
  specBadge,
  onBackgroundClick,
  extraDefs,
  children,
}: DraftingSheetProps) {
  return (
    <svg
      viewBox="0 0 720 360"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`${figCode} — ${title}`}
      onClick={onBackgroundClick}
    >
      <defs>
        {/* Millimeter grid pattern (12px fine, 60px major) */}
        <pattern
          id={`${uid}-grid-fine`}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 12 0 L 0 0 0 12"
            fill="none"
            stroke={C.gridFine}
            strokeWidth="0.6"
          />
          <circle cx="0" cy="0" r="0.65" fill={C.gridMajor} opacity="0.65" />
        </pattern>
        <pattern
          id={`${uid}-grid-major`}
          width="60"
          height="60"
          patternUnits="userSpaceOnUse"
        >
          <rect width="60" height="60" fill={`url(#${uid}-grid-fine)`} />
          <path
            d="M 60 0 L 0 0 0 60"
            fill="none"
            stroke={C.gridMajor}
            strokeWidth="0.85"
            opacity="0.7"
          />
        </pattern>

        {/* Architectural MDF section hatch (45 deg) */}
        <pattern
          id={`${uid}-mdf-hatch`}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="7" height="7" fill={C.mdfLight} />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="7"
            stroke={C.mdfShadow}
            strokeWidth="1.05"
            opacity="0.68"
          />
        </pattern>

        {/* Darker MDF section hatch for cutaway edges */}
        <pattern
          id={`${uid}-mdf-hatch-dark`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-45)"
        >
          <rect width="6" height="6" fill={C.mdfMid} />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke={C.mdfDeep}
            strokeWidth="1"
            opacity="0.55"
          />
        </pattern>

        {/* Copper diagonal hatch for flush-mount rabbet highlight */}
        <pattern
          id={`${uid}-copper-hatch`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" fill={C.copper} fillOpacity="0.1" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke={C.copper}
            strokeWidth="0.9"
            opacity="0.38"
          />
        </pattern>

        {/* Blue clearance zone hatch */}
        <pattern
          id={`${uid}-blue-hatch`}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-45)"
        >
          <rect width="7" height="7" fill={C.blue} fillOpacity="0.07" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="7"
            stroke={C.blue}
            strokeWidth="0.8"
            opacity="0.32"
          />
        </pattern>

        {/* Driver cone metallic graphite gradient */}
        <linearGradient id={`${uid}-cone-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4047" />
          <stop offset="48%" stopColor={C.cone} />
          <stop offset="100%" stopColor={C.coneDark} />
        </linearGradient>

        {/* Silk dome sheen */}
        <radialGradient id={`${uid}-dome-grad`} cx="35%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#666E78" />
          <stop offset="45%" stopColor="#2A2E33" />
          <stop offset="100%" stopColor="#141618" />
        </radialGradient>

        {/* Brushed steel / ferrite magnet */}
        <linearGradient id={`${uid}-metal-grad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9DA4AC" />
          <stop offset="35%" stopColor="#585E66" />
          <stop offset="72%" stopColor="#2C3036" />
          <stop offset="100%" stopColor="#464C54" />
        </linearGradient>

        {/* Arrow markers */}
        <marker
          id={`${uid}-arr-blue`}
          viewBox="0 0 8 8"
          refX="6.5"
          refY="4"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0.5 1.2 L 7 4 L 0.5 6.8 z" fill={C.blue} />
        </marker>
        <marker
          id={`${uid}-arr-copper`}
          viewBox="0 0 8 8"
          refX="6.5"
          refY="4"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0.5 1.2 L 7 4 L 0.5 6.8 z" fill={C.copper} />
        </marker>
        <marker
          id={`${uid}-arr-ink`}
          viewBox="0 0 8 8"
          refX="6.5"
          refY="4"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0.5 1.2 L 7 4 L 0.5 6.8 z" fill={C.ink} />
        </marker>

        {extraDefs}
      </defs>

      {/* Rounded drafting paper base */}
      <rect
        x="0.75"
        y="0.75"
        width="718.5"
        height="358.5"
        rx="10"
        fill={C.paper}
        stroke={C.frameLine}
        strokeWidth="1.2"
      />

      {/* Millimeter drafting grid inset */}
      <rect
        x="10"
        y="10"
        width="700"
        height="340"
        rx="5"
        fill={`url(#${uid}-grid-major)`}
        stroke={C.gridMajor}
        strokeWidth="0.75"
      />

      {/* Architectural corner registration ticks */}
      <g stroke={C.inkMuted} strokeWidth="0.8" opacity="0.55">
        <path d="M 16 10 L 16 16 L 10 16" fill="none" />
        <path d="M 704 10 L 704 16 L 710 16" fill="none" />
        <path d="M 16 350 L 16 344 L 10 344" fill="none" />
        <path d="M 704 350 L 704 344 L 710 344" fill="none" />
      </g>

      {/* Header bar — Braun / Teenage Engineering catalog metadata */}
      <g>
        <rect
          x="20"
          y="16"
          width="54"
          height="16"
          rx="2.5"
          fill={C.ink}
        />
        <text
          x="47"
          y="27"
          textAnchor="middle"
          fontFamily={FONT_MONO}
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="0.06em"
          fill="#FFFFFF"
        >
          {figCode}
        </text>
        <text
          x="82"
          y="27.5"
          fontFamily={FONT_DISPLAY}
          fontSize="11.5"
          fontWeight="700"
          letterSpacing="0.03em"
          fill={C.ink}
        >
          {title}
        </text>
        <text
          x="700"
          y="27"
          textAnchor="end"
          fontFamily={FONT_MONO}
          fontSize="8.5"
          fontWeight="500"
          letterSpacing="0.04em"
          fill={C.inkMuted}
        >
          {specBadge}
        </text>
        <line
          x1="20"
          y1="38"
          x2="700"
          y2="38"
          stroke={C.frameLine}
          strokeWidth="0.9"
        />
      </g>

      {children}
    </svg>
  );
}

// ============================================================================
// 1. ENCLOSURE ANATOMY — Isometric cutaway of a 2-way MDF studio monitor
// ============================================================================
function EnclosureAnatomySvg({
  uid,
  interaction,
  onBgClick,
}: {
  uid: string;
  interaction: PinInteraction;
  onBgClick: () => void;
}) {
  // Cabinet dims in mm: W=200 (X), H=340 (Y), D=260 (Z), wall t=18
  // Front baffle faces front-left (+Z); right side (+X) is cleanly cut away.
  const W = 200;
  const H = 340;
  const D = 260;
  const t = 18;

  const proj = makeProjector({
    ox: 332,
    oy: 202,
    scale: 0.56,
    cx: W / 2,
    cy: H / 2,
    cz: D / 2,
    ux: [0.62, 0.32],
    uy: [0, -1],
    uz: [-0.9, 0.24],
  });

  const active = interaction.activeCallout;

  // Major slab geometries
  const leftWall = projectBox(proj, 0, t, 0, H, 0, D);
  const backWall = projectBox(proj, t, W, t, H - t, 0, t);
  const bottomWall = projectBox(proj, t, W, 0, t, 0, D);
  const topWall = projectBox(proj, t, W, H - t, H, 0, D);
  const frontWall = projectBox(proj, t, W, t, H - t, D - t, D);

  // Horizontal window brace: Y = 194..210, rim = 28mm around interior
  const bY0 = 194;
  const bY1 = 210;
  const rim = 28;
  const braceLeft = projectBox(proj, t, t + rim, bY0, bY1, t, D - t);
  const braceBack = projectBox(proj, t + rim, W, bY0, bY1, t, t + rim);
  const braceFront = projectBox(proj, t + rim, W, bY0, bY1, D - t - rim, D - t);
  const braceRight = projectBox(proj, W - 18, W, bY0, bY1, t + rim, D - t - rim);

  // Shadow polygon on drafting sheet under cabinet
  const floorShadow = proj.ptsStr([
    [-12, -8, -14],
    [W + 22, -8, -14],
    [W + 22, -8, D + 14],
    [-12, -8, D + 14],
  ]);

  // Helper to render isometric cylinder along Z axis (for port, woofer magnet, terminal cup)
  const renderZCylinder = (
    cx: number,
    cy: number,
    zBack: number,
    zFront: number,
    rBack: number,
    rFront: number,
    fillBody: string,
    fillFront: string,
    strokeColor: string,
    strokeW = 1.15
  ) => {
    // Tangent angles perpendicular to uz = (-0.9, 0.24) in projected XY plane
    // Compute extreme upper and lower tangent points numerically
    let minIdx = 0;
    let maxIdx = 0;
    let minVal = Infinity;
    let maxVal = -Infinity;
    const N = 36;
    const backPts: Pt2[] = [];
    const frontPts: Pt2[] = [];
    // Perpendicular to uz = (-0.9, 0.24) is (-0.24, -0.9)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const bp = proj.pt(cx + Math.cos(a) * rBack, cy + Math.sin(a) * rBack, zBack);
      const fp = proj.pt(cx + Math.cos(a) * rFront, cy + Math.sin(a) * rFront, zFront);
      backPts.push(bp);
      frontPts.push(fp);
      const perp = -0.24 * bp[0] - 0.9 * bp[1];
      if (perp < minVal) {
        minVal = perp;
        minIdx = i;
      }
      if (perp > maxVal) {
        maxVal = perp;
        maxIdx = i;
      }
    }

    // Build hull path connecting back arc (visible rear half) to front ellipse
    const hullPath =
      `M ${frontPts[minIdx][0].toFixed(1)} ${frontPts[minIdx][1].toFixed(1)} ` +
      `L ${backPts[minIdx][0].toFixed(1)} ${backPts[minIdx][1].toFixed(1)} ` +
      `L ${backPts[maxIdx][0].toFixed(1)} ${backPts[maxIdx][1].toFixed(1)} ` +
      `L ${frontPts[maxIdx][0].toFixed(1)} ${frontPts[maxIdx][1].toFixed(1)} Z`;

    const backRing = proj.circleXY(cx, cy, zBack, rBack, 32);
    const frontRing = proj.circleXY(cx, cy, zFront, rFront, 32);

    return (
      <g>
        <path d={backRing} fill={fillBody} stroke={strokeColor} strokeWidth={strokeW} />
        <path d={hullPath} fill={fillBody} stroke="none" />
        <line
          x1={backPts[minIdx][0]}
          y1={backPts[minIdx][1]}
          x2={frontPts[minIdx][0]}
          y2={frontPts[minIdx][1]}
          stroke={strokeColor}
          strokeWidth={strokeW}
        />
        <line
          x1={backPts[maxIdx][0]}
          y1={backPts[maxIdx][1]}
          x2={frontPts[maxIdx][0]}
          y2={frontPts[maxIdx][1]}
          stroke={strokeColor}
          strokeWidth={strokeW}
        />
        <path d={frontRing} fill={fillFront} stroke={strokeColor} strokeWidth={strokeW} />
      </g>
    );
  };

  // Key projected anchor points for details & callouts
  const tweeterCenter = proj.pt(W / 2, 268, D);
  const wooferCenter = proj.pt(W / 2, 114, D);
  const portMid = proj.pt(96, 250, 86);
  const portBackCenter = proj.pt(96, 250, 0);
  const portFrontCenter = proj.pt(96, 250, 128);
  const braceAnchor = proj.pt(166, 204, 118);
  const pcbCenter = proj.pt(108, 25, 86);
  const cupExploded = proj.pt(106, 86, -86);

  // Polyfill wavy cloud helper inside a 3D wall rectangle (on Left wall X=t+1 or Back wall Z=t+1)
  const polyfillLeftPath = (() => {
    const p1 = proj.pt(t + 2, 304, 24);
    const p2 = proj.pt(t + 2, 304, 194);
    const p3 = proj.pt(t + 2, 220, 194);
    const p4 = proj.pt(t + 2, 220, 24);
    return `M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}
      Q ${((p1[0] + p2[0]) / 2).toFixed(1)} ${((p1[1] + p2[1]) / 2 - 6).toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}
      Q ${(p2[0] - 5).toFixed(1)} ${((p2[1] + p3[1]) / 2).toFixed(1)}, ${p3[0].toFixed(1)} ${p3[1].toFixed(1)}
      Q ${((p3[0] + p4[0]) / 2).toFixed(1)} ${((p3[1] + p4[1]) / 2 + 6).toFixed(1)}, ${p4[0].toFixed(1)} ${p4[1].toFixed(1)}
      Q ${(p4[0] + 5).toFixed(1)} ${((p4[1] + p1[1]) / 2).toFixed(1)}, ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Z`;
  })();

  const polyfillLowerLeftPath = (() => {
    const p1 = proj.pt(t + 2, 182, 24);
    const p2 = proj.pt(t + 2, 182, 152);
    const p3 = proj.pt(t + 2, 34, 152);
    const p4 = proj.pt(t + 2, 34, 24);
    return `M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}
      Q ${((p1[0] + p2[0]) / 2).toFixed(1)} ${((p1[1] + p2[1]) / 2 - 5).toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}
      Q ${(p2[0] - 5).toFixed(1)} ${((p2[1] + p3[1]) / 2).toFixed(1)}, ${p3[0].toFixed(1)} ${p3[1].toFixed(1)}
      Q ${((p3[0] + p4[0]) / 2).toFixed(1)} ${((p3[1] + p4[1]) / 2 + 5).toFixed(1)}, ${p4[0].toFixed(1)} ${p4[1].toFixed(1)}
      Q ${(p4[0] + 4).toFixed(1)} ${((p4[1] + p1[1]) / 2).toFixed(1)}, ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Z`;
  })();

  // ADAU1701 PCB slab on bottom inner wall
  const pcb = projectBox(proj, 50, 166, t + 4, t + 10, 46, 134);
  const dspChip = projectBox(proj, 92, 128, t + 10, t + 15, 74, 108);
  const cap1 = projectBox(proj, 60, 74, t + 10, t + 21, 56, 70);
  const cap2 = projectBox(proj, 60, 74, t + 10, t + 21, 78, 92);
  const inductor = projectBox(proj, 134, 156, t + 10, t + 22, 92, 118);

  // Dimension ticks for 18mm wall cleanly outside top-right back corner
  const dim18A = proj.pt(W, H, 0);
  const dim18B = proj.pt(W, H - t, 0);

  return (
    <DraftingSheet
      uid={uid}
      figCode="FIG. 01"
      title="ANATOMÍA DE MONITOR 2 VÍAS"
      specBadge="CORTE ISOMÉTRICO · MDF 18 MM"
      onBackgroundClick={onBgClick}
    >
      {/* Grounded cast shadow */}
      <polygon points={floorShadow} fill={C.ink} fillOpacity={0.07} />

      {/* ================================================================= */}
      {/* REAR TERMINAL CUP (Exploded neatly along -Z behind back wall)     */}
      {/* ================================================================= */}
      <g opacity={active && active !== 6 ? 0.92 : 1}>
        {/* Blue dashed alignment lines from back wall cutout to exploded terminal cup */}
        {[
          [106, 114],
          [106, 58],
        ].map(([cx, cy], i) => {
          const pA = proj.pt(cx, cy, 0);
          const pB = proj.pt(cx, cy, -76);
          return (
            <line
              key={i}
              x1={pA[0]}
              y1={pA[1]}
              x2={pB[0]}
              y2={pB[1]}
              stroke={active === 6 ? C.copper : C.blue}
              strokeWidth={active === 6 ? 1.25 : 0.9}
              strokeDasharray="3.5 2.5"
            />
          );
        })}

        {/* Terminal cup body */}
        {renderZCylinder(
          106,
          86,
          -92,
          -74,
          31,
          31,
          '#2A2E33',
          '#1C1F22',
          active === 6 ? C.copper : C.ink,
          active === 6 ? 1.7 : 1.15
        )}
        {/* Recessed circular dish face */}
        <path
          d={proj.circleXY(106, 86, -92, 23, 28)}
          fill="#24272B"
          stroke="#4F555E"
          strokeWidth="0.9"
        />
        {/* Red (+) and Black (-) knurled binding posts protruding outward along -Z */}
        {renderZCylinder(96, 92, -108, -92, 6.2, 6.8, C.copperDark, C.copper, C.ink, 0.95)}
        {renderZCylinder(118, 80, -108, -92, 6.2, 6.8, '#2C3036', '#181A1B', C.ink, 0.95)}
        {/* Brass nut centers */}
        <path d={proj.circleXY(96, 92, -109, 2.4, 16)} fill="#E2B96F" />
        <path d={proj.circleXY(118, 80, -109, 2.4, 16)} fill="#E2B96F" />
        {/* Tiny + / - tags */}
        <text
          x={cupExploded[0] + 15}
          y={cupExploded[1] - 12}
          fontFamily={FONT_MONO}
          fontSize="7.5"
          fontWeight="700"
          fill={C.copper}
        >
          +
        </text>
        <text
          x={cupExploded[0] + 22}
          y={cupExploded[1] + 15}
          fontFamily={FONT_MONO}
          fontSize="7.5"
          fontWeight="700"
          fill={C.ink}
        >
          −
        </text>
      </g>

      {/* ================================================================= */}
      {/* CABINET SHELL — BACK, LEFT, BOTTOM WALLS                          */}
      {/* ================================================================= */}
      {/* Left inner wall (visible interior face facing +X) */}
      <polygon points={leftWall.right} fill={C.mdfMid} stroke={C.ink} strokeWidth="1.0" />
      {/* Left exterior top/back edges */}
      <polygon points={leftWall.top} fill={C.mdfTop} stroke={C.ink} strokeWidth="1.2" />

      {/* Back wall (inner face facing +Z, right cutaway edge facing +X) */}
      <polygon points={backWall.front} fill={C.mdfShadow} stroke={C.ink} strokeWidth="1.0" />
      <polygon
        points={backWall.right}
        fill={`url(#${uid}-mdf-hatch)`}
        stroke={C.ink}
        strokeWidth="1.35"
      />

      {/* Acoustic polyfill pads lining inner left wall (soft wavy cloud-like batting) */}
      <g>
        <path
          d={polyfillLeftPath}
          fill={C.polyfill}
          fillOpacity={0.9}
          stroke={C.polyfillStroke}
          strokeWidth="1.0"
        />
        <path
          d={polyfillLowerLeftPath}
          fill={C.polyfillShade}
          fillOpacity={0.88}
          stroke={C.polyfillStroke}
          strokeWidth="1.0"
        />
        {/* Delicate fiber curl strokes inside polyfill */}
        {[
          [t + 3, 276, 62, 268, 128],
          [t + 3, 246, 52, 238, 154],
          [t + 3, 152, 48, 146, 118],
          [t + 3, 98, 44, 92, 120],
          [t + 3, 62, 52, 58, 114],
        ].map(([x, y1, z1, y2, z2], idx) => {
          const a = proj.pt(x, y1, z1);
          const b = proj.pt(x, y2, z2);
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2 - 4;
          return (
            <path
              key={idx}
              d={`M ${a[0].toFixed(1)} ${a[1].toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`}
              fill="none"
              stroke={C.polyfillStroke}
              strokeWidth="0.85"
              strokeLinecap="round"
            />
          );
        })}
      </g>

      {/* Bottom wall (inner top face + right cutaway hatched edge) */}
      <polygon points={bottomWall.top} fill={C.mdfLight} stroke={C.ink} strokeWidth="1.0" />
      <polygon
        points={bottomWall.right}
        fill={`url(#${uid}-mdf-hatch)`}
        stroke={C.ink}
        strokeWidth="1.35"
      />
      <polygon points={bottomWall.front} fill={C.mdfMid} stroke={C.ink} strokeWidth="1.2" />

      {/* Back wall circular through-cut for binding-post cup + internal hookup wires */}
      <path
        d={proj.circleXY(106, 86, t + 0.5, 25, 28)}
        fill="#2A2E33"
        stroke={active === 6 ? C.copper : C.ink}
        strokeWidth={active === 6 ? 1.7 : 1.0}
      />
      <path
        d={proj.circleXY(106, 86, t + 0.5, 19, 24)}
        fill="#191B1E"
        stroke="#4D5259"
        strokeWidth="0.7"
      />
      {/* Red & black twisted wires from terminal cup to DSP PCB */}
      {(() => {
        const w1 = proj.pt(102, 82, t + 4);
        const w2 = proj.pt(108, 44, 34);
        const w3 = proj.pt(112, 29, 54);
        return (
          <g fill="none" strokeLinecap="round">
            <path
              d={`M ${w1[0].toFixed(1)} ${w1[1].toFixed(1)} Q ${w2[0].toFixed(1)} ${w2[1].toFixed(1)} ${w3[0].toFixed(1)} ${w3[1].toFixed(1)}`}
              stroke={C.copper}
              strokeWidth="1.4"
            />
            <path
              d={`M ${(w1[0] + 4).toFixed(1)} ${(w1[1] + 2).toFixed(1)} Q ${(w2[0] + 4).toFixed(1)} ${(w2[1] + 2).toFixed(1)} ${(w3[0] + 4).toFixed(1)} ${(w3[1] + 1).toFixed(1)}`}
              stroke={C.ink}
              strokeWidth="1.4"
            />
          </g>
        );
      })()}

      {/* ================================================================= */}
      {/* PIN 5: GREEN ADAU1701 DSP / CROSSOVER PCB ON BOTTOM INNER WALL    */}
      {/* ================================================================= */}
      <g>
        {/* Brass standoffs */}
        {[
          [56, 52],
          [160, 52],
          [56, 128],
          [160, 128],
        ].map(([sx, sz], i) => {
          const b0 = proj.pt(sx, t, sz);
          const b1 = proj.pt(sx, t + 4, sz);
          return (
            <line
              key={i}
              x1={b0[0]}
              y1={b0[1]}
              x2={b1[0]}
              y2={b1[1]}
              stroke="#B5893D"
              strokeWidth="2.4"
            />
          );
        })}
        {/* PCB board */}
        <polygon points={pcb.right} fill={C.pcbDark} stroke={C.ink} strokeWidth="0.85" />
        <polygon points={pcb.front} fill={C.pcbDark} stroke={C.ink} strokeWidth="0.85" />
        <polygon
          points={pcb.top}
          fill={C.pcb}
          stroke={active === 5 ? C.copper : C.ink}
          strokeWidth={active === 5 ? 2.0 : 1.0}
        />
        {/* Copper PCB traces */}
        {[
          [
            [68, t + 10.2, 68],
            [92, t + 10.2, 82],
          ],
          [
            [70, t + 10.2, 92],
            [92, t + 10.2, 96],
          ],
          [
            [128, t + 10.2, 88],
            [144, t + 10.2, 98],
          ],
          [
            [122, t + 10.2, 74],
            [146, t + 10.2, 60],
          ],
        ].map((seg, i) => {
          const p0 = proj.pt(seg[0][0], seg[0][1], seg[0][2]);
          const p1 = proj.pt(seg[1][0], seg[1][1], seg[1][2]);
          return (
            <line
              key={i}
              x1={p0[0]}
              y1={p0[1]}
              x2={p1[0]}
              y2={p1[1]}
              stroke={C.pcbTrace}
              strokeWidth="0.95"
            />
          );
        })}
        {/* ADAU1701 QFP DSP chip */}
        <polygon points={dspChip.right} fill="#121417" stroke={C.ink} strokeWidth="0.6" />
        <polygon points={dspChip.front} fill="#1D2024" stroke={C.ink} strokeWidth="0.6" />
        <polygon points={dspChip.top} fill="#24272B" stroke="#858D96" strokeWidth="0.65" />
        {/* Electrolytic capacitors */}
        <polygon points={cap1.right} fill="#2E3640" stroke={C.ink} strokeWidth="0.6" />
        <polygon points={cap1.top} fill="#9AA3AD" stroke={C.ink} strokeWidth="0.6" />
        <polygon points={cap2.right} fill="#2E3640" stroke={C.ink} strokeWidth="0.6" />
        <polygon points={cap2.top} fill="#9AA3AD" stroke={C.ink} strokeWidth="0.6" />
        {/* Copper-wound air-core inductor coil */}
        <polygon points={inductor.right} fill={C.copperDark} stroke={C.ink} strokeWidth="0.6" />
        <polygon points={inductor.front} fill={C.copperDark} stroke={C.ink} strokeWidth="0.6" />
        <polygon points={inductor.top} fill={C.copper} stroke={C.ink} strokeWidth="0.65" />
      </g>

      {/* ================================================================= */}
      {/* PIN 2 (INTERIOR): WOOFER BASKET & MAGNET EXTENDING INWARD         */}
      {/* ================================================================= */}
      <g>
        {/* Cylindrical ferrite magnet & steel pole plates extending inward Z=148..180 */}
        {renderZCylinder(
          W / 2,
          114,
          148,
          180,
          36,
          36,
          `url(#${uid}-metal-grad)`,
          '#3A3F47',
          active === 2 ? C.copper : C.ink,
          active === 2 ? 1.7 : 1.15
        )}
        {/* Brushed steel backplate + pole vent */}
        <path
          d={proj.circleXY(W / 2, 114, 147, 31, 28)}
          fill={C.metalLight}
          stroke={C.ink}
          strokeWidth="0.9"
        />
        <path
          d={proj.circleXY(W / 2, 114, 146, 10, 20)}
          fill={C.coneDark}
          stroke={C.ink}
          strokeWidth="0.7"
        />
        {/* Metallic cast basket cone (Z=180 -> Z=242) */}
        {renderZCylinder(
          W / 2,
          114,
          180,
          D - t,
          33,
          62,
          '#4B5159',
          '#2A2E33',
          active === 2 ? C.copper : C.ink,
          active === 2 ? 1.6 : 1.05
        )}
        {/* Basket window cutouts + amber corrugated spider hint */}
        {[35, 145, 215, 325].map((deg, idx) => {
          const a1 = ((deg - 16) * Math.PI) / 180;
          const a2 = ((deg + 16) * Math.PI) / 180;
          const pts: Pt3[] = [
            [W / 2 + Math.cos(a1) * 35, 114 + Math.sin(a1) * 35, 192],
            [W / 2 + Math.cos(a1) * 56, 114 + Math.sin(a1) * 56, 232],
            [W / 2 + Math.cos(a2) * 56, 114 + Math.sin(a2) * 56, 232],
            [W / 2 + Math.cos(a2) * 35, 114 + Math.sin(a2) * 35, 192],
          ];
          return (
            <polygon
              key={idx}
              points={proj.ptsStr(pts)}
              fill="#22252A"
              stroke="#68707A"
              strokeWidth="0.75"
            />
          );
        })}
        {/* Rear woofer cone visible behind spider */}
        <path
          d={proj.circleXY(W / 2, 114, 194, 24, 24)}
          fill="#B68B4C"
          fillOpacity={0.7}
          stroke={C.ink}
          strokeWidth="0.65"
        />
      </g>

      {/* ================================================================= */}
      {/* PIN 4: HORIZONTAL MDF WINDOW-BRACE FRAME WITH OPEN CENTER WINDOW  */}
      {/* ================================================================= */}
      <g>
        {/* Back strip */}
        <polygon points={braceBack.front} fill={C.mdfShadow} stroke={C.ink} strokeWidth="0.9" />
        <polygon points={braceBack.top} fill={C.mdfTop} stroke={C.ink} strokeWidth="0.9" />
        {/* Left strip */}
        <polygon points={braceLeft.right} fill={C.mdfMid} stroke={C.ink} strokeWidth="0.9" />
        <polygon points={braceLeft.top} fill={C.mdfTop} stroke={C.ink} strokeWidth="0.9" />
        {/* Front strip */}
        <polygon points={braceFront.back} fill={C.mdfShadow} stroke={C.ink} strokeWidth="0.9" />
        <polygon points={braceFront.top} fill={C.mdfTop} stroke={C.ink} strokeWidth="0.9" />
        {/* Right cutaway strip (shows 18mm section thickness) */}
        <polygon
          points={braceRight.top}
          fill={C.mdfTop}
          stroke={active === 4 ? C.copper : C.ink}
          strokeWidth={active === 4 ? 1.8 : 0.9}
        />
        <polygon
          points={braceRight.right}
          fill={`url(#${uid}-mdf-hatch-dark)`}
          stroke={active === 4 ? C.copper : C.ink}
          strokeWidth={active === 4 ? 1.8 : 1.25}
        />
        {/* Clean perimeter stroke around the open brace window */}
        <polygon
          points={proj.ptsStr([
            [t + rim, bY1, t + rim],
            [W - 18, bY1, t + rim],
            [W - 18, bY1, D - t - rim],
            [t + rim, bY1, D - t - rim],
          ])}
          fill="none"
          stroke={active === 4 ? C.copper : C.ink}
          strokeWidth={active === 4 ? 2.1 : 1.1}
        />
        {/* Subtle blue bidirectional air-flow arrows through open window */}
        {(() => {
          const aTop = proj.pt(112, bY1 + 26, 128);
          const aBot = proj.pt(112, bY0 - 22, 128);
          return (
            <line
              x1={aTop[0]}
              y1={aTop[1]}
              x2={aBot[0]}
              y2={aBot[1]}
              stroke={C.blue}
              strokeWidth="1.2"
              strokeDasharray="3 2.2"
              markerStart={`url(#${uid}-arr-blue)`}
              markerEnd={`url(#${uid}-arr-blue)`}
              opacity={0.78}
            />
          );
        })()}
      </g>

      {/* ================================================================= */}
      {/* PIN 3: REAR CYLINDRICAL BASS-REFLEX PORT TUBE + AIRFLOW ARROWS    */}
      {/* ================================================================= */}
      <g>
        {/* Port tube cylinder extending inward from back wall (Z=18..128) */}
        {renderZCylinder(
          96,
          250,
          t,
          128,
          25,
          25,
          '#444A52',
          '#2D3238',
          active === 3 ? C.copper : C.ink,
          active === 3 ? 1.8 : 1.15
        )}
        {/* Dark inner bore of port mouth */}
        <path
          d={proj.circleXY(96, 250, 128.5, 20.5, 28)}
          fill="#15181B"
          stroke="#6A727B"
          strokeWidth="0.9"
        />
        {/* Subtle blue Helmholtz airflow arrow traveling through tube */}
        <path
          d={`M ${(portBackCenter[0] - 6).toFixed(1)} ${(portBackCenter[1] + 2).toFixed(1)} L ${(portFrontCenter[0] - 20).toFixed(1)} ${(portFrontCenter[1] + 6).toFixed(1)}`}
          fill="none"
          stroke={C.blue}
          strokeWidth="1.5"
          strokeDasharray="4 2.5"
          markerStart={`url(#${uid}-arr-blue)`}
          markerEnd={`url(#${uid}-arr-blue)`}
        />
      </g>

      {/* ================================================================= */}
      {/* TOP WALL & FRONT BAFFLE + EXTERIOR DRIVERS (PINS 1 & 2)           */}
      {/* ================================================================= */}
      {/* Top wall (outer top face + right cutaway 18mm hatched edge) */}
      <polygon points={topWall.top} fill={C.mdfTop} stroke={C.ink} strokeWidth="1.3" />
      <polygon
        points={topWall.right}
        fill={`url(#${uid}-mdf-hatch)`}
        stroke={C.ink}
        strokeWidth="1.35"
      />
      <polygon points={topWall.front} fill={C.mdfLight} stroke={C.ink} strokeWidth="1.15" />

      {/* Tweeter rear magnet cup behind front baffle */}
      {renderZCylinder(W / 2, 268, 224, D - t, 22, 24, '#363B42', '#24272B', C.ink, 0.9)}

      {/* Front baffle outer face + right cutaway 18mm hatched edge */}
      <polygon points={frontWall.front} fill={C.mdfLight} stroke={C.ink} strokeWidth="1.45" />
      <polygon
        points={frontWall.right}
        fill={`url(#${uid}-mdf-hatch)`}
        stroke={C.ink}
        strokeWidth="1.35"
      />

      {/* Outer cabinet crisp silhouette frame */}
      <polygon
        points={proj.ptsStr([
          [0, 0, D],
          [W, 0, D],
          [W, H, D],
          [0, H, D],
        ])}
        fill="none"
        stroke={C.ink}
        strokeWidth="1.55"
      />

      {/* PIN 1: 1" SILK-DOME TWEETER ON FRONT BAFFLE */}
      <g>
        {/* Outer faceplate flange */}
        <path
          d={proj.circleXY(W / 2, 268, D + 0.5, 44, 36)}
          fill={C.cone}
          stroke={active === 1 ? C.copper : C.ink}
          strokeWidth={active === 1 ? 2.1 : 1.25}
        />
        {/* Shallow waveguide ring */}
        <path
          d={proj.circleXY(W / 2, 268, D + 1, 31, 32)}
          fill="#2F343A"
          stroke="#596069"
          strokeWidth="0.9"
        />
        {/* 1" Silk dome */}
        <path
          d={proj.circleXY(W / 2, 268, D + 3, 18, 28)}
          fill={`url(#${uid}-dome-grad)`}
          stroke="#141618"
          strokeWidth="0.9"
        />
        {/* 4 tiny faceplate screws */}
        {[45, 135, 225, 315].map((deg, idx) => {
          const a = (deg * Math.PI) / 180;
          const sp = proj.pt(W / 2 + Math.cos(a) * 37, 268 + Math.sin(a) * 37, D + 1);
          return <circle key={idx} cx={sp[0]} cy={sp[1]} r="1.4" fill="#8B939C" />;
        })}
      </g>

      {/* PIN 2: 5.25" WOOFER ON FRONT BAFFLE */}
      <g>
        {/* Mounting flange */}
        <path
          d={proj.circleXY(W / 2, 114, D + 0.5, 67, 40)}
          fill="#2B2F34"
          stroke={active === 2 ? C.copper : C.ink}
          strokeWidth={active === 2 ? 2.2 : 1.3}
        />
        {/* Rubber half-roll surround */}
        <path
          d={proj.circleXY(W / 2, 114, D + 1, 58, 36)}
          fill="#1B1E22"
          stroke="#525861"
          strokeWidth="1.2"
        />
        {/* Deep speaker cone */}
        <path
          d={proj.circleXY(W / 2, 114, D - 2, 46, 36)}
          fill={`url(#${uid}-cone-grad)`}
          stroke="#3D434B"
          strokeWidth="0.85"
        />
        {/* Inner cone contour ring */}
        <path
          d={proj.circleXY(W / 2, 114, D - 8, 30, 28)}
          fill="none"
          stroke="#393E46"
          strokeWidth="0.7"
        />
        {/* Center dust cap */}
        <path
          d={proj.circleXY(W / 2, 114, D - 10, 17, 28)}
          fill={`url(#${uid}-dome-grad)`}
          stroke="#141618"
          strokeWidth="0.85"
        />
        {/* 6 mounting bolts */}
        {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
          const a = (deg * Math.PI) / 180;
          const sp = proj.pt(W / 2 + Math.cos(a) * 62, 114 + Math.sin(a) * 62, D + 1);
          return <circle key={idx} cx={sp[0]} cy={sp[1]} r="1.45" fill="#8B939C" />;
        })}
      </g>

      {/* Subtle blueprint dimension tag for 18 mm MDF thickness */}
      <g>
        <line
          x1={dim18A[0] + 6}
          y1={dim18A[1]}
          x2={dim18B[0] + 6}
          y2={dim18B[1]}
          stroke={C.blue}
          strokeWidth="1"
        />
        <line
          x1={dim18A[0] + 2}
          y1={dim18A[1]}
          x2={dim18A[0] + 9}
          y2={dim18A[1]}
          stroke={C.blue}
          strokeWidth="0.85"
        />
        <line
          x1={dim18B[0] + 2}
          y1={dim18B[1]}
          x2={dim18B[0] + 9}
          y2={dim18B[1]}
          stroke={C.blue}
          strokeWidth="0.85"
        />
        <text
          x={dim18A[0] + 13}
          y={(dim18A[1] + dim18B[1]) / 2 + 3}
          fontFamily={FONT_MONO}
          fontSize="8.5"
          fontWeight="600"
          fill={C.blue}
        >
          18 mm
        </text>
      </g>

      {/* Subtle polyfill micro-note */}
      <text
        x="170"
        y="322"
        textAnchor="middle"
        fontFamily={FONT_MONO}
        fontSize="8"
        fill={C.inkMuted}
      >
        GUATA ACÚSTICA EN PAREDES INTERNAS
      </text>

      {/* ================================================================= */}
      {/* INTERACTIVE CALLOUT PINS (1..6)                                   */}
      {/* ================================================================= */}
      <CalloutPin
        {...interaction}
        num={1}
        px={144}
        py={118}
        elbow={[212, 118]}
        tx={tweeterCenter[0] - 8}
        ty={tweeterCenter[1] - 4}
        label="TWEETER 1″"
        labelSide="left"
        ariaLabel="Tweeter de cúpula de seda de 1 pulgada"
      />
      <CalloutPin
        {...interaction}
        num={2}
        px={144}
        py={244}
        elbow={[216, 244]}
        tx={wooferCenter[0] - 12}
        ty={wooferCenter[1] + 2}
        label="WOOFER 5.25″"
        labelSide="left"
        ariaLabel="Woofer de 5.25 pulgadas con imán interno"
      />
      <CalloutPin
        {...interaction}
        num={3}
        px={540}
        py={94}
        elbow={[464, 94]}
        tx={portMid[0] + 4}
        ty={portMid[1] - 6}
        label="PUERTO REFLEX"
        labelSide="right"
        ariaLabel="Tubo bass-reflex trasero con flujo de aire"
      />
      <CalloutPin
        {...interaction}
        num={4}
        px={540}
        py={166}
        elbow={[472, 166]}
        tx={braceAnchor[0]}
        ty={braceAnchor[1]}
        label="REFUERZO VENTANA"
        labelSide="right"
        ariaLabel="Refuerzo horizontal en ventana MDF"
      />
      <CalloutPin
        {...interaction}
        num={6}
        px={540}
        py={228}
        elbow={[492, 228]}
        tx={cupExploded[0] + 10}
        ty={cupExploded[1] + 4}
        label="COPA BORNES"
        labelSide="right"
        ariaLabel="Copa trasera circular con bornes rojo y negro"
      />
      <CalloutPin
        {...interaction}
        num={5}
        px={540}
        py={298}
        elbow={[448, 298]}
        tx={pcbCenter[0] + 8}
        ty={pcbCenter[1] + 3}
        label="DSP ADAU1701"
        labelSide="right"
        ariaLabel="Placa PCB de crossover / DSP ADAU1701"
      />
    </DraftingSheet>
  );
}

// ============================================================================
// 2. SEALED VS. BASS-REFLEX — Side-by-side cross-section comparison
// ============================================================================
function SealedVsReflexSvg({
  uid,
  interaction,
  onBgClick,
}: {
  uid: string;
  interaction: PinInteraction;
  onBgClick: () => void;
}) {
  const active = interaction.activeCallout;

  // Shared cross-section woofer mounted on left baffle wall at (xWall, cy)
  const renderSideWoofer = (xWall: number, cy: number) => (
    <g>
      {/* Through-cut gap in front baffle */}
      <rect x={xWall - 1} y={cy - 34} width="14" height="68" fill={C.paper} />
      {/* Flush-mounted flange */}
      <rect
        x={xWall - 3}
        y={cy - 40}
        width="5"
        height="80"
        rx="1"
        fill={C.cone}
        stroke={C.ink}
        strokeWidth="1"
      />
      {/* Rubber half-roll surround */}
      <path
        d={`M ${xWall + 2} ${cy - 34} Q ${xWall - 4} ${cy - 30}, ${xWall + 2} ${cy - 26}`}
        fill={C.coneDark}
        stroke={C.ink}
        strokeWidth="1"
      />
      <path
        d={`M ${xWall + 2} ${cy + 34} Q ${xWall - 4} ${cy + 30}, ${xWall + 2} ${cy + 26}`}
        fill={C.coneDark}
        stroke={C.ink}
        strokeWidth="1"
      />
      {/* Cone profile sloping inward */}
      <path
        d={`M ${xWall + 2} ${cy - 27} L ${xWall + 22} ${cy - 11} L ${xWall + 22} ${cy + 11} L ${xWall + 2} ${cy + 27}`}
        fill="#343940"
        stroke={C.ink}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Dust cap */}
      <path
        d={`M ${xWall + 22} ${cy - 11} Q ${xWall + 14} ${cy}, ${xWall + 22} ${cy + 11}`}
        fill={C.coneDark}
        stroke={C.ink}
        strokeWidth="1"
      />
      {/* Cast metallic basket arms */}
      <path
        d={`M ${xWall + 3} ${cy - 34} L ${xWall + 28} ${cy - 18} M ${xWall + 3} ${cy + 34} L ${xWall + 28} ${cy + 18}`}
        stroke={C.metal}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Spider */}
      <path
        d={`M ${xWall + 23} ${cy - 16} L ${xWall + 25} ${cy - 10} M ${xWall + 23} ${cy + 16} L ${xWall + 25} ${cy + 10}`}
        stroke="#B5893D"
        strokeWidth="1.3"
      />
      {/* Ferrite magnet & steel pole plate */}
      <rect
        x={xWall + 27}
        y={cy - 19}
        width="18"
        height="38"
        rx="1.5"
        fill={`url(#${uid}-metal-grad)`}
        stroke={C.ink}
        strokeWidth="1.15"
      />
      <rect
        x={xWall + 45}
        y={cy - 15}
        width="4"
        height="30"
        fill={C.metalLight}
        stroke={C.ink}
        strokeWidth="0.9"
      />
    </g>
  );

  // Box geometry constants
  const wall = 11;
  const boxY = 72;
  const boxH = 160;
  const boxW = 164;
  const leftX = 64;
  const rightX = 406;

  return (
    <DraftingSheet
      uid={uid}
      figCode="FIG. 02"
      title="CAJA SELLADA VS. BASS-REFLEX"
      specBadge="SECCIÓN TRANSVERSAL · COMPARATIVA ACÚSTICA"
      onBackgroundClick={onBgClick}
    >
      {/* Center vertical divider */}
      <line
        x1="360"
        y1="46"
        x2="360"
        y2="342"
        stroke={C.frameLine}
        strokeWidth="1"
        strokeDasharray="4 3"
      />

      {/* ================================================================= */}
      {/* LEFT PANEL: SEALED AIRTIGHT ENCLOSURE                             */}
      {/* ================================================================= */}
      <g>
        <text
          x="56"
          y="59"
          fontFamily={FONT_DISPLAY}
          fontSize="10.5"
          fontWeight="700"
          fill={C.ink}
        >
          A · CAJA SELLADA
        </text>
        <text
          x="342"
          y="59"
          textAnchor="end"
          fontFamily={FONT_MONO}
          fontSize="8"
          fill={C.inkMuted}
        >
          HERMÉTICA · −12 dB/OCT
        </text>

        {/* Outer MDF shell (section hatched) */}
        <rect
          x={leftX}
          y={boxY}
          width={boxW}
          height={boxH}
          fill={`url(#${uid}-mdf-hatch)`}
          stroke={C.ink}
          strokeWidth="1.5"
        />
        {/* Inner airtight cavity */}
        <rect
          x={leftX + wall}
          y={boxY + wall}
          width={boxW - 2 * wall}
          height={boxH - 2 * wall}
          fill="#EFECE4"
          stroke={C.ink}
          strokeWidth="1.15"
        />

        {/* PIN 2: Fluffy acoustic damping wool filling rear/bottom of cavity */}
        <g>
          <path
            d={`M ${leftX + 86} ${boxY + 18}
                C ${leftX + 98} ${boxY + 12}, ${leftX + 122} ${boxY + 12}, ${leftX + 140} ${boxY + 18}
                C ${leftX + 150} ${boxY + 26}, ${leftX + 150} ${boxY + 52}, ${leftX + 146} ${boxY + 74}
                C ${leftX + 151} ${boxY + 98}, ${leftX + 150} ${boxY + 132}, ${leftX + 140} ${boxY + 144}
                C ${leftX + 114} ${boxY + 148}, ${leftX + 54} ${boxY + 148}, ${leftX + 22} ${boxY + 142}
                C ${leftX + 16} ${boxY + 134}, ${leftX + 22} ${boxY + 118}, ${leftX + 40} ${boxY + 118}
                C ${leftX + 68} ${boxY + 118}, ${leftX + 82} ${boxY + 108}, ${leftX + 86} ${boxY + 86}
                C ${leftX + 82} ${boxY + 58}, ${leftX + 74} ${boxY + 30}, ${leftX + 86} ${boxY + 18} Z`}
            fill={C.polyfill}
            fillOpacity={0.92}
            stroke={active === 2 ? C.copper : C.polyfillStroke}
            strokeWidth={active === 2 ? 1.8 : 1.1}
          />
          {/* Soft fibrous wool curls */}
          {[
            [leftX + 104, boxY + 38, 12],
            [leftX + 124, boxY + 62, 14],
            [leftX + 106, boxY + 94, 13],
            [leftX + 128, boxY + 118, 11],
            [leftX + 78, boxY + 132, 14],
            [leftX + 44, boxY + 131, 10],
          ].map(([cx, cy, r], i) => (
            <path
              key={i}
              d={`M ${(cx - r * 0.6).toFixed(1)} ${cy} Q ${cx} ${(cy - r * 0.55).toFixed(1)}, ${(cx + r * 0.6).toFixed(1)} ${cy}`}
              fill="none"
              stroke={C.polyfillStroke}
              strokeWidth="1"
              strokeLinecap="round"
            />
          ))}
        </g>

        {/* PIN 1: Internal bidirectional spring-pressure curves (air spring) */}
        <g opacity={active === 1 ? 1 : 0.88}>
          {[22, 34, 46].map((r, idx) => (
            <path
              key={idx}
              d={`M ${(leftX + 62 + r * 0.45).toFixed(1)} ${(boxY + 56 - r * 0.4).toFixed(1)} Q ${(leftX + 74 + r * 0.65).toFixed(1)} ${boxY + 76}, ${(leftX + 62 + r * 0.45).toFixed(1)} ${(boxY + 96 + r * 0.4).toFixed(1)}`}
              fill="none"
              stroke={active === 1 ? C.copper : C.blue}
              strokeWidth={active === 1 ? 1.6 : 1.2}
              strokeDasharray={idx === 2 ? '3 2.5' : undefined}
              opacity={1 - idx * 0.22}
            />
          ))}
          {/* Bidirectional pneumatic compression arrow */}
          <line
            x1={leftX + 72}
            y1={boxY + 76}
            x2={leftX + 112}
            y2={boxY + 76}
            stroke={active === 1 ? C.copper : C.blue}
            strokeWidth={active === 1 ? 1.8 : 1.3}
            markerStart={active === 1 ? `url(#${uid}-arr-copper)` : `url(#${uid}-arr-blue)`}
            markerEnd={active === 1 ? `url(#${uid}-arr-copper)` : `url(#${uid}-arr-blue)`}
          />
          {/* Mini coil-spring glyph in center of air cavity */}
          <path
            d={`M ${leftX + 82} ${boxY + 62} l 4 -4 l 4 8 l 4 -8 l 4 8 l 4 -4`}
            fill="none"
            stroke={active === 1 ? C.copper : C.blue}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>

        {/* Forward radiation ticks from woofer */}
        {[-18, 0, 18].map((dy, i) => (
          <path
            key={i}
            d={`M ${leftX - 10} ${boxY + 76 + dy} L ${leftX - 24} ${boxY + 76 + dy * 1.25}`}
            stroke={C.inkSoft}
            strokeWidth="1"
            strokeDasharray="2.5 2"
            markerEnd={`url(#${uid}-arr-ink)`}
            opacity="0.6"
          />
        ))}

        {/* Woofer cross-section */}
        {renderSideWoofer(leftX, boxY + 76)}

        {/* Mini frequency response curve — Sealed (gentle 12 dB/oct rolloff) */}
        <g transform="translate(56, 250)">
          <rect
            x="0"
            y="0"
            width="232"
            height="86"
            rx="4"
            fill="#FFFFFF"
            fillOpacity={0.82}
            stroke={C.frameLine}
            strokeWidth="0.9"
          />
          <text x="10" y="14" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.inkMuted}>
            RESPUESTA EN GRAVES (dB)
          </text>
          {/* Reference grid lines (0 dB, -3 dB, -12 dB) */}
          <line x1="28" y1="26" x2="220" y2="26" stroke={C.gridMajor} strokeWidth="0.8" />
          <line
            x1="28"
            y1="36"
            x2="220"
            y2="36"
            stroke={C.blue}
            strokeWidth="0.7"
            strokeDasharray="2.5 2"
            opacity="0.65"
          />
          <line x1="28" y1="68" x2="220" y2="68" stroke={C.inkMuted} strokeWidth="0.85" />
          <line x1="28" y1="20" x2="28" y2="68" stroke={C.inkMuted} strokeWidth="0.85" />

          <text x="24" y="29" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            0
          </text>
          <text x="24" y="39" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.blue}>
            −3
          </text>
          <text x="24" y="69" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            −18
          </text>

          {/* Smooth gentle -12 dB/oct sealed curve */}
          <path
            d="M 32 64 C 54 55, 78 44, 106 34 C 130 27, 160 26, 218 26"
            fill="none"
            stroke={active === 1 ? C.copper : C.blue}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* F3 dot */}
          <circle cx="99" cy="36" r="2.8" fill={C.blue} />
          <text x="103" y="48" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.blue}>
            caída suave −12 dB/oct
          </text>
          {/* X-axis frequency ticks */}
          <text x="40" y="79" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            30 Hz
          </text>
          <text x="106" y="79" textAnchor="middle" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            65 Hz
          </text>
          <text x="196" y="79" textAnchor="middle" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            200 Hz
          </text>
        </g>
      </g>

      {/* ================================================================= */}
      {/* RIGHT PANEL: BASS-REFLEX VENTED ENCLOSURE                         */}
      {/* ================================================================= */}
      <g>
        <text
          x="396"
          y="59"
          fontFamily={FONT_DISPLAY}
          fontSize="10.5"
          fontWeight="700"
          fill={C.ink}
        >
          B · BASS-REFLEX
        </text>
        <text
          x="698"
          y="59"
          textAnchor="end"
          fontFamily={FONT_MONO}
          fontSize="8"
          fill={C.blue}
        >
          RESONADOR Fb · −24 dB/OCT
        </text>

        {/* Outer MDF shell (section hatched) */}
        <rect
          x={rightX}
          y={boxY}
          width={boxW}
          height={boxH}
          fill={`url(#${uid}-mdf-hatch)`}
          stroke={C.ink}
          strokeWidth="1.5"
        />
        {/* Inner vented cavity */}
        <rect
          x={rightX + wall}
          y={boxY + wall}
          width={boxW - 2 * wall}
          height={boxH - 2 * wall}
          fill="#EFECE4"
          stroke={C.ink}
          strokeWidth="1.15"
        />

        {/* Subtle bottom wall polyfill only (kept clear of port mouth!) */}
        <path
          d={`M ${rightX + 22} ${boxY + 130}
              Q ${rightX + 54} ${boxY + 122}, ${rightX + 86} ${boxY + 129}
              Q ${rightX + 120} ${boxY + 122}, ${rightX + 146} ${boxY + 130}
              L ${rightX + 146} ${boxY + 147}
              L ${rightX + 22} ${boxY + 147} Z`}
          fill={C.polyfill}
          fillOpacity={0.86}
          stroke={C.polyfillStroke}
          strokeWidth="0.9"
        />

        {/* PIN 4: Internal clearance zone >= 1xD directly ahead of inner port mouth */}
        <g>
          <rect
            x={rightX + 68}
            y={boxY + 35}
            width="28"
            height="34"
            rx="2"
            fill={`url(#${uid}-blue-hatch)`}
            stroke={active === 4 ? C.copper : C.blue}
            strokeWidth={active === 4 ? 1.8 : 1.05}
            strokeDasharray="3 2"
          />
          {/* >= 1xD blueprint dimension arrows cleanly ABOVE the clearance zone */}
          <line
            x1={rightX + 68}
            y1={boxY + 29}
            x2={rightX + 96}
            y2={boxY + 29}
            stroke={active === 4 ? C.copper : C.blue}
            strokeWidth="1.1"
            markerStart={active === 4 ? `url(#${uid}-arr-copper)` : `url(#${uid}-arr-blue)`}
            markerEnd={active === 4 ? `url(#${uid}-arr-copper)` : `url(#${uid}-arr-blue)`}
          />
          <text
            x={rightX + 82}
            y={boxY + 23}
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8.5"
            fontWeight="700"
            fill={active === 4 ? C.copper : C.blue}
            stroke="#EFECE4"
            strokeWidth="2.5"
            paintOrder="stroke"
          >
            ≥ 1×D
          </text>
        </g>

        {/* PIN 3: Rear bass-reflex port tube (x = rightX+96 .. rightX+166, y = boxY+40..boxY+64, D=24) */}
        <g>
          {/* Opening through back wall */}
          <rect x={rightX + boxW - wall - 1} y={boxY + 40} width={wall + 4} height="24" fill="#E3EDF7" />
          {/* Tube bore interior */}
          <rect
            x={rightX + 96}
            y={boxY + 40}
            width="72"
            height="24"
            fill="#DCE7F3"
          />
          {/* Tube upper & lower PVC/ABS walls with slight flare */}
          <path
            d={`M ${rightX + 94} ${boxY + 36} Q ${rightX + 98} ${boxY + 40}, ${rightX + 104} ${boxY + 40} L ${rightX + 162} ${boxY + 40} Q ${rightX + 166} ${boxY + 40}, ${rightX + 168} ${boxY + 36}`}
            fill="none"
            stroke={active === 3 ? C.copper : C.cone}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={`M ${rightX + 94} ${boxY + 68} Q ${rightX + 98} ${boxY + 64}, ${rightX + 104} ${boxY + 64} L ${rightX + 162} ${boxY + 64} Q ${rightX + 166} ${boxY + 64}, ${rightX + 168} ${boxY + 68}`}
            fill="none"
            stroke={active === 3 ? C.copper : C.cone}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Inner diameter D tick inside port */}
          <line
            x1={rightX + 140}
            y1={boxY + 42}
            x2={rightX + 140}
            y2={boxY + 62}
            stroke={C.inkSoft}
            strokeWidth="0.75"
          />
          <text
            x={rightX + 145}
            y={boxY + 55}
            fontFamily={FONT_MONO}
            fontSize="7.5"
            fontWeight="700"
            fill={C.inkSoft}
          >
            D
          </text>

          {/* Animated-look blue Helmholtz airflow streamlines */}
          <path
            d={`M ${rightX + 58} ${boxY + 104} C ${rightX + 76} ${boxY + 104}, ${rightX + 74} ${boxY + 52}, ${rightX + 104} ${boxY + 52} L ${rightX + 188} ${boxY + 52}`}
            fill="none"
            stroke={C.blue}
            strokeWidth="1.75"
            strokeDasharray="6 3.5"
            markerEnd={`url(#${uid}-arr-blue)`}
          />
          <path
            d={`M ${rightX + 66} ${boxY + 118} C ${rightX + 90} ${boxY + 116}, ${rightX + 86} ${boxY + 58}, ${rightX + 110} ${boxY + 58} L ${rightX + 182} ${boxY + 58}`}
            fill="none"
            stroke={C.blueLight}
            strokeWidth="1.15"
            strokeDasharray="4 3"
            markerEnd={`url(#${uid}-arr-blue)`}
          />
          <path
            d={`M ${rightX + 76} ${boxY + 44} C ${rightX + 92} ${boxY + 45}, ${rightX + 98} ${boxY + 46}, ${rightX + 182} ${boxY + 46}`}
            fill="none"
            stroke={C.blueLight}
            strokeWidth="1.15"
            strokeDasharray="4 3"
            markerEnd={`url(#${uid}-arr-blue)`}
          />
        </g>

        {/* Woofer cross-section (placed lower-mid so port clears cleanly above) */}
        {renderSideWoofer(rightX, boxY + 96)}

        {/* Mini frequency response curve — Bass-Reflex (deeper to Fb, steeper -24 dB/oct) */}
        <g transform="translate(396, 250)">
          <rect
            x="0"
            y="0"
            width="232"
            height="86"
            rx="4"
            fill="#FFFFFF"
            fillOpacity={0.82}
            stroke={C.frameLine}
            strokeWidth="0.9"
          />
          <text x="10" y="14" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.inkMuted}>
            RESPUESTA EN GRAVES (dB)
          </text>
          {/* Reference grid */}
          <line x1="28" y1="26" x2="220" y2="26" stroke={C.gridMajor} strokeWidth="0.8" />
          <line
            x1="28"
            y1="36"
            x2="220"
            y2="36"
            stroke={C.blue}
            strokeWidth="0.7"
            strokeDasharray="2.5 2"
            opacity="0.65"
          />
          <line x1="28" y1="68" x2="220" y2="68" stroke={C.inkMuted} strokeWidth="0.85" />
          <line x1="28" y1="20" x2="28" y2="68" stroke={C.inkMuted} strokeWidth="0.85" />

          <text x="24" y="29" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            0
          </text>
          <text x="24" y="39" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.blue}>
            −3
          </text>
          <text x="24" y="69" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            −18
          </text>

          {/* Ghosted sealed curve for visual comparison */}
          <path
            d="M 32 64 C 54 55, 78 44, 106 34 C 130 27, 160 26, 218 26"
            fill="none"
            stroke={C.inkMuted}
            strokeWidth="1.05"
            strokeDasharray="3 2.5"
            opacity="0.55"
          />

          {/* Fb tuning vertical dashed guide */}
          <line
            x1="74"
            y1="21"
            x2="74"
            y2="68"
            stroke={C.copper}
            strokeWidth="1"
            strokeDasharray="2.5 2"
          />
          <rect x="65" y="15" width="18" height="10" rx="2" fill={C.copper} />
          <text
            x="74"
            y="22.5"
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="7"
            fontWeight="700"
            fill="#FFFFFF"
          >
            Fb
          </text>

          {/* Extended bass-reflex curve + steeper -24 dB/oct rolloff below Fb */}
          <path
            d="M 46 67 C 56 54, 64 42, 74 33 C 86 25, 114 26, 218 26"
            fill="none"
            stroke={active === 3 ? C.copper : C.blue}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="74" cy="33" r="2.8" fill={C.copper} />
          <text x="82" y="54" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.copperDark}>
            +extensión · −24 dB/oct
          </text>

          {/* X-axis ticks */}
          <text x="40" y="79" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            30 Hz
          </text>
          <text x="106" y="79" textAnchor="middle" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            65 Hz
          </text>
          <text x="196" y="79" textAnchor="middle" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
            200 Hz
          </text>
        </g>
      </g>

      {/* ================================================================= */}
      {/* INTERACTIVE CALLOUT PINS (1..4)                                   */}
      {/* ================================================================= */}
      <CalloutPin
        {...interaction}
        num={1}
        px={282}
        py={114}
        elbow={[244, 114]}
        tx={leftX + 104}
        ty={boxY + 72}
        label="RESORTE"
        labelSide="right"
        ariaLabel="Caja sellada: aire interno actúa como resorte"
      />
      <CalloutPin
        {...interaction}
        num={2}
        px={282}
        py={188}
        elbow={[242, 188]}
        tx={leftX + 132}
        ty={boxY + 124}
        label="GUATA"
        labelSide="right"
        ariaLabel="Material absorbente interno"
      />
      <CalloutPin
        {...interaction}
        num={3}
        px={626}
        py={124}
        elbow={[596, 124]}
        tx={rightX + 158}
        ty={boxY + 52}
        label="TUBO Fb"
        labelSide="right"
        ariaLabel="Tubo sintonizado Helmholtz Fb"
      />
      <CalloutPin
        {...interaction}
        num={4}
        px={626}
        py={196}
        elbow={[552, 196]}
        tx={rightX + 86}
        ty={boxY + 67}
        label="≥ 1×D"
        labelSide="right"
        ariaLabel="Despeje interno mínimo igual o mayor a 1 diámetro"
      />
    </DraftingSheet>
  );
}

// ============================================================================
// 3. BAFFLE STEP & EDGE DIFFRACTION — Top-down + front-3/4 radiation diagram
// ============================================================================
function BaffleStepDiffractionSvg({
  uid,
  interaction,
  onBgClick,
}: {
  uid: string;
  interaction: PinInteraction;
  onBgClick: () => void;
}) {
  const active = interaction.activeCallout;

  // Acoustic center on front baffle (top-down view, front baffle facing UP)
  const cx = 242;
  const baffleY = 178;
  const cabW = 112;
  const cabD = 104;
  const ch = 12; // 45-deg front corner chamfer
  const xL = cx - cabW / 2;
  const xR = cx + cabW / 2;
  const yBack = baffleY + cabD;

  // Front-3/4 miniature chamfer detail projector (upper-right inset)
  const p34 = makeProjector({
    ox: 594,
    oy: 109,
    scale: 0.37,
    cx: 60,
    cy: 75,
    cz: 55,
    ux: [0.84, 0.28],
    uy: [0, -1],
    uz: [-0.62, 0.36],
  });

  return (
    <DraftingSheet
      uid={uid}
      figCode="FIG. 03"
      title="BAFFLE STEP Y DIFRACCIÓN DE BORDES"
      specBadge="RADIACIÓN 4π / 2π · VISTA SUPERIOR + 3/4"
      onBackgroundClick={onBgClick}
      extraDefs={
        <>
          <clipPath id={`${uid}-topdown-clip`}>
            <rect x="22" y="44" width="448" height="298" rx="4" />
          </clipPath>
          <radialGradient id={`${uid}-blue-wash`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={C.blue} stopOpacity="0.12" />
            <stop offset="68%" stopColor={C.blue} stopOpacity="0.06" />
            <stop offset="100%" stopColor={C.blue} stopOpacity="0.0" />
          </radialGradient>
          <radialGradient id={`${uid}-copper-wash`} cx="50%" cy="100%" r="90%">
            <stop offset="0%" stopColor={C.copper} stopOpacity="0.18" />
            <stop offset="72%" stopColor={C.copper} stopOpacity="0.06" />
            <stop offset="100%" stopColor={C.copper} stopOpacity="0.0" />
          </radialGradient>
        </>
      }
    >
      {/* ================================================================= */}
      {/* LEFT STAGE: TOP-DOWN ACOUSTIC RADIATION DIAGRAM                   */}
      {/* ================================================================= */}
      <g clipPath={`url(#${uid}-topdown-clip)`}>
        {/* Translucent 360° bass wave radial wash */}
        <circle cx={cx} cy={baffleY + 12} r="158" fill={`url(#${uid}-blue-wash)`} />

        {/* PIN 1: Wide concentric translucent blue 360° bass waves (4π = -6 dB) */}
        {[66, 94, 122, 148].map((r, idx) => (
          <circle
            key={r}
            cx={cx}
            cy={baffleY + 12}
            r={r}
            fill="none"
            stroke={C.blue}
            strokeWidth={active === 1 ? 2.1 : 1.4}
            strokeOpacity={active === 1 ? 0.85 - idx * 0.14 : 0.62 - idx * 0.11}
            strokeDasharray={idx % 2 === 1 ? '7 4' : undefined}
          />
        ))}

        {/* Wrap-around curved arrows showing bass waves bending behind cabinet */}
        <path
          d={`M ${cx - 118} ${baffleY + 16} A 118 118 0 0 0 ${cx - 34} ${baffleY + 126}`}
          fill="none"
          stroke={C.blue}
          strokeWidth="1.5"
          markerEnd={`url(#${uid}-arr-blue)`}
          opacity="0.85"
        />
        <path
          d={`M ${cx + 118} ${baffleY + 16} A 118 118 0 0 1 ${cx + 34} ${baffleY + 126}`}
          fill="none"
          stroke={C.blue}
          strokeWidth="1.5"
          markerEnd={`url(#${uid}-arr-blue)`}
          opacity="0.85"
        />

        {/* Horizontal 2π / 4π baffle reference plane */}
        <line
          x1="34"
          y1={baffleY}
          x2="458"
          y2={baffleY}
          stroke={C.inkMuted}
          strokeWidth="0.9"
          strokeDasharray="4 3"
          opacity="0.7"
        />
        <text
          x="36"
          y={baffleY - 5}
          fontFamily={FONT_MONO}
          fontSize="7.5"
          fontWeight="600"
          fill={C.copperDark}
          stroke={C.paper}
          strokeWidth="3"
          paintOrder="stroke"
        >
          2π HEMISFERIO (0 dB)
        </text>
        <text
          x="36"
          y={baffleY + 12}
          fontFamily={FONT_MONO}
          fontSize="7.5"
          fontWeight="600"
          fill={C.blue}
          stroke={C.paper}
          strokeWidth="3"
          paintOrder="stroke"
        >
          4π ESPACIO COMPLETO (−6 dB)
        </text>

        {/* PIN 2: Tighter copper 180° hemispherical forward arcs (mid/high = 0 dB) */}
        <path
          d={`M ${cx - 108} ${baffleY} A 108 108 0 0 1 ${cx + 108} ${baffleY} Z`}
          fill={`url(#${uid}-copper-wash)`}
        />
        {[28, 48, 68, 88, 108].map((r, idx) => (
          <path
            key={r}
            d={`M ${cx - r} ${baffleY} A ${r} ${r} 0 0 1 ${cx + r} ${baffleY}`}
            fill="none"
            stroke={C.copper}
            strokeWidth={active === 2 ? 2.2 : 1.5}
            strokeOpacity={active === 2 ? 0.95 - idx * 0.12 : 0.85 - idx * 0.12}
          />
        ))}
        {/* Forward directivity arrow */}
        <line
          x1={cx}
          y1={baffleY - 12}
          x2={cx}
          y2={baffleY - 122}
          stroke={C.copper}
          strokeWidth="1.5"
          markerEnd={`url(#${uid}-arr-copper)`}
        />

        {/* PIN 3: Secondary edge-diffraction wavelets at both chamfered front corners */}
        {[
          { ex: xL + 4, ey: baffleY + 4, sign: -1 },
          { ex: xR - 4, ey: baffleY + 4, sign: 1 },
        ].map(({ ex, ey, sign }, idx) => (
          <g key={idx}>
            {[14, 24, 34].map((r, j) => (
              <path
                key={r}
                d={`M ${ex - sign * 4} ${ey - r} A ${r} ${r} 0 0 ${sign > 0 ? 1 : 0} ${ex + sign * r} ${ey + 6}`}
                fill="none"
                stroke={C.copper}
                strokeWidth={active === 3 ? 1.65 : 1.05}
                strokeDasharray="2.5 2.5"
                strokeOpacity={active === 3 ? 0.95 - j * 0.2 : 0.72 - j * 0.18}
              />
            ))}
          </g>
        ))}

        {/* MDF CABINET — Top-down view with 45° chamfered front corners */}
        <g>
          {/* Subtle drop shadow */}
          <polygon
            points={`${xL + ch + 3},${baffleY + 3} ${xR - ch + 3},${baffleY + 3} ${xR + 3},${baffleY + ch + 3} ${xR + 3},${yBack + 3} ${xL + 3},${yBack + 3} ${xL + 3},${baffleY + ch + 3}`}
            fill={C.ink}
            fillOpacity={0.08}
          />
          {/* Main MDF cabinet body */}
          <polygon
            points={`${xL + ch},${baffleY} ${xR - ch},${baffleY} ${xR},${baffleY + ch} ${xR},${yBack} ${xL},${yBack} ${xL},${baffleY + ch}`}
            fill={C.mdfLight}
            stroke={C.ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Inner 18mm wall outline hint (dashed) */}
          <rect
            x={xL + 11}
            y={baffleY + 11}
            width={cabW - 22}
            height={cabD - 22}
            fill={C.mdfTop}
            fillOpacity={0.45}
            stroke={C.mdfShadow}
            strokeWidth="0.9"
            strokeDasharray="3.5 2.5"
          />
          {/* Highlighted 45° chamfer corner bevels */}
          <line
            x1={xL + ch}
            y1={baffleY}
            x2={xL}
            y2={baffleY + ch}
            stroke={active === 3 ? C.copper : C.copperDark}
            strokeWidth={active === 3 ? 3.2 : 2.3}
            strokeLinecap="round"
          />
          <line
            x1={xR - ch}
            y1={baffleY}
            x2={xR}
            y2={baffleY + ch}
            stroke={active === 3 ? C.copper : C.copperDark}
            strokeWidth={active === 3 ? 3.2 : 2.3}
            strokeLinecap="round"
          />
          {/* Ghosted 90° sharp corner reference on right side to illustrate chamfer benefit */}
          <path
            d={`M ${xR - ch} ${baffleY} L ${xR} ${baffleY} L ${xR} ${baffleY + ch}`}
            fill="none"
            stroke={C.inkMuted}
            strokeWidth="0.85"
            strokeDasharray="2 2"
          />

          {/* Centered driver mounted flush in front baffle (top-down profile) */}
          <rect
            x={cx - 28}
            y={baffleY - 2.5}
            width="56"
            height="5"
            rx="1"
            fill={C.cone}
            stroke={C.ink}
            strokeWidth="1"
          />
          <path
            d={`M ${cx - 22} ${baffleY + 2.5} L ${cx - 10} ${baffleY + 18} L ${cx + 10} ${baffleY + 18} L ${cx + 22} ${baffleY + 2.5}`}
            fill="#343940"
            stroke={C.ink}
            strokeWidth="1.05"
          />
          <rect
            x={cx - 14}
            y={baffleY + 18}
            width="28"
            height="14"
            rx="1.5"
            fill={`url(#${uid}-metal-grad)`}
            stroke={C.ink}
            strokeWidth="1"
          />

          {/* Cabinet center label */}
          <text
            x={cx}
            y={yBack - 30}
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8"
            fontWeight="600"
            fill={C.inkSoft}
          >
            CAJA MDF
          </text>
          <text
            x={cx}
            y={yBack - 19}
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="7.5"
            fill={C.inkMuted}
          >
            CHAFLÁN 45°
          </text>

          {/* Blueprint width dimension W */}
          <line
            x1={xL}
            y1={yBack + 13}
            x2={xR}
            y2={yBack + 13}
            stroke={C.blue}
            strokeWidth="1.15"
            markerStart={`url(#${uid}-arr-blue)`}
            markerEnd={`url(#${uid}-arr-blue)`}
          />
          <line x1={xL} y1={yBack + 3} x2={xL} y2={yBack + 17} stroke={C.blue} strokeWidth="0.75" />
          <line x1={xR} y1={yBack + 3} x2={xR} y2={yBack + 17} stroke={C.blue} strokeWidth="0.75" />
          <rect x={cx - 16} y={yBack + 7} width="32" height="12" rx="2" fill={C.paper} />
          <text
            x={cx}
            y={yBack + 16}
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8.5"
            fontWeight="700"
            fill={C.blue}
          >
            W
          </text>
        </g>

        {/* Frequency band callout chips on wave zones */}
        <text
          x={cx + 66}
          y="76"
          fontFamily={FONT_MONO}
          fontSize="8"
          fontWeight="600"
          fill={C.copperDark}
          stroke={C.paper}
          strokeWidth="3"
          paintOrder="stroke"
        >
          λ &lt; W (180°)
        </text>
        <text
          x="130"
          y="328"
          textAnchor="middle"
          fontFamily={FONT_MONO}
          fontSize="8"
          fontWeight="600"
          fill={C.blue}
          stroke={C.paper}
          strokeWidth="3"
          paintOrder="stroke"
        >
          λ &gt; W (360° OMNIDIRECCIONAL)
        </text>
      </g>

      {/* ================================================================= */}
      {/* RIGHT COLUMN: FRONT-3/4 CHAMFER MINI-VIEW + BAFFLE STEP GRAPH     */}
      {/* ================================================================= */}
      <line
        x1="478"
        y1="46"
        x2="478"
        y2="342"
        stroke={C.frameLine}
        strokeWidth="1"
        strokeDasharray="4 3"
      />

      {/* Top-right: Front-3/4 Chamfered Cabinet Miniature */}
      <g>
        <rect
          x="488"
          y="48"
          width="212"
          height="126"
          rx="4"
          fill="#FFFFFF"
          fillOpacity={0.78}
          stroke={active === 3 ? C.copper : C.frameLine}
          strokeWidth={active === 3 ? 1.5 : 0.9}
        />
        <text
          x="498"
          y="62"
          fontFamily={FONT_MONO}
          fontSize="8"
          fontWeight="600"
          fill={C.inkSoft}
        >
          VISTA 3/4 · BORDE BISELADO
        </text>

        {/* Mini 3/4 cabinet with visible beveled front vertical strip */}
        {(() => {
          const topFace = p34.ptsStr([
            [14, 150, 110],
            [106, 150, 110],
            [120, 150, 96],
            [120, 150, 0],
            [0, 150, 0],
            [0, 150, 96],
          ]);
          const rightSide = p34.ptsStr([
            [120, 0, 96],
            [120, 0, 0],
            [120, 150, 0],
            [120, 150, 96],
          ]);
          const chamferStrip = p34.ptsStr([
            [106, 0, 110],
            [120, 0, 96],
            [120, 150, 96],
            [106, 150, 110],
          ]);
          const leftChamfer = p34.ptsStr([
            [0, 0, 96],
            [14, 0, 110],
            [14, 150, 110],
            [0, 150, 96],
          ]);
          const frontFace = p34.ptsStr([
            [14, 0, 110],
            [106, 0, 110],
            [106, 150, 110],
            [14, 150, 110],
          ]);
          return (
            <g>
              <polygon points={topFace} fill={C.mdfTop} stroke={C.ink} strokeWidth="1.05" />
              <polygon points={rightSide} fill={C.mdfMid} stroke={C.ink} strokeWidth="1.05" />
              <polygon
                points={chamferStrip}
                fill={active === 3 ? '#E69F7D' : '#DEC39E'}
                stroke={C.copper}
                strokeWidth={active === 3 ? 1.8 : 1.25}
              />
              <polygon
                points={leftChamfer}
                fill={active === 3 ? '#E69F7D' : '#E3CEAD'}
                stroke={C.copper}
                strokeWidth={active === 3 ? 1.6 : 1.1}
              />
              <polygon points={frontFace} fill={C.mdfLight} stroke={C.ink} strokeWidth="1.15" />
              {/* Tweeter & woofer on 3/4 front face */}
              <path d={p34.circleXY(60, 112, 110.5, 16, 24)} fill={C.cone} stroke={C.ink} strokeWidth="0.9" />
              <path d={p34.circleXY(60, 112, 111, 7, 20)} fill={`url(#${uid}-dome-grad)`} />
              <path d={p34.circleXY(60, 52, 110.5, 28, 28)} fill={C.cone} stroke={C.ink} strokeWidth="1" />
              <path d={p34.circleXY(60, 52, 110, 19, 24)} fill={`url(#${uid}-cone-grad)`} stroke="#4C525A" strokeWidth="0.7" />
              <path d={p34.circleXY(60, 52, 108, 7, 18)} fill={`url(#${uid}-dome-grad)`} />
              {/* Forward radiation arc in 3/4 */}
              <path
                d="M 540 107 A 22 22 0 0 1 552 89"
                fill="none"
                stroke={C.copper}
                strokeWidth="1.1"
                strokeDasharray="2.5 2"
              />
            </g>
          );
        })()}
        <text
          x="594"
          y="166"
          textAnchor="middle"
          fontFamily={FONT_MONO}
          fontSize="7.5"
          fontWeight="600"
          fill={C.copperDark}
        >
          chaflán suaviza difracción
        </text>
      </g>

      {/* Bottom-right: Baffle Step Transfer Curve (f3 ≈ 115 / W) */}
      <g transform="translate(488, 186)">
        <rect
          x="0"
          y="0"
          width="212"
          height="154"
          rx="4"
          fill="#FFFFFF"
          fillOpacity={0.85}
          stroke={active === 4 ? C.copper : C.frameLine}
          strokeWidth={active === 4 ? 1.5 : 0.9}
        />
        <text x="10" y="15" fontFamily={FONT_MONO} fontSize="8" fontWeight="600" fill={C.inkSoft}>
          CURVA BAFFLE STEP
        </text>

        {/* dB guide lines */}
        <line x1="34" y1="42" x2="198" y2="42" stroke={C.copper} strokeWidth="0.75" strokeDasharray="3 2" opacity="0.65" />
        <line x1="34" y1="74" x2="198" y2="74" stroke={C.inkMuted} strokeWidth="0.7" strokeDasharray="2.5 2.5" opacity="0.6" />
        <line x1="34" y1="106" x2="198" y2="106" stroke={C.blue} strokeWidth="0.75" strokeDasharray="3 2" opacity="0.65" />
        {/* Axes */}
        <line x1="34" y1="28" x2="34" y2="124" stroke={C.inkMuted} strokeWidth="0.9" />
        <line x1="34" y1="124" x2="198" y2="124" stroke={C.inkMuted} strokeWidth="0.9" />

        <text x="29" y="45" textAnchor="end" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.copperDark}>
          0 dB
        </text>
        <text x="29" y="77" textAnchor="end" fontFamily={FONT_MONO} fontSize="7" fill={C.inkMuted}>
          −3
        </text>
        <text x="29" y="109" textAnchor="end" fontFamily={FONT_MONO} fontSize="7.5" fontWeight="600" fill={C.blue}>
          −6 dB
        </text>

        {/* Vertical transition marker at f3 */}
        <line
          x1="112"
          y1="30"
          x2="112"
          y2="124"
          stroke={active === 4 ? C.copper : C.inkSoft}
          strokeWidth={active === 4 ? 1.5 : 1}
          strokeDasharray="3 2"
        />

        {/* Subtle sharp-edge ripple comparison (ghosted) */}
        <path
          d="M 118 68 C 134 36, 146 31, 158 46 C 170 54, 182 37, 196 43"
          fill="none"
          stroke={C.inkMuted}
          strokeWidth="0.95"
          strokeDasharray="2.5 2"
          opacity="0.55"
        />

        {/* Smooth S-curve baffle step transition */}
        <path
          d="M 38 106 L 64 105 C 88 104, 98 92, 112 74 C 126 56, 138 43, 162 42 L 196 42"
          fill="none"
          stroke={C.ink}
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Transition point f3 dot */}
        <circle
          cx="112"
          cy="74"
          r={active === 4 ? 5 : 3.8}
          fill={C.copper}
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />

        {/* Formula badge */}
        <rect
          x="64"
          y="130"
          width="98"
          height="16"
          rx="3"
          fill={active === 4 ? C.copper : C.blue}
        />
        <text
          x="113"
          y="141"
          textAnchor="middle"
          fontFamily={FONT_MONO}
          fontSize="8.5"
          fontWeight="600"
          fill="#FFFFFF"
        >
          f3 ≈ 115 / W
        </text>

        {/* Region labels */}
        <text x="40" y="99" fontFamily={FONT_MONO} fontSize="7" fontWeight="600" fill={C.blue}>
          4π
        </text>
        <text x="148" y="36" fontFamily={FONT_MONO} fontSize="7" fontWeight="600" fill={C.copperDark}>
          2π
        </text>
      </g>

      {/* ================================================================= */}
      {/* INTERACTIVE CALLOUT PINS (1..4)                                   */}
      {/* ================================================================= */}
      <CalloutPin
        {...interaction}
        num={1}
        px={82}
        py={272}
        elbow={[118, 272]}
        tx={148}
        ty={254}
        label="360°"
        labelSide="top"
        ariaLabel="Ondas graves omnidireccionales 360 grados"
      />
      <CalloutPin
        {...interaction}
        num={2}
        px={96}
        py={96}
        elbow={[144, 96]}
        tx={188}
        ty={114}
        label="180°"
        labelSide="top"
        ariaLabel="Ondas medias y agudas hemisféricas 180 grados"
      />
      <CalloutPin
        {...interaction}
        num={3}
        px={422}
        py={118}
        elbow={[364, 118]}
        tx={xR - 5}
        ty={baffleY + 5}
        label="CHAFLÁN"
        labelSide="top"
        ariaLabel="Difracción en bordes y beneficio del chaflán"
      />
      <CalloutPin
        {...interaction}
        num={4}
        px={674}
        py={208}
        elbow={[636, 208]}
        tx={600}
        ty={260}
        ariaLabel="Frecuencia de transición baffle step f3 aproximada a 115 sobre W"
      />
    </DraftingSheet>
  );
}

// ============================================================================
// 4. WOODWORKING BUTT-JOINT & FLUSH MOUNT — Exploded 6 panels + Rabbet detail
// ============================================================================
function WoodworkingButtJointSvg({
  uid,
  interaction,
  onBgClick,
}: {
  uid: string;
  interaction: PinInteraction;
  onBgClick: () => void;
}) {
  const active = interaction.activeCallout;

  // Virtual cabinet dims (mm scaled): W=104, H=162, D=124, t=13
  // Explicit BaffleLab 'butt-front-back-cap' convention:
  //   Front/Back: W × H
  //   Top/Bottom: W × (D - 2t)
  //   Left/Right: (H - 2t) × (D - 2t)
  const W = 104;
  const H = 162;
  const D = 124;
  const t = 13;

  // Hexagonal star explosion projection so every single one of the 6 panels
  // sits cleanly in its own clock sector (12, 2, 4, 6, 8, 10)
  const proj = makeProjector({
    ox: 234,
    oy: 196,
    scale: 0.62,
    cx: W / 2,
    cy: H / 2,
    cz: D / 2,
    ux: [0.88, 0.25],
    uy: [0, -1],
    uz: [-0.66, 0.44],
  });

  const exZ = 66;
  const exX = 66;
  const exYTop = 52;
  const exYBot = 48;

  const renderPanelBox = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    highlighted: boolean
  ) => {
    const f = projectBox(proj, x0, x1, y0, y1, z0, z1);
    const stroke = highlighted ? C.copper : C.ink;
    const sw = highlighted ? 1.65 : 1.05;
    return (
      <g>
        {/* Visible 3 outer faces in (+X, +Y, +Z) camera octant */}
        <polygon points={f.right} fill={C.mdfMid} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <polygon points={f.top} fill={C.mdfTop} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <polygon points={f.front} fill={C.mdfLight} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      </g>
    );
  };

  // Alignment ray helper
  const alignRay = (a: Pt3, b: Pt3, key: string) => {
    const pA = proj.pt(a[0], a[1], a[2]);
    const pB = proj.pt(b[0], b[1], b[2]);
    return (
      <line
        key={key}
        x1={pA[0]}
        y1={pA[1]}
        x2={pB[0]}
        y2={pB[1]}
        stroke={C.blue}
        strokeWidth="0.9"
        strokeDasharray="3.5 2.5"
        opacity="0.72"
      />
    );
  };

  // Panel anchor coordinates for dimension tags & callouts (offset cleanly into open drafting paper)
  const backLabelRaw = proj.pt(W, H, -exZ + t / 2);
  const backLabel: Pt2 = [backLabelRaw[0] + 24, backLabelRaw[1] - 4];
  const topLabelRaw = proj.pt(W / 2, H + exYTop, D / 2);
  const topLabel: Pt2 = [topLabelRaw[0] + 4, topLabelRaw[1] - 33];
  const botLabelRaw = proj.pt(W / 2, -exYBot, D / 2);
  const botLabel: Pt2 = [botLabelRaw[0] + 20, botLabelRaw[1] + 30];
  const leftLabelRaw = proj.pt(-exX, H - t, D / 2);
  const leftLabel: Pt2 = [leftLabelRaw[0] - 26, leftLabelRaw[1] - 14];
  const rightLabelRaw = proj.pt(W + exX, t, D / 2);
  const rightLabel: Pt2 = [rightLabelRaw[0] + 32, rightLabelRaw[1] + 14];
  const frontLabelRaw = proj.pt(W / 2, 0, D + exZ);
  const frontLabel: Pt2 = [frontLabelRaw[0] - 10, frontLabelRaw[1] + 20];

  const frontPinTarget = proj.pt(18, 44, D + exZ);
  const topPinTarget = proj.pt(26, H + exYTop - t / 2, D - t - 16);
  const rightPinTarget = proj.pt(W + exX, 74, D / 2);

  // Right-side magnified cross-section geometry (flush mount rabbet, 18 mm MDF)
  const csX0 = 502;
  const csX1 = 656;
  const slabTop = 172;
  const slabBot = 240; // 68px represents 18 mm
  const recL = 526;
  const recR = 632;
  const recY = 189; // 17px represents recessDepthMm (~4.5 mm)
  const cutL = 546;
  const cutR = 612;

  return (
    <DraftingSheet
      uid={uid}
      figCode="FIG. 04"
      title="ENSAMBLE A TOPE Y FRESADO FLUSH MOUNT"
      specBadge="DESPIECE 6 PANELES · CORTE MDF 18 MM"
      onBackgroundClick={onBgClick}
    >
      {/* ================================================================= */}
      {/* LEFT 65%: EXPLODED ISOMETRIC VIEW OF THE 6 PANELS                 */}
      {/* ================================================================= */}
      <g>
        {/* 1. TRASERA (W × H) — furthest back (-Z) */}
        {renderPanelBox(0, W, 0, H, -exZ, t - exZ, active === 1)}
        {/* Port & terminal cutouts on Trasera */}
        <path
          d={proj.circleXY(W / 2, H * 0.72, t - exZ + 0.5, 13, 24)}
          fill={C.paper}
          stroke={C.ink}
          strokeWidth="0.9"
        />
        <path
          d={proj.circleXY(W / 2, H * 0.28, t - exZ + 0.5, 15, 24)}
          fill={C.paper}
          stroke={C.ink}
          strokeWidth="0.9"
        />

        {/* Back alignment dashed rays (Trasera -> assembled core) */}
        {[
          alignRay([0, H, t - exZ], [0, H, t], 'b-tl'),
          alignRay([W, H, t - exZ], [W, H, t], 'b-tr'),
          alignRay([W, 0, t - exZ], [W, 0, t], 'b-br'),
        ]}

        {/* 2. BASE INFERIOR (W × (D - 2t)) — exploded down (-Y) */}
        {renderPanelBox(0, W, -exYBot, t - exYBot, t, D - t, active === 2)}
        {[
          alignRay([0, t - exYBot, D - t], [0, t, D - t], 'bot-fl'),
          alignRay([W, t - exYBot, D - t], [W, t, D - t], 'bot-fr'),
          alignRay([W, t - exYBot, t], [W, t, t], 'bot-br'),
        ]}

        {/* 3. LATERAL IZQUIERDO ((H - 2t) × (D - 2t)) — exploded left (-X) */}
        {renderPanelBox(-exX, t - exX, t, H - t, t, D - t, active === 3)}
        {[
          alignRay([t - exX, H - t, t], [t, H - t, t], 'l-tb'),
          alignRay([t - exX, H - t, D - t], [t, H - t, D - t], 'l-tf'),
          alignRay([t - exX, t, D - t], [t, t, D - t], 'l-bf'),
        ]}

        {/* Subtle ghosted core wire box showing where all 6 panels mate */}
        <polygon
          points={proj.ptsStr([
            [0, t, t],
            [W, t, t],
            [W, H - t, t],
            [0, H - t, t],
          ])}
          fill="none"
          stroke={C.blue}
          strokeWidth="0.65"
          strokeDasharray="2 2.5"
          opacity="0.45"
        />

        {/* 4. LATERAL DERECHO ((H - 2t) × (D - 2t)) — exploded right (+X) */}
        {[
          alignRay([W - t, H - t, t], [W - t + exX, H - t, t], 'r-tb'),
          alignRay([W - t, H - t, D - t], [W - t + exX, H - t, D - t], 'r-tf'),
          alignRay([W - t, t, D - t], [W - t + exX, t, D - t], 'r-bf'),
        ]}
        {renderPanelBox(W - t + exX, W + exX, t, H - t, t, D - t, active === 3)}

        {/* 5. TAPA SUPERIOR (W × (D - 2t)) — exploded up (+Y) */}
        {[
          alignRay([0, H - t, D - t], [0, H - t + exYTop, D - t], 'top-fl'),
          alignRay([W, H - t, D - t], [W, H - t + exYTop, D - t], 'top-fr'),
          alignRay([W, H - t, t], [W, H - t + exYTop, t], 'top-br'),
        ]}
        {renderPanelBox(0, W, H - t + exYTop, H + exYTop, t, D - t, active === 2)}

        {/* 6. FRENTE / BAFLE (W × H) — exploded forward (+Z) */}
        {[
          alignRay([0, H, D - t], [0, H, D - t + exZ], 'f-tl'),
          alignRay([W, H, D - t], [W, H, D - t + exZ], 'f-tr'),
          alignRay([W, 0, D - t], [W, 0, D - t + exZ], 'f-br'),
        ]}
        {renderPanelBox(0, W, 0, H, D - t + exZ, D + exZ, active === 1)}

        {/* Circular through-cuts + copper dashed flush-mount recess rings on Frente */}
        {[
          { cy: H * 0.74, rCut: 16, rRec: 22 },
          { cy: H * 0.34, rCut: 26, rRec: 33 },
        ].map(({ cy, rCut, rRec }, idx) => (
          <g key={idx}>
            {/* Copper dashed recess ring */}
            <path
              d={proj.circleXY(W / 2, cy, D + exZ + 0.5, rRec, 32)}
              fill="none"
              stroke={C.copper}
              strokeWidth={active === 4 ? 1.8 : 1.25}
              strokeDasharray="3.2 2.2"
            />
            {/* Inner MDF wall edge of through-cut */}
            <path
              d={proj.circleXY(W / 2, cy, D - t + exZ + 2, rCut, 28)}
              fill={C.mdfShadow}
              stroke="none"
            />
            {/* Circular through-cut */}
            <path
              d={proj.circleXY(W / 2, cy, D + exZ + 0.5, rCut, 32)}
              fill={C.paper}
              stroke={C.ink}
              strokeWidth="1.15"
            />
            {/* Center crosshair */}
            {(() => {
              const cc = proj.pt(W / 2, cy, D + exZ + 0.5);
              return (
                <g stroke={C.blue} strokeWidth="0.75" opacity="0.8">
                  <line x1={cc[0] - 4} y1={cc[1]} x2={cc[0] + 4} y2={cc[1]} />
                  <line x1={cc[0]} y1={cc[1] - 4} x2={cc[0]} y2={cc[1] + 4} />
                </g>
              );
            })()}
          </g>
        ))}

        {/* Crisp dimension labels for all 6 panels */}
        {[
          { p: topLabel, line1: 'Tapa', line2: 'W × (D−2t)', hl: active === 2 },
          { p: botLabel, line1: 'Base', line2: 'W × (D−2t)', hl: active === 2 },
          { p: backLabel, line1: 'Trasera', line2: 'W × H', hl: active === 1 },
          { p: frontLabel, line1: 'Frente', line2: 'W × H', hl: active === 1 },
          { p: leftLabel, line1: 'Lat. izq.', line2: '(H−2t)×(D−2t)', hl: active === 3 },
          { p: rightLabel, line1: 'Lat. der.', line2: '(H−2t)×(D−2t)', hl: active === 3 },
        ].map(({ p, line1, line2, hl }, i) => (
          <g key={i}>
            <text
              x={p[0]}
              y={p[1] - 2}
              textAnchor="middle"
              fontFamily={FONT_DISPLAY}
              fontSize="8.5"
              fontWeight="700"
              fill={hl ? C.copperDark : C.ink}
              stroke={C.paper}
              strokeWidth="3"
              paintOrder="stroke"
            >
              {line1}
            </text>
            <text
              x={p[0]}
              y={p[1] + 8}
              textAnchor="middle"
              fontFamily={FONT_MONO}
              fontSize="7.5"
              fontWeight="600"
              fill={hl ? C.copper : C.blue}
              stroke={C.paper}
              strokeWidth="3"
              paintOrder="stroke"
            >
              {line2}
            </text>
          </g>
        ))}
      </g>

      {/* ================================================================= */}
      {/* VERTICAL DIVIDER                                                  */}
      {/* ================================================================= */}
      <line
        x1="468"
        y1="46"
        x2="468"
        y2="342"
        stroke={C.frameLine}
        strokeWidth="1"
        strokeDasharray="4 3"
      />

      {/* ================================================================= */}
      {/* RIGHT 35%: MAGNIFIED CROSS-SECTION OF FLUSH-MOUNT RABBET          */}
      {/* ================================================================= */}
      <g>
        <text
          x="482"
          y="59"
          fontFamily={FONT_DISPLAY}
          fontSize="10"
          fontWeight="700"
          fill={C.ink}
        >
          DETALLE FRESADO (FLUSH)
        </text>
        <text
          x="482"
          y="71"
          fontFamily={FONT_MONO}
          fontSize="7.8"
          fill={C.inkMuted}
        >
          SECCIÓN BAFLE MDF 18 MM · ESC. AMPLIADA
        </text>

        {/* Flush outer plane reference dashed line (0.0 mm step) */}
        <line
          x1="484"
          y1={slabTop}
          x2="696"
          y2={slabTop}
          stroke={C.copper}
          strokeWidth="0.85"
          strokeDasharray="3.5 2.5"
          opacity="0.7"
        />
        <text
          x="484"
          y={slabTop - 5}
          fontFamily={FONT_MONO}
          fontSize="7"
          fontWeight="600"
          fill={C.copperDark}
        >
          AL RAS
        </text>

        {/* Left stepped MDF wall section */}
        <polygon
          points={`${csX0},${slabTop} ${recL},${slabTop} ${recL},${recY} ${cutL},${recY} ${cutL},${slabBot} ${csX0},${slabBot}`}
          fill={`url(#${uid}-mdf-hatch)`}
          stroke={C.ink}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        {/* Right stepped MDF wall section */}
        <polygon
          points={`${recR},${slabTop} ${csX1},${slabTop} ${csX1},${slabBot} ${cutR},${slabBot} ${cutR},${recY} ${recR},${recY}`}
          fill={`url(#${uid}-mdf-hatch)`}
          stroke={C.ink}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />

        {/* Copper highlight overlay on the stepped rabbet pockets */}
        <rect
          x={recL}
          y={slabTop}
          width={cutL - recL}
          height={recY - slabTop}
          fill={`url(#${uid}-copper-hatch)`}
        />
        <rect
          x={cutR}
          y={slabTop}
          width={recR - cutR}
          height={recY - slabTop}
          fill={`url(#${uid}-copper-hatch)`}
        />
        {/* Bold copper L-stepped rabbet profile */}
        <path
          d={`M ${recL} ${slabTop} L ${recL} ${recY} L ${cutL} ${recY}`}
          fill="none"
          stroke={C.copper}
          strokeWidth={active === 4 ? 2.6 : 2.0}
          strokeLinejoin="round"
        />
        <path
          d={`M ${recR} ${slabTop} L ${recR} ${recY} L ${cutR} ${recY}`}
          fill="none"
          stroke={C.copper}
          strokeWidth={active === 4 ? 2.6 : 2.0}
          strokeLinejoin="round"
        />

        {/* DRIVER FLANGE SEATED FLUSH INSIDE THE STEPPED RABBET */}
        <g>
          {/* Thin sealing gasket under flange */}
          <rect x={recL + 2} y={recY - 2.5} width={cutL - recL - 2} height="2.5" fill={C.inkMuted} />
          <rect x={cutR} y={recY - 2.5} width={recR - cutR - 2} height="2.5" fill={C.inkMuted} />

          {/* Left & Right flush driver flange rim (top sits flush at y = slabTop!) */}
          <rect
            x={recL + 1.5}
            y={slabTop}
            width={cutL - recL + 1}
            height={recY - slabTop - 2.5}
            rx="1"
            fill={C.cone}
            stroke={C.ink}
            strokeWidth="1.05"
          />
          <rect
            x={cutR - 2.5}
            y={slabTop}
            width={recR - cutR + 1}
            height={recY - slabTop - 2.5}
            rx="1"
            fill={C.cone}
            stroke={C.ink}
            strokeWidth="1.05"
          />
          {/* Flange top specular line */}
          <line x1={recL + 3} y1={slabTop + 2} x2={cutL} y2={slabTop + 2} stroke="#5F6670" strokeWidth="1" />
          <line x1={cutR} y1={slabTop + 2} x2={recR - 3} y2={slabTop + 2} stroke="#5F6670" strokeWidth="1" />

          {/* Countersunk mounting screws gripping into MDF */}
          {[recL + 11, recR - 11].map((sx, idx) => (
            <g key={idx}>
              <polygon
                points={`${sx - 3.5},${slabTop} ${sx + 3.5},${slabTop} ${sx + 1.5},${slabTop + 4} ${sx - 1.5},${slabTop + 4}`}
                fill={C.metalLight}
                stroke={C.ink}
                strokeWidth="0.65"
              />
              <line x1={sx} y1={slabTop + 4} x2={sx} y2={recY + 18} stroke={C.inkSoft} strokeWidth="1.4" />
              <line
                x1={sx}
                y1={recY + 3}
                x2={sx}
                y2={recY + 17}
                stroke={C.ink}
                strokeWidth="2.4"
                strokeDasharray="1.3 1.7"
              />
            </g>
          ))}

          {/* Rubber half-roll surround */}
          <path
            d={`M ${cutL + 2} ${slabTop + 6} Q ${cutL + 7} ${slabTop - 3}, ${cutL + 12} ${slabTop + 7}`}
            fill={C.coneDark}
            stroke={C.ink}
            strokeWidth="1"
          />
          <path
            d={`M ${cutR - 2} ${slabTop + 6} Q ${cutR - 7} ${slabTop - 3}, ${cutR - 12} ${slabTop + 7}`}
            fill={C.coneDark}
            stroke={C.ink}
            strokeWidth="1"
          />

          {/* Driver cone descending cleanly through cutoutDiaMm */}
          <path
            d={`M ${cutL + 11} ${slabTop + 7} L ${cutL + 22} ${slabBot - 15} L ${cutR - 22} ${slabBot - 15} L ${cutR - 11} ${slabTop + 7}`}
            fill="none"
            stroke={C.cone}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Dust cap */}
          <path
            d={`M ${cutL + 22} ${slabBot - 15} Q ${(cutL + cutR) / 2} ${slabBot - 25}, ${cutR - 22} ${slabBot - 15}`}
            fill={C.cone}
            stroke={C.ink}
            strokeWidth="1"
          />
          {/* Basket legs descending into through-cut */}
          <path
            d={`M ${cutL + 3} ${recY - 2} L ${cutL + 15} ${slabBot + 10} M ${cutR - 3} ${recY - 2} L ${cutR - 15} ${slabBot + 10}`}
            stroke={C.metal}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* DIMENSION 1 (TOP): recessDiaMm (copper) */}
        <g>
          <line x1={recL} y1="126" x2={recL} y2={slabTop - 2} stroke={C.copper} strokeWidth="0.75" strokeDasharray="2.5 2" />
          <line x1={recR} y1="126" x2={recR} y2={slabTop - 2} stroke={C.copper} strokeWidth="0.75" strokeDasharray="2.5 2" />
          <line
            x1={recL + 2}
            y1="132"
            x2={recR - 2}
            y2="132"
            stroke={C.copper}
            strokeWidth="1.2"
            markerStart={`url(#${uid}-arr-copper)`}
            markerEnd={`url(#${uid}-arr-copper)`}
          />
          <rect x="546" y="117" width="66" height="12" rx="2" fill={C.paper} />
          <text
            x="579"
            y="126"
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8.5"
            fontWeight="700"
            fill={C.copper}
          >
            recessDiaMm
          </text>
        </g>

        {/* DIMENSION 2 (RIGHT): recessDepthMm (copper) */}
        <g>
          <line x1={recR + 2} y1={recY} x2="672" y2={recY} stroke={C.copper} strokeWidth="0.75" strokeDasharray="2.5 2" />
          <line
            x1="666"
            y1={slabTop + 1}
            x2="666"
            y2={recY - 1}
            stroke={C.copper}
            strokeWidth="1.2"
          />
          <line x1="662" y1={slabTop} x2="670" y2={slabTop} stroke={C.copper} strokeWidth="0.9" />
          <line x1="662" y1={recY} x2="670" y2={recY} stroke={C.copper} strokeWidth="0.9" />
          <text
            x="673"
            y={slabTop + 8}
            fontFamily={FONT_MONO}
            fontSize="7.2"
            fontWeight="700"
            fill={C.copper}
          >
            recess
          </text>
          <text
            x="673"
            y={slabTop + 17}
            fontFamily={FONT_MONO}
            fontSize="7.2"
            fontWeight="700"
            fill={C.copper}
          >
            Depth
          </text>
          <text
            x="673"
            y={slabTop + 26}
            fontFamily={FONT_MONO}
            fontSize="7.2"
            fontWeight="600"
            fill={C.copperDark}
          >
            Mm
          </text>
        </g>

        {/* DIMENSION 3 (LEFT): 18 mm MDF thickness (blue) */}
        <g>
          <line
            x1="491"
            y1={slabTop + 2}
            x2="491"
            y2={slabBot - 2}
            stroke={C.blue}
            strokeWidth="1.15"
            markerStart={`url(#${uid}-arr-blue)`}
            markerEnd={`url(#${uid}-arr-blue)`}
          />
          <line x1="487" y1={slabTop} x2="500" y2={slabTop} stroke={C.blue} strokeWidth="0.75" />
          <line x1="487" y1={slabBot} x2="500" y2={slabBot} stroke={C.blue} strokeWidth="0.75" />
          <text
            x="485"
            y={(slabTop + slabBot) / 2}
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8"
            fontWeight="700"
            fill={C.blue}
            transform={`rotate(-90 485 ${(slabTop + slabBot) / 2})`}
          >
            18 mm
          </text>
        </g>

        {/* DIMENSION 4 (BOTTOM): cutoutDiaMm (blue) */}
        <g>
          <line x1={cutL} y1={slabBot + 2} x2={cutL} y2="294" stroke={C.blue} strokeWidth="0.75" strokeDasharray="2.5 2" />
          <line x1={cutR} y1={slabBot + 2} x2={cutR} y2="294" stroke={C.blue} strokeWidth="0.75" strokeDasharray="2.5 2" />
          <line
            x1={cutL + 2}
            y1="286"
            x2={cutR - 2}
            y2="286"
            stroke={C.blue}
            strokeWidth="1.2"
            markerStart={`url(#${uid}-arr-blue)`}
            markerEnd={`url(#${uid}-arr-blue)`}
          />
          <rect x="546" y="290" width="66" height="12" rx="2" fill={C.paper} />
          <text
            x="579"
            y="299"
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="8.5"
            fontWeight="700"
            fill={C.blue}
          >
            cutoutDiaMm
          </text>
          <text
            x="579"
            y="314"
            textAnchor="middle"
            fontFamily={FONT_MONO}
            fontSize="7.5"
            fill={C.inkMuted}
          >
            corte pasante (interior)
          </text>
        </g>
      </g>

      {/* ================================================================= */}
      {/* INTERACTIVE CALLOUT PINS (1..4)                                   */}
      {/* ================================================================= */}
      <CalloutPin
        {...interaction}
        num={1}
        px={60}
        py={282}
        elbow={[110, 282]}
        tx={frontPinTarget[0]}
        ty={frontPinTarget[1]}
        label="W×H"
        labelSide="top"
        ariaLabel="Frente y Trasera cubren todos los cantos con medida W por H"
      />
      <CalloutPin
        {...interaction}
        num={2}
        px={104}
        py={76}
        elbow={[164, 76]}
        tx={topPinTarget[0]}
        ty={topPinTarget[1]}
        label="TAPA / BASE"
        labelSide="left"
        ariaLabel="Tapa y Base cubren los laterales con medida W por D menos 2t"
      />
      <CalloutPin
        {...interaction}
        num={3}
        px={422}
        py={256}
        elbow={[388, 256]}
        tx={rightPinTarget[0]}
        ty={rightPinTarget[1]}
        label="EMBUTIDOS"
        labelSide="bottom"
        ariaLabel="Laterales embutidos entre frente, trasera, tapa y base"
      />
      <CalloutPin
        {...interaction}
        num={4}
        px={674}
        py={100}
        elbow={[644, 100]}
        tx={recR - 2}
        ty={slabTop + 9}
        ariaLabel="Corte pasante frente a rebaje fresado flush mount"
      />
    </DraftingSheet>
  );
}

// ============================================================================
// Main Exported Component
// ============================================================================
export function VisualIllustration({
  id,
  activeCallout = null,
  onSelectCallout,
}: VisualIllustrationProps): React.JSX.Element {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const lockedRef = useRef<number | null>(null);

  // Keep lockedRef aligned if parent changes activeCallout externally
  if (activeCallout === null) {
    lockedRef.current = null;
  }

  const interaction: PinInteraction = {
    activeCallout,
    onPinEnter: (num) => {
      onSelectCallout?.(num);
    },
    onPinLeave: (num) => {
      if (lockedRef.current === num) return;
      onSelectCallout?.(lockedRef.current);
    },
    onPinClick: (num) => {
      if (lockedRef.current === num) {
        lockedRef.current = null;
        onSelectCallout?.(null);
      } else {
        lockedRef.current = num;
        onSelectCallout?.(num);
      }
    },
  };

  const handleBgClick = () => {
    if (lockedRef.current !== null || activeCallout !== null) {
      lockedRef.current = null;
      onSelectCallout?.(null);
    }
  };

  switch (id) {
    case 'enclosure-anatomy':
      return (
        <EnclosureAnatomySvg
          uid={uid}
          interaction={interaction}
          onBgClick={handleBgClick}
        />
      );
    case 'sealed-vs-reflex':
      return (
        <SealedVsReflexSvg
          uid={uid}
          interaction={interaction}
          onBgClick={handleBgClick}
        />
      );
    case 'baffle-step-diffraction':
      return (
        <BaffleStepDiffractionSvg
          uid={uid}
          interaction={interaction}
          onBgClick={handleBgClick}
        />
      );
    case 'woodworking-butt-joint':
      return (
        <WoodworkingButtJointSvg
          uid={uid}
          interaction={interaction}
          onBgClick={handleBgClick}
        />
      );
  }
}
