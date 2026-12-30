import { EnclosureType, SpeakerProject } from '../domain/project/types.ts';
import {
  deserializeProject,
  serializeProject,
  STORAGE_KEY,
} from '../domain/project/serialization.ts';

export const DB_NAME = 'bafflelab-3d';
export const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const ASSETS_STORE = 'assets';
export const ACTIVE_ID_KEY = 'bafflelab-3d.active-id.v1';
const MIGRATED_KEY = 'bafflelab-3d.migrated-v1';
const FALLBACK_PROJECTS_KEY = 'bafflelab-3d.repo.projects.v1';
const MIGRATED_PROJECT_ID = 'migrated-legacy-v1';

export type StorageMode = 'indexeddb' | 'localstorage-fallback';

export interface SavedProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  enclosureType: EnclosureType;
}

export interface SavedProjectRecord {
  id: string;
  name: string;
  updatedAt: number;
  project: SpeakerProject;
}

export interface StoredAssetRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  blob: Blob;
}

export interface InitRepositoryResult {
  storageMode: StorageMode;
  projects: SavedProjectMeta[];
  activeProject: SavedProjectRecord | null;
  migrated: boolean;
  warning: string | null;
}

const QUOTA_ERROR_MESSAGE =
  'Sin espacio en almacenamiento local (IndexedDB). Exporta tus proyectos en JSON o elimina proyectos antiguos.';

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    (typeof e.message === 'string' && /quota/i.test(e.message))
  );
}

function toMeta(record: SavedProjectRecord): SavedProjectMeta {
  return {
    id: record.id,
    name: record.name,
    updatedAt: record.updatedAt,
    widthMm: record.project.cabinet.widthMm,
    heightMm: record.project.cabinet.heightMm,
    depthMm: record.project.cabinet.depthMm,
    enclosureType: record.project.cabinet.enclosureType,
  };
}

function hasLocalStorage(): boolean {
  try {
    return typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null;
  } catch {
    return false;
  }
}

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof globalThis.indexedDB === 'undefined' || globalThis.indexedDB === null) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
          db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(ASSETS_STORE)) {
          db.createObjectStore(ASSETS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;
let activeMode: StorageMode = 'localstorage-fallback';

async function getDb(): Promise<IDBDatabase | null> {
  if (typeof globalThis.indexedDB === 'undefined' || globalThis.indexedDB === null) {
    activeMode = 'localstorage-fallback';
    return null;
  }
  if (!cachedDbPromise) {
    cachedDbPromise = openIndexedDb();
  }
  const db = await cachedDbPromise;
  activeMode = db ? 'indexeddb' : 'localstorage-fallback';
  return db;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Error de operación en IndexedDB.'));
  });
}

function readFallbackMap(): Record<string, SavedProjectRecord> {
  if (!hasLocalStorage()) return {};
  try {
    const raw = globalThis.localStorage.getItem(FALLBACK_PROJECTS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, SavedProjectRecord>;
  } catch {
    return {};
  }
}

function writeFallbackMap(map: Record<string, SavedProjectRecord>): void {
  if (!hasLocalStorage()) {
    throw new Error('Almacenamiento local no disponible en este navegador.');
  }
  try {
    globalThis.localStorage.setItem(FALLBACK_PROJECTS_KEY, JSON.stringify(map));
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error(QUOTA_ERROR_MESSAGE);
    }
    throw err instanceof Error ? err : new Error('No se pudo guardar en almacenamiento local.');
  }
}

