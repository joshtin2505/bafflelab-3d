import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CabinetSpec } from '../../domain/project/types';
import { MM } from './CabinetPanelsMesh';

interface DimensionGuides3DProps {
  cabinet: CabinetSpec;
  visible: boolean;
}

const noopRaycast = () => {};

function DimensionLineSegments({ positions }: { positions: number[] }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  return (
    <lineSegments geometry={geo} raycast={noopRaycast}>
      <lineBasicMaterial color="#1D5B9B" transparent opacity={0.72} />
    </lineSegments>
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function DimensionBadgeSprite({
  text,
  position,
}: {
  text: string;
  position: [number, number, number];
}) {
  const { texture, scaleX, scaleY } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const dpr = 2;
    const fontSize = 18 * dpr;
    const padX = 12 * dpr;
    const padY = 6 * dpr;
    const font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

    let textW = 100 * dpr;
    if (ctx) {
      ctx.font = font;
      textW = Math.ceil(ctx.measureText(text).width);
    }

    const w = textW + padX * 2;
    const h = fontSize + padY * 2;
    canvas.width = w;
    canvas.height = h;

    if (ctx) {
      const border = 1.5 * dpr;
      drawRoundedRect(ctx, border, border, w - border * 2, h - border * 2, 7 * dpr);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#DCDAD3';
      ctx.lineWidth = border;
      ctx.stroke();

      ctx.font = font;
      ctx.fillStyle = '#181A1B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    const worldHeight = 0.24;
    return {
      texture: tex,
      scaleX: worldHeight * (w / h),
      scaleY: worldHeight,
    };
  }, [text]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite
      position={position}
      scale={[scaleX, scaleY, 1]}
      renderOrder={10}
      raycast={noopRaycast}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        sizeAttenuation
      />
    </sprite>
  );
}

function DimensionGuides3DInner({ cabinet, visible }: DimensionGuides3DProps) {
  const { widthMm, heightMm, depthMm } = cabinet;

  const { positions, hw, hh, hd, off } = useMemo(() => {
    const w = widthMm * MM;
    const h = heightMm * MM;
    const d = depthMm * MM;
    const halfW = w / 2;
    const halfH = h / 2;
    const halfD = d / 2;
    const offset = 0.28;
    const tick = 0.08;

    return {
      hw: halfW,
      hh: halfH,
      hd: halfD,
      off: offset,
      positions: [
        // Width line (front bottom)
        -halfW, -halfH - offset, halfD + offset,
        halfW, -halfH - offset, halfD + offset,
        -halfW, -halfH - offset - tick, halfD + offset,
        -halfW, -halfH - offset + tick, halfD + offset,
        halfW, -halfH - offset - tick, halfD + offset,
        halfW, -halfH - offset + tick, halfD + offset,

        // Height line (front right)
        halfW + offset, -halfH, halfD + offset,
        halfW + offset, halfH, halfD + offset,
        halfW + offset - tick, -halfH, halfD + offset,
        halfW + offset + tick, -halfH, halfD + offset,
        halfW + offset - tick, halfH, halfD + offset,
        halfW + offset + tick, halfH, halfD + offset,

        // Depth line (right bottom)
        halfW + offset, -halfH - offset, -halfD,
        halfW + offset, -halfH - offset, halfD,
        halfW + offset, -halfH - offset - tick, -halfD,
        halfW + offset, -halfH - offset + tick, -halfD,
        halfW + offset, -halfH - offset - tick, halfD,
        halfW + offset, -halfH - offset + tick, halfD,
      ],
    };
  }, [widthMm, heightMm, depthMm]);

  if (!visible) return null;

  return (
    <group name="dimension-guides-3d">
      <DimensionLineSegments positions={positions} />

      <DimensionBadgeSprite
        text={`W ${widthMm} mm`}
        position={[0, -hh - off - 0.14, hd + off]}
      />

      <DimensionBadgeSprite
        text={`H ${heightMm} mm`}
        position={[hw + off + 0.36, 0, hd + off]}
      />

      <DimensionBadgeSprite
        text={`D ${depthMm} mm`}
        position={[hw + off + 0.34, -hh - off - 0.12, 0]}
      />
    </group>
  );
}

export const DimensionGuides3D = memo(
  DimensionGuides3DInner,
  (prev, next) =>
    prev.visible === next.visible &&
    prev.cabinet.widthMm === next.cabinet.widthMm &&
    prev.cabinet.heightMm === next.cabinet.heightMm &&
    prev.cabinet.depthMm === next.cabinet.depthMm
);
