import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMonitor525Reflex, createMonitor525Sealed } from '../domain/project/presets.ts';
import { generateCutList } from '../domain/fabrication/cutList.ts';
import { serializeProject, STORAGE_KEY } from '../domain/project/serialization.ts';
import { generateCutListCsv } from '../export/csv/exportCutListCsv.ts';
import {
  deleteProject,
  getActiveProjectId,
  getProject,
  initRepository,
  listProjects,
  saveProject,
} from '../persistence/projectRepository.ts';

function makeMemoryLocalStorage(options?: { throwQuotaOnSetKey?: string }) {
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (options?.throwQuotaOnSetKey && k.includes(options.throwQuotaOnSetKey)) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  return { mock, store };
}

describe('Woodshop CSV cut-order export', () => {
  it('starts with UTF-8 BOM, matches generateCutList values, and includes +25% summary', () => {
    const project = createMonitor525Reflex();
    const cutList = generateCutList(project);
    const csv = generateCutListCsv(project);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const firstItem = cutList.items[0];
    expect(csv).toContain(
      `${firstItem.piece},${firstItem.quantity},${firstItem.widthMm.toFixed(1)},${firstItem.heightMm.toFixed(1)},${firstItem.thicknessMm.toFixed(1)},${firstItem.areaM2.toFixed(4)}`
    );
    const totalQty = cutList.items.reduce((s, it) => s + it.quantity, 0);
    expect(csv).toContain(`Total piezas,${totalQty}`);
    expect(csv).toContain(`Area neta total (m2),${cutList.totalAreaM2.toFixed(4)}`);
    expect(csv).toContain(
      `Estimacion compra con +25% merma/sierra (m2),${(cutList.totalAreaM2 * 1.25).toFixed(4)}`
    );
  });

  it('escapes commas, quotes, and newlines per RFC-4180', () => {
    const project = createMonitor525Reflex();
    project.name = 'Monitor "Estudio", A/B\nRev 2';
    project.components[0].label = 'Tweeter, "Seda" 1"';
    const csv = generateCutListCsv(project);

    expect(csv).toContain('Proyecto,"Monitor ""Estudio"", A/B\nRev 2"');
    expect(csv).toContain('Tweeter, ""Seda"" 1""');
  });
});

describe('Project repository (localStorage fallback)', () => {
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    const { mock } = makeMemoryLocalStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mock,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
    }
  });

  it('saves, lists sorted by updatedAt desc, retrieves, and deletes projects', async () => {
    const p1 = createMonitor525Reflex();
    p1.name = 'Proyecto Uno';
    const p2 = createMonitor525Sealed();
    p2.name = 'Proyecto Dos';

    const saved1 = await saveProject('p-1', p1);
    await new Promise((r) => setTimeout(r, 15));
    const saved2 = await saveProject('p-2', p2);

    const list = await listProjects();
    expect(list.map((m) => m.id)).toEqual(['p-2', 'p-1']);
    expect(saved2.updatedAt).toBeGreaterThanOrEqual(saved1.updatedAt);

    const loaded = await getProject('p-1');
    expect(loaded?.name).toBe('Proyecto Uno');

    await deleteProject('p-1');
    expect((await listProjects()).map((m) => m.id)).toEqual(['p-2']);
    expect(await getProject('p-1')).toBeNull();
  });

  it('migrates legacy STORAGE_KEY idempotently without deleting legacy data', async () => {
    const legacy = createMonitor525Sealed();
    legacy.name = 'Monitor Legado';
    globalThis.localStorage.setItem(STORAGE_KEY, serializeProject(legacy));

    const first = await initRepository();
    expect(first.storageMode).toBe('localstorage-fallback');
    expect(first.migrated).toBe(true);
    expect(first.activeProject?.name).toBe('Monitor Legado');
    expect(first.projects).toHaveLength(1);
    expect(getActiveProjectId()).toBe(first.activeProject?.id);
    // Legacy key preserved safely
    expect(globalThis.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    // Second init must be strictly idempotent (no duplicates)
    const second = await initRepository();
    expect(second.migrated).toBe(false);
    expect(second.projects).toHaveLength(1);
    expect(second.activeProject?.name).toBe('Monitor Legado');
  });

  it('surfaces clear Spanish error on QuotaExceededError', async () => {
    const { mock } = makeMemoryLocalStorage({ throwQuotaOnSetKey: 'repo.projects' });
    Object.defineProperty(globalThis, 'localStorage', {
      value: mock,
      configurable: true,
      writable: true,
    });
    const project = createMonitor525Reflex();
    await expect(saveProject('p-full', project)).rejects.toThrow(
      /Sin espacio en almacenamiento local \(IndexedDB\)/
    );
  });
});
