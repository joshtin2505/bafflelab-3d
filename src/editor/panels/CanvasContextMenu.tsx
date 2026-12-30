import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  Copy,
  Cpu,
  Disc,
  Frame,
  Plug,
  SlidersHorizontal,
  Trash2,
  Wind,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore.ts';
import { CabinetFace } from '../../domain/project/types.ts';

const FACE_ORDER: CabinetFace[] = ['front', 'back', 'left', 'right', 'top', 'bottom'];

const FACE_SHORT: Record<CabinetFace, string> = {
  front: 'Frente',
  back: 'Trasera',
  left: 'Lat. izq.',
  right: 'Lat. der.',
  top: 'Tapa',
  bottom: 'Base',
};

const FACE_FULL: Record<CabinetFace, string> = {
  front: 'Frente',
  back: 'Trasera',
  left: 'Lateral izq.',
  right: 'Lateral der.',
  top: 'Tapa sup.',
  bottom: 'Base inf.',
};

export const CanvasContextMenu: React.FC = () => {
  const contextMenu = useProjectStore((s) => s.contextMenu);
  const components = useProjectStore((s) => s.project.components);
  const closeContextMenu = useProjectStore((s) => s.closeContextMenu);
  const moveComponentToFace = useProjectStore((s) => s.moveComponentToFace);
  const updateComponent = useProjectStore((s) => s.updateComponent);
  const duplicateComponent = useProjectStore((s) => s.duplicateComponent);
  const removeComponent = useProjectStore((s) => s.removeComponent);
  const selectComponent = useProjectStore((s) => s.selectComponent);
  const setSidebarTab = useProjectStore((s) => s.setSidebarTab);
  const addComponent = useProjectStore((s) => s.addComponent);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!contextMenu) return;
    const el = menuRef.current;
    const w = el?.offsetWidth ?? 232;
    const h = el?.offsetHeight ?? 260;
    const pad = 8;
    const left = Math.max(pad, Math.min(contextMenu.x, window.innerWidth - w - pad));
    const top = Math.max(pad, Math.min(contextMenu.y, window.innerHeight - h - pad));
    setPos({ left, top });
  }, [contextMenu]);

  useEffect(() => {
    if (!contextMenu) return;
    const firstBtn = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
    firstBtn?.focus();

    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeContextMenu();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const curIdx = items.indexOf(document.activeElement as HTMLButtonElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          curIdx === -1
            ? delta > 0
              ? 0
              : items.length - 1
            : (curIdx + delta + items.length) % items.length;
        items[nextIdx].focus();
      }
    };
    const onWheel = () => closeContextMenu();
    const onResize = () => closeContextMenu();

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
    };
  }, [contextMenu, closeContextMenu]);

  if (!contextMenu) return null;

  const targetComp =
    contextMenu.kind === 'component'
      ? components.find((c) => c.id === contextMenu.componentId) ?? null
      : null;

  if (contextMenu.kind === 'component' && !targetComp) {
    return null;
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 w-[236px] bg-panel border border-line rounded-[6px] shadow-[0_8px_24px_rgba(24,26,27,0.14)] py-1.5 text-xs text-ink select-none"
    >
      {contextMenu.kind === 'component' && targetComp ? (
        <>
          <div className="px-3 py-1.5 border-b border-line mb-1">
            <div className="font-semibold text-ink truncate">{targetComp.label}</div>
            <div className="text-[10px] font-mono-num text-ink-muted">
              {targetComp.kind === 'brace'
                ? `Refuerzo ${targetComp.orientation === 'horizontal' ? 'horizontal' : 'vertical'}`
                : `${FACE_FULL[targetComp.face]} · U=${targetComp.uMm.toFixed(0)} V=${targetComp.vMm.toFixed(0)} mm`}
            </div>
          </div>

          {targetComp.kind !== 'brace' && (
            <div className="px-2.5 pb-1.5 border-b border-line mb-1">
              <div className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                Mover a cara
              </div>
              <div className="grid grid-cols-3 gap-1">
                {FACE_ORDER.map((f) => {
                  const active = targetComp.face === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      role="menuitem"
                      onClick={() => moveComponentToFace(targetComp.id, f)}
                      className={`py-1 px-1 rounded-[4px] text-[10.5px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-accent/10 border-accent/40 text-accent font-semibold'
                          : 'bg-paper border-line/80 text-ink hover:bg-subtle hover:border-ink-muted/40'
                      }`}
                    >
                      {FACE_SHORT[f]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (targetComp.kind === 'brace') {
                updateComponent(targetComp.id, { offsetMm: 0 });
              } else {
                updateComponent(targetComp.id, { uMm: 0, vMm: 0 });
              }
              closeContextMenu();
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
          >
            <AlignCenter className="w-3.5 h-3.5 text-ink-muted" />
            <span>
              {targetComp.kind === 'brace' ? 'Centrar (offset 0)' : 'Centrar en su cara (0, 0)'}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => duplicateComponent(targetComp.id)}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-ink-muted" />
            <span>Duplicar pieza</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              selectComponent(targetComp.id);
              setSidebarTab('components');
              closeContextMenu();
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" />
            <span>Abrir en inspector</span>
          </button>

          <div className="my-1 border-t border-line" />

          <button
            type="button"
            role="menuitem"
            onClick={() => removeComponent(targetComp.id)}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-alert hover:bg-[#FFF4EE] cursor-pointer font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Eliminar pieza (Supr)</span>
          </button>
        </>
      ) : contextMenu.kind === 'face' ? (
        <>
          <div className="px-3 py-1.5 border-b border-line mb-1">
            <div className="font-semibold text-ink">
              Añadir en {FACE_FULL[contextMenu.face]}
            </div>
            <div className="text-[10px] font-mono-num text-ink-muted">
              U={contextMenu.uMm.toFixed(0)} · V={contextMenu.vMm.toFixed(0)} mm
            </div>
          </div>

          {(
            [
              { kind: 'woofer', label: '+ Woofer aquí', icon: <Disc className="w-3.5 h-3.5" /> },
              { kind: 'tweeter', label: '+ Tweeter aquí', icon: <Disc className="w-3 h-3" /> },
              { kind: 'port', label: '+ Puerto bass-reflex aquí', icon: <Wind className="w-3.5 h-3.5" /> },
              { kind: 'dspBoard', label: '+ Placa DSP aquí', icon: <Cpu className="w-3.5 h-3.5" /> },
              { kind: 'terminal', label: '+ Bornera aquí', icon: <Plug className="w-3.5 h-3.5" /> },
              { kind: 'brace', label: '+ Refuerzo ventana', icon: <Frame className="w-3.5 h-3.5" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.kind}
              type="button"
              role="menuitem"
              onClick={() =>
                addComponent(
                  item.kind,
                  item.kind === 'brace'
                    ? undefined
                    : { face: contextMenu.face, uMm: contextMenu.uMm, vMm: contextMenu.vMm }
                )
              }
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle cursor-pointer"
            >
              <span className="text-ink-muted">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </>
      ) : null}
    </div>
  );
};