export function getActiveProjectId(): string | null {
  if (!hasLocalStorage()) return null;
  try {
    return globalThis.localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string): void {
  if (!hasLocalStorage()) return;
  try {
    globalThis.localStorage.setItem(ACTIVE_ID_KEY, id);
  } catch {
    // Ignore minor metadata write errors
  }
}

export async function listProjects(): Promise<SavedProjectMeta[]> {
  const db = await getDb();
  let records: SavedProjectRecord[] = [];
  if (db) {
    const tx = db.transaction(PROJECTS_STORE, 'readonly');
    const store = tx.objectStore(PROJECTS_STORE);
    const all = await idbRequest(store.getAll());
    records = (all as SavedProjectRecord[]).filter(
      (r) => r && typeof r.id === 'string' && r.project && r.project.cabinet
    );
  } else {
    records = Object.values(readFallbackMap()).filter(
      (r) => r && typeof r.id === 'string' && r.project && r.project.cabinet
    );
  }
  return records.map(toMeta).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<SavedProjectRecord | null> {
  const db = await getDb();
  if (db) {
    const tx = db.transaction(PROJECTS_STORE, 'readonly');
    const store = tx.objectStore(PROJECTS_STORE);
    const rec = (await idbRequest(store.get(id))) as SavedProjectRecord | undefined;
    return rec ?? null;
  }
  const map = readFallbackMap();
  return map[id] ?? null;
}

export async function saveProject(
  id: string,
  project: SpeakerProject
): Promise<SavedProjectRecord> {
  const validated = deserializeProject(serializeProject(project));
  const record: SavedProjectRecord = {
    id,
    name: validated.name,
    updatedAt: Date.now(),
    project: validated,
  };

  const db = await getDb();
  if (db) {
    try {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      const store = tx.objectStore(PROJECTS_STORE);
      await idbRequest(store.put(record));
    } catch (err) {
      if (isQuotaError(err)) {
        throw new Error(QUOTA_ERROR_MESSAGE);
      }
      throw err instanceof Error ? err : new Error('No se pudo guardar el proyecto en IndexedDB.');
    }
  } else {
    const map = readFallbackMap();
    map[id] = record;
    writeFallbackMap(map);
  }

  return record;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDb();
  if (db) {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    await idbRequest(store.delete(id));
    return;
  }
  const map = readFallbackMap();
  delete map[id];
  writeFallbackMap(map);
}

export async function initRepository(): Promise<InitRepositoryResult> {
  const db = await getDb();
  const storageMode: StorageMode = db ? 'indexeddb' : activeMode;
  let warning: string | null =
    storageMode === 'localstorage-fallback'
      ? 'IndexedDB no está disponible; se usa respaldo localStorage (capacidad limitada, sin blobs binarios).'
      : null;

  let projects = await listProjects();
  let migrated = false;

  // Idempotent migration from legacy localStorage single-project key
  if (projects.length === 0 && hasLocalStorage()) {
    try {
      const legacyRaw = globalThis.localStorage.getItem(STORAGE_KEY);
      if (legacyRaw) {
        const legacyProject = deserializeProject(legacyRaw);
        await saveProject(MIGRATED_PROJECT_ID, legacyProject);
        const verified = await getProject(MIGRATED_PROJECT_ID);
        if (verified) {
          setActiveProjectId(MIGRATED_PROJECT_ID);
          try {
            globalThis.localStorage.setItem(MIGRATED_KEY, '1');
          } catch {
            // Non-fatal marker error
          }
          migrated = true;
          projects = await listProjects();
        }
      }
    } catch (err) {
      warning =
        err instanceof Error
          ? `No se pudo migrar el proyecto previo: ${err.message}`
          : 'No se pudo migrar el proyecto previo desde localStorage.';
    }
  }

  let activeProject: SavedProjectRecord | null = null;
  const activeId = getActiveProjectId();
  if (activeId) {
    activeProject = await getProject(activeId);
  }
  if (!activeProject && projects.length > 0) {
    activeProject = await getProject(projects[0].id);
    if (activeProject) {
      setActiveProjectId(activeProject.id);
    }
  }

  return { storageMode, projects, activeProject, migrated, warning };
}

// Asset CRUD (prepared for Fase 2C .GLB / .STL blobs)
export async function saveAsset(record: StoredAssetRecord): Promise<StoredAssetRecord> {
  const db = await getDb();
  if (!db) {
    throw new Error('El guardado de modelos binarios (.GLB/.STL) requiere IndexedDB activo.');
  }
  try {
    const tx = db.transaction(ASSETS_STORE, 'readwrite');
    const store = tx.objectStore(ASSETS_STORE);
    await idbRequest(store.put(record));
    return record;
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error(QUOTA_ERROR_MESSAGE);
    }
    throw err instanceof Error ? err : new Error('No se pudo guardar el recurso binario.');
  }
}

export async function getAsset(id: string): Promise<StoredAssetRecord | null> {
  const db = await getDb();
  if (!db) return null;
  const tx = db.transaction(ASSETS_STORE, 'readonly');
  const store = tx.objectStore(ASSETS_STORE);
  const rec = (await idbRequest(store.get(id))) as StoredAssetRecord | undefined;
  return rec ?? null;
}

export async function listAssets(): Promise<Omit<StoredAssetRecord, 'blob'>[]> {
  const db = await getDb();
  if (!db) return [];
  const tx = db.transaction(ASSETS_STORE, 'readonly');
  const store = tx.objectStore(ASSETS_STORE);
  const all = (await idbRequest(store.getAll())) as StoredAssetRecord[];
  return all
    .map(({ id, name, mimeType, sizeBytes, createdAt }) => ({
      id,
      name,
      mimeType,
      sizeBytes,
      createdAt,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteAsset(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const tx = db.transaction(ASSETS_STORE, 'readwrite');
  const store = tx.objectStore(ASSETS_STORE);
  await idbRequest(store.delete(id));
}
