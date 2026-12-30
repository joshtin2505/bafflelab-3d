import { create } from 'zustand';
import {
  CabinetComponent,
  CabinetFace,
  CabinetSpec,
  CrossoverSettings,
  DriverSpec,
  PortComponent,
  SpeakerProject,
} from '../domain/project/types.ts';
import { getFaceDimensions } from '../domain/geometry/coordinates.ts';
import { createMonitor525Reflex, PROJECT_TEMPLATES } from '../domain/project/presets.ts';
import {
  deleteProject as repoDeleteProject,
  getProject as repoGetProject,
  initRepository,
  listProjects as repoListProjects,
  SavedProjectMeta,
  saveProject as repoSaveProject,
  setActiveProjectId as repoSetActiveProjectId,
  StorageMode,
} from '../persistence/projectRepository.ts';

export type ViewMode = 'solid' | 'xray' | 'exploded' | 'blueprints' | 'glossary';
export type SidebarTab = 'cabinet' | 'components' | 'drivers' | 'acoustics';
export type DockTab = 'bass' | 'crossover' | 'modes' | 'issues';
export type CameraPreset = 'iso' | 'front' | 'back' | 'side' | 'top';
export type ExperienceMode = 'beginner' | 'advanced';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type ContextMenuState =
  | null
  | { x: number; y: number; kind: 'component'; componentId: string }
  | { x: number; y: number; kind: 'face'; face: CabinetFace; uMm: number; vMm: number };

export interface ProvisionalDragState {
  componentId: string;
  uMm: number;
  vMm: number;
}

export interface MissionFlags {
  changedDimensions: boolean;
  editedComponent: boolean;
  viewedBlueprints: boolean;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

let fallbackComponentCounter = 0;

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  fallbackComponentCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${fallbackComponentCounter}`;
}

function generateComponentId(kind: CabinetComponent['kind']): string {
  return generateId(kind);
}

function getComponentHalfExtents(
  comp: CabinetComponent,
  drivers: DriverSpec[]
): { halfW: number; halfH: number } {
  if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
    const d = drivers.find((dr) => dr.id === comp.driverId);
    const r = (d?.outerDiaMm ?? 100) / 2;
    return { halfW: r, halfH: r };
  }
  if (comp.kind === 'port') {
    const r = comp.innerDiaMm / 2 + comp.wallThicknessMm + 6;
    return { halfW: r, halfH: r };
  }
  if (comp.kind === 'terminal') {
    const r = comp.outerDiaMm / 2;
    return { halfW: r, halfH: r };
  }
  if (comp.kind === 'dspBoard') {
    return { halfW: comp.widthMm / 2, halfH: comp.heightMm / 2 };
  }
  return { halfW: 0, halfH: 0 };
}

function clampToFaceSize(
  face: CabinetFace,
  cabinet: CabinetSpec,
  uMm: number,
  vMm: number,
  halfW: number,
  halfH: number
): { uMm: number; vMm: number } {
  const { widthMm, heightMm } = getFaceDimensions(face, cabinet);
  const maxU = Math.max(0, widthMm / 2 - halfW);
  const maxV = Math.max(0, heightMm / 2 - halfH);
  const clamp = (val: number, lim: number) => Math.round(Math.max(-lim, Math.min(lim, val)));
  return { uMm: clamp(uMm, maxU), vMm: clamp(vMm, maxV) };
}

function reconcileSelection(project: SpeakerProject, currentId: string | null): string | null {
  if (currentId && project.components.some((c) => c.id === currentId)) {
    return currentId;
  }
  return project.components[0]?.id ?? null;
}

// Debounced async persistence helper (400 ms)
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistSeq = 0;

function cancelPendingPersist() {
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
}

function schedulePersist(id: string, project: SpeakerProject) {
  cancelPendingPersist();
  const seq = ++persistSeq;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void (async () => {
      try {
        await repoSaveProject(id, project);
        const list = await repoListProjects();
        if (seq === persistSeq) {
          useProjectStore.setState({
            savedProjects: list,
            saveStatus: 'saved',
            storageError: null,
          });
        }
      } catch (err) {
        if (seq === persistSeq) {
          useProjectStore.setState({
            saveStatus: 'error',
            storageError:
              err instanceof Error
                ? err.message
                : 'No se pudo guardar el proyecto en el almacenamiento local.',
          });
        }
      }
    })();
  }, 400);
}

interface ProjectStoreState {
  project: SpeakerProject;
  past: SpeakerProject[];
  future: SpeakerProject[];
  provisionalDrag: ProvisionalDragState | null;
  selectedComponentId: string | null;
  viewMode: ViewMode;
  explodedAmount: number;
  showDimensions3D: boolean;
  showDamping3D: boolean;
  snapEnabled: boolean;
  sidebarTab: SidebarTab;
  sidebarCollapsed: boolean;
  dockTab: DockTab;
  dockCollapsed: boolean;
  cameraRequest: { preset: CameraPreset; seq: number } | null;
  tourActive: boolean;
  tourStepIndex: number;
  glossaryFocusTermId: string | null;
  contextMenu: ContextMenuState;
  experienceMode: ExperienceMode;
  missionOpen: boolean;
  missionFlags: MissionFlags;

  // Multi-project persistence (IndexedDB + fallback)
  activeProjectId: string;
  savedProjects: SavedProjectMeta[];
  storageMode: StorageMode;
  saveStatus: SaveStatus;
  storageError: string | null;
  projectsOpen: boolean;

  // Actions
  setProjectName: (name: string) => void;
  updateCabinet: (patch: Partial<CabinetSpec>) => void;
  updateAcoustics: (patch: Partial<SpeakerProject['acoustics']>) => void;
  updateCrossover: (patch: Partial<CrossoverSettings>) => void;
  updateComponent: (id: string, patch: Record<string, unknown>) => void;
  updateDriver: (id: string, patch: Partial<DriverSpec>) => void;
  addComponent: (
    kind: CabinetComponent['kind'],
    opts?: { face?: CabinetFace; uMm?: number; vMm?: number }
  ) => void;
  duplicateComponent: (id: string) => void;
  moveComponentToFace: (id: string, face: CabinetFace) => void;
  removeComponent: (id: string) => void;
  selectComponent: (id: string | null) => void;
  openContextMenu: (menu: NonNullable<ContextMenuState>) => void;
  closeContextMenu: () => void;

  // Transactional provisional drag (isolated from project/past until commit)
  updateProvisionalDrag: (componentId: string, uMm: number, vMm: number) => void;
  commitProvisionalDrag: () => void;
  cancelProvisionalDrag: () => void;

  // History & templates
  undo: () => void;
  redo: () => void;
  loadTemplate: (templateId: string) => void;
  replaceProject: (project: SpeakerProject) => void;
  applySolvedPortLength: (portId: string, solvedLengthMm: number) => void;

  // Multi-project actions
  hydrateFromRepository: () => Promise<void>;
  openSavedProject: (id: string) => Promise<void>;
  createProjectFromTemplate: (templateId: string) => Promise<void>;
  duplicateSavedProject: (id: string) => Promise<void>;
  deleteSavedProject: (id: string) => Promise<void>;
  setProjectsOpen: (open: boolean) => void;
  clearStorageError: () => void;

  // UI state
  setViewMode: (mode: ViewMode) => void;
  setExplodedAmount: (amount: number) => void;
  setShowDimensions3D: (show: boolean) => void;
  setShowDamping3D: (show: boolean) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setDockTab: (tab: DockTab) => void;
  setDockCollapsed: (collapsed: boolean) => void;
  setExperienceMode: (mode: ExperienceMode) => void;
  setMissionOpen: (open: boolean) => void;
  requestCamera: (preset: CameraPreset) => void;
  startTour: (stepIndex?: number) => void;
  stopTour: () => void;
  setTourStep: (index: number) => void;
  openGlossary: (termId?: string | null) => void;
  navigateToControl: (target: {
    viewMode?: ViewMode;
    sidebarTab?: SidebarTab;
    dockTab?: DockTab;
    openDock?: boolean;
    selectComponentKind?: CabinetComponent['kind'];
  }) => void;
}

const initialProject = createMonitor525Reflex();

function pushHistory(state: ProjectStoreState, next: SpeakerProject) {
  const past = [...state.past, deepClone(state.project)].slice(-50);
  schedulePersist(state.activeProjectId, next);
  return {
    project: next,
    past,
    future: [] as SpeakerProject[],
    provisionalDrag: null,
    contextMenu: null as ContextMenuState,
    saveStatus: 'saving' as SaveStatus,
    storageError: null as string | null,
  };
}

export const useProjectStore = create<ProjectStoreState>((set, get) => ({
  project: initialProject,
  past: [],
  future: [],
  provisionalDrag: null,
  selectedComponentId:
    initialProject.components.find((c) => c.id === 'woofer-1')?.id ??
    initialProject.components[0]?.id ??
    null,
  viewMode: 'xray',
  explodedAmount: 0.65,
  showDimensions3D: true,
  showDamping3D: true,
  snapEnabled: true,
  sidebarTab: 'cabinet',
  sidebarCollapsed: typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  dockTab: 'bass',
  dockCollapsed:
    typeof window !== 'undefined' ? window.innerHeight < 760 || window.innerWidth < 900 : false,
  cameraRequest: null,
  tourActive: false,
  tourStepIndex: 0,
  glossaryFocusTermId: null,
  contextMenu: null,
  experienceMode: 'beginner',
  missionOpen: false,
  missionFlags: {
    changedDimensions: false,
    editedComponent: false,
    viewedBlueprints: false,
  },

  activeProjectId: 'default-project',
  savedProjects: [],
  storageMode: 'indexeddb',
  saveStatus: 'idle',
  storageError: null,
  projectsOpen: false,

  setProjectName: (name) =>
    set((state) => pushHistory(state, { ...state.project, name })),

  updateCabinet: (patch) =>
    set((state) => {
      const next: SpeakerProject = {
        ...state.project,
        cabinet: { ...state.project.cabinet, ...patch },
      };
      const dimChanged =
        patch.widthMm !== undefined ||
        patch.heightMm !== undefined ||
        patch.depthMm !== undefined ||
        patch.thicknessMm !== undefined;
      return {
        ...pushHistory(state, next),
        missionFlags: dimChanged
          ? { ...state.missionFlags, changedDimensions: true }
          : state.missionFlags,
      };
    }),

  updateAcoustics: (patch) =>
    set((state) => {
      const wooferComp = state.project.components.find((c) => c.kind === 'woofer');
      const woofer =
        wooferComp && wooferComp.kind === 'woofer'
          ? state.project.drivers.find((d) => d.id === wooferComp.driverId)
          : undefined;
      const rNom = woofer?.rNomOhm ?? 8;
      const acoustics = { ...state.project.acoustics, ...patch };
      if (patch.referencePowerW !== undefined) {
        acoustics.driveVrms = Number(Math.sqrt(Math.max(0, patch.referencePowerW) * rNom).toFixed(2));
      } else if (patch.driveVrms !== undefined) {
        acoustics.referencePowerW = Number(((patch.driveVrms * patch.driveVrms) / rNom).toFixed(1));
      }
      return pushHistory(state, { ...state.project, acoustics });
    }),

  updateCrossover: (patch) =>
    set((state) => {
      const prev = state.project.acoustics.crossover;
      const nextCross = { ...prev, ...patch };
      if (patch.topology && patch.topology !== prev.topology && patch.tweeterPolarity === undefined) {
        nextCross.tweeterPolarity = patch.topology === 'LR2' ? -1 : 1;
      }
      return pushHistory(state, {
        ...state.project,
        acoustics: { ...state.project.acoustics, crossover: nextCross },
      });
    }),

  updateComponent: (id, patch) =>
    set((state) => {
      const nextComps = state.project.components.map((c) =>
        c.id === id ? ({ ...c, ...patch } as CabinetComponent) : c
      );
      return {
        ...pushHistory(state, { ...state.project, components: nextComps }),
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  updateDriver: (id, patch) =>
    set((state) => {
      const nextDrivers = state.project.drivers.map((d) =>
        d.id === id ? { ...d, ...patch } : d
      );
      return pushHistory(state, { ...state.project, drivers: nextDrivers });
    }),

  addComponent: (kind, opts) =>
    set((state) => {
      const uid = generateComponentId(kind);
      const cab = state.project.cabinet;
      const drivers = state.project.drivers;
      let comp: CabinetComponent;
      if (kind === 'port') {
        const face: CabinetFace = opts?.face ?? 'back';
        const innerDiaMm = 46;
        const wallThicknessMm = 4;
        const r = innerDiaMm / 2 + wallThicknessMm + 6;
        const pos = clampToFaceSize(face, cab, opts?.uMm ?? 0, opts?.vMm ?? 70, r, r);
        comp = {
          id: uid,
          kind: 'port',
          label: 'Puerto bass-reflex',
          face,
          uMm: pos.uMm,
          vMm: pos.vMm,
          innerDiaMm,
          wallThicknessMm,
          lengthMm: 110,
          endCorrection: 'one-flange',
          customK: 0.732,
          solverMode: 'length-to-fb',
          targetFbHz: 54,
        };
      } else if (kind === 'brace') {
        comp = {
          id: uid,
          kind: 'brace',
          label: 'Refuerzo ventana',
          orientation: 'horizontal',
          offsetMm: 0,
          thicknessMm: 18,
          rimWidthMm: 24,
        };
      } else if (kind === 'dspBoard') {
        const face: CabinetFace = opts?.face ?? 'bottom';
        const widthMm = 95;
        const heightMm = 65;
        const pos = clampToFaceSize(
          face,
          cab,
          opts?.uMm ?? 0,
          opts?.vMm ?? 0,
          widthMm / 2,
          heightMm / 2
        );
        comp = {
          id: uid,
          kind: 'dspBoard',
          label: 'Placa DSP',
          face,
          uMm: pos.uMm,
          vMm: pos.vMm,
          widthMm,
          heightMm,
          depthMm: 18,
        };
      } else if (kind === 'terminal') {
        const face: CabinetFace = opts?.face ?? 'back';
        const outerDiaMm = 74;
        const pos = clampToFaceSize(
          face,
          cab,
          opts?.uMm ?? 0,
          opts?.vMm ?? -85,
          outerDiaMm / 2,
          outerDiaMm / 2
        );
        comp = {
          id: uid,
          kind: 'terminal',
          label: 'Bornera',
          face,
          uMm: pos.uMm,
          vMm: pos.vMm,
          outerDiaMm,
          cutoutDiaMm: 50,
          depthMm: 22,
        };
      } else if (kind === 'tweeter') {
        const tw = drivers.find((d) => d.role === 'tweeter') ?? drivers[0];
        const face: CabinetFace = opts?.face ?? 'front';
        const r = tw.outerDiaMm / 2;
        const pos = clampToFaceSize(face, cab, opts?.uMm ?? 0, opts?.vMm ?? 90, r, r);
        comp = {
          id: uid,
          kind: 'tweeter',
          label: 'Tweeter',
          face,
          uMm: pos.uMm,
          vMm: pos.vMm,
          driverId: tw.id,
          flushMount: true,
        };
      } else {
        const wf = drivers.find((d) => d.role === 'woofer') ?? drivers[0];
        const face: CabinetFace = opts?.face ?? 'front';
        const r = wf.outerDiaMm / 2;
        const pos = clampToFaceSize(face, cab, opts?.uMm ?? 0, opts?.vMm ?? -40, r, r);
        comp = {
          id: uid,
          kind: 'woofer',
          label: 'Woofer',
          face,
          uMm: pos.uMm,
          vMm: pos.vMm,
          driverId: wf.id,
          flushMount: true,
        };
      }
      return {
        ...pushHistory(state, {
          ...state.project,
          components: [...state.project.components, comp],
        }),
        selectedComponentId: uid,
        sidebarTab: 'components',
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  duplicateComponent: (id) =>
    set((state) => {
      const orig = state.project.components.find((c) => c.id === id);
      if (!orig) return {};
      const uid = generateComponentId(orig.kind);
      const clone = deepClone(orig);
      clone.id = uid;
      clone.label = `${orig.label} (copia)`;
      if (clone.kind === 'brace' || orig.kind === 'brace') {
        if (clone.kind === 'brace') clone.offsetMm = Math.round(clone.offsetMm + 20);
      } else {
        const { halfW, halfH } = getComponentHalfExtents(clone, state.project.drivers);
        const candidates: [number, number][] = [
          [clone.uMm, clone.vMm + 20],
          [clone.uMm, clone.vMm - 20],
          [clone.uMm + 20, clone.vMm],
          [clone.uMm - 20, clone.vMm],
        ];
        let chosen = clampToFaceSize(
          clone.face,
          state.project.cabinet,
          candidates[0][0],
          candidates[0][1],
          halfW,
          halfH
        );
        for (const [cu, cv] of candidates) {
          const clamped = clampToFaceSize(clone.face, state.project.cabinet, cu, cv, halfW, halfH);
          if (Math.hypot(clamped.uMm - orig.uMm, clamped.vMm - orig.vMm) >= 10) {
            chosen = clamped;
            break;
          }
        }
        clone.uMm = chosen.uMm;
        clone.vMm = chosen.vMm;
      }
      return {
        ...pushHistory(state, {
          ...state.project,
          components: [...state.project.components, clone],
        }),
        selectedComponentId: uid,
        sidebarTab: 'components',
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  moveComponentToFace: (id, face) =>
    set((state) => {
      const target = state.project.components.find((c) => c.id === id);
      if (!target || target.kind === 'brace') return {};
      const { halfW, halfH } = getComponentHalfExtents(target, state.project.drivers);
      const nextPos = clampToFaceSize(
        face,
        state.project.cabinet,
        target.uMm,
        target.vMm,
        halfW,
        halfH
      );
      const nextComps = state.project.components.map((c) => {
        if (c.id !== id || c.kind === 'brace') return c;
        return { ...c, face, uMm: nextPos.uMm, vMm: nextPos.vMm } as CabinetComponent;
      });
      return {
        ...pushHistory(state, { ...state.project, components: nextComps }),
        selectedComponentId: id,
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  removeComponent: (id) =>
    set((state) => {
      const nextComps = state.project.components.filter((c) => c.id !== id);
      return {
        ...pushHistory(state, { ...state.project, components: nextComps }),
        selectedComponentId: state.selectedComponentId === id ? null : state.selectedComponentId,
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  selectComponent: (id) => set({ selectedComponentId: id }),
  openContextMenu: (contextMenu) => set({ contextMenu }),
  closeContextMenu: () => set({ contextMenu: null }),

  updateProvisionalDrag: (componentId, uMm, vMm) =>
    set((state) => {
      const comp = state.project.components.find((c) => c.id === componentId);
      if (!comp || comp.kind === 'brace') return {};
      const snap = state.snapEnabled ? 5 : 1;
      let su = Math.round(uMm / snap) * snap;
      const sv = Math.round(vMm / snap) * snap;
      if (Math.abs(su) <= 6) su = 0;
      const { halfW, halfH } = getComponentHalfExtents(comp, state.project.drivers);
      const clamped = clampToFaceSize(comp.face, state.project.cabinet, su, sv, halfW, halfH);
      return { provisionalDrag: { componentId, uMm: clamped.uMm, vMm: clamped.vMm } };
    }),

  commitProvisionalDrag: () =>
    set((state) => {
      const drag = state.provisionalDrag;
      if (!drag) return {};
      const orig = state.project.components.find((c) => c.id === drag.componentId);
      if (
        !orig ||
        orig.kind === 'brace' ||
        (orig.uMm === drag.uMm && orig.vMm === drag.vMm)
      ) {
        return { provisionalDrag: null };
      }
      const nextComps = state.project.components.map((c) => {
        if (c.id !== drag.componentId || c.kind === 'brace') return c;
        return { ...c, uMm: drag.uMm, vMm: drag.vMm } as CabinetComponent;
      });
      return {
        ...pushHistory(state, { ...state.project, components: nextComps }),
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  cancelProvisionalDrag: () => set({ provisionalDrag: null }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return {};
      const previous = state.past[state.past.length - 1];
      const past = state.past.slice(0, -1);
      const future = [deepClone(state.project), ...state.future].slice(0, 50);
      schedulePersist(state.activeProjectId, previous);
      return {
        project: previous,
        past,
        future,
        provisionalDrag: null,
        contextMenu: null,
        saveStatus: 'saving' as SaveStatus,
        selectedComponentId: reconcileSelection(previous, state.selectedComponentId),
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return {};
      const next = state.future[0];
      const future = state.future.slice(1);
      const past = [...state.past, deepClone(state.project)].slice(-50);
      schedulePersist(state.activeProjectId, next);
      return {
        project: next,
        past,
        future,
        provisionalDrag: null,
        contextMenu: null,
        saveStatus: 'saving' as SaveStatus,
        selectedComponentId: reconcileSelection(next, state.selectedComponentId),
      };
    }),

  loadTemplate: (templateId) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const next = tpl.create();
    const state = get();
    set({
      ...pushHistory(state, next),
      selectedComponentId: reconcileSelection(next, 'woofer-1'),
    });
  },

  replaceProject: (project) =>
    set((state) => ({
      ...pushHistory(state, project),
      selectedComponentId: project.components[0]?.id ?? null,
    })),

  applySolvedPortLength: (portId, solvedLengthMm) =>
    set((state) => {
      const nextComps = state.project.components.map((c) => {
        if (c.id !== portId || c.kind !== 'port') return c;
        return {
          ...c,
          lengthMm: solvedLengthMm,
          solverMode: 'length-to-fb',
        } as PortComponent;
      });
      return {
        ...pushHistory(state, { ...state.project, components: nextComps }),
        missionFlags: { ...state.missionFlags, editedComponent: true },
      };
    }),

  hydrateFromRepository: async () => {
    try {
      const res = await initRepository();
      if (res.activeProject) {
        repoSetActiveProjectId(res.activeProject.id);
        set({
          storageMode: res.storageMode,
          savedProjects: res.projects,
          activeProjectId: res.activeProject.id,
          project: res.activeProject.project,
          selectedComponentId: reconcileSelection(
            res.activeProject.project,
            get().selectedComponentId
          ),
          past: [],
          future: [],
          provisionalDrag: null,
          contextMenu: null,
          saveStatus: 'saved',
          storageError: res.warning,
        });
      } else {
        const freshId = generateId('proj');
        const current = get().project;
        await repoSaveProject(freshId, current);
        repoSetActiveProjectId(freshId);
        const projects = await repoListProjects();
        set({
          storageMode: res.storageMode,
          savedProjects: projects,
          activeProjectId: freshId,
          saveStatus: 'saved',
          storageError: res.warning,
        });
      }
    } catch (err) {
      set({
        saveStatus: 'error',
        storageError:
          err instanceof Error
            ? err.message
            : 'No se pudo inicializar el almacenamiento local.',
      });
    }
  },

  openSavedProject: async (id) => {
    cancelPendingPersist();
    try {
      const rec = await repoGetProject(id);
      if (!rec) return;
      repoSetActiveProjectId(rec.id);
      set({
        activeProjectId: rec.id,
        project: rec.project,
        selectedComponentId: reconcileSelection(rec.project, 'woofer-1'),
        past: [],
        future: [],
        provisionalDrag: null,
        contextMenu: null,
        projectsOpen: false,
        saveStatus: 'saved',
        storageError: null,
      });
    } catch (err) {
      set({
        saveStatus: 'error',
        storageError:
          err instanceof Error ? err.message : 'No se pudo abrir el proyecto.',
      });
    }
  },

  createProjectFromTemplate: async (templateId) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    cancelPendingPersist();
    const freshId = generateId('proj');
    const next = tpl.create();
    try {
      await repoSaveProject(freshId, next);
      repoSetActiveProjectId(freshId);
      const list = await repoListProjects();
      set({
        activeProjectId: freshId,
        project: next,
        savedProjects: list,
        selectedComponentId: reconcileSelection(next, 'woofer-1'),
        past: [],
        future: [],
        provisionalDrag: null,
        contextMenu: null,
        projectsOpen: false,
        saveStatus: 'saved',
        storageError: null,
      });
    } catch (err) {
      set({
        saveStatus: 'error',
        storageError:
          err instanceof Error ? err.message : 'No se pudo crear el proyecto.',
      });
    }
  },

  duplicateSavedProject: async (id) => {
    try {
      const rec = await repoGetProject(id);
      if (!rec) return;
      const freshId = generateId('proj');
      const cloned = deepClone(rec.project);
      cloned.name = `${rec.project.name} (copia)`;
      await repoSaveProject(freshId, cloned);
      const list = await repoListProjects();
      set({ savedProjects: list, saveStatus: 'saved', storageError: null });
    } catch (err) {
      set({
        saveStatus: 'error',
        storageError:
          err instanceof Error ? err.message : 'No se pudo duplicar el proyecto.',
      });
    }
  },

  deleteSavedProject: async (id) => {
    cancelPendingPersist();
    try {
      await repoDeleteProject(id);
      const remaining = await repoListProjects();
      if (get().activeProjectId === id) {
        if (remaining.length > 0) {
          const nextRec = await repoGetProject(remaining[0].id);
          if (nextRec) {
            repoSetActiveProjectId(nextRec.id);
            set({
              activeProjectId: nextRec.id,
              project: nextRec.project,
              savedProjects: remaining,
              selectedComponentId: reconcileSelection(nextRec.project, 'woofer-1'),
              past: [],
              future: [],
              provisionalDrag: null,
              contextMenu: null,
              saveStatus: 'saved',
              storageError: null,
            });
            return;
          }
        }
        const freshId = generateId('proj');
        const freshProject = createMonitor525Reflex();
        await repoSaveProject(freshId, freshProject);
        repoSetActiveProjectId(freshId);
        const list = await repoListProjects();
        set({
          activeProjectId: freshId,
          project: freshProject,
          savedProjects: list,
          selectedComponentId: reconcileSelection(freshProject, 'woofer-1'),
          past: [],
          future: [],
          provisionalDrag: null,
          contextMenu: null,
          saveStatus: 'saved',
          storageError: null,
        });
      } else {
        set({ savedProjects: remaining, storageError: null });
      }
    } catch (err) {
      set({
        saveStatus: 'error',
        storageError:
          err instanceof Error ? err.message : 'No se pudo eliminar el proyecto.',
      });
    }
  },

  setProjectsOpen: (projectsOpen) => set({ projectsOpen }),
  clearStorageError: () => set({ storageError: null }),

  setViewMode: (viewMode) =>
    set((state) => ({
      viewMode,
      provisionalDrag: null,
      contextMenu: null,
      missionFlags:
        viewMode === 'blueprints'
          ? { ...state.missionFlags, viewedBlueprints: true }
          : state.missionFlags,
    })),
  setExplodedAmount: (explodedAmount) => set({ explodedAmount }),
  setShowDimensions3D: (showDimensions3D) => set({ showDimensions3D }),
  setShowDamping3D: (showDamping3D) => set({ showDamping3D }),
  setSnapEnabled: (snapEnabled) => set({ snapEnabled }),
  setSidebarTab: (sidebarTab) => set({ sidebarTab }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setDockTab: (dockTab) => set({ dockTab }),
  setDockCollapsed: (dockCollapsed) => set({ dockCollapsed }),
  setExperienceMode: (experienceMode) => set({ experienceMode }),
  setMissionOpen: (missionOpen) => set({ missionOpen }),
  requestCamera: (preset) =>
    set((state) => ({ cameraRequest: { preset, seq: (state.cameraRequest?.seq ?? 0) + 1 } })),
  startTour: (stepIndex = 0) =>
    set({ tourActive: true, tourStepIndex: Math.max(0, stepIndex), contextMenu: null }),
  stopTour: () => set({ tourActive: false }),
  setTourStep: (index) => set({ tourStepIndex: Math.max(0, index) }),
  openGlossary: (termId = null) =>
    set({
      viewMode: 'glossary',
      glossaryFocusTermId: termId ?? null,
      tourActive: false,
      contextMenu: null,
      provisionalDrag: null,
    }),
  navigateToControl: (target) =>
    set((state) => {
      const next: Partial<ProjectStoreState> = { contextMenu: null };
      if (target.viewMode !== undefined) {
        next.viewMode = target.viewMode;
        if (target.viewMode === 'blueprints') {
          next.missionFlags = { ...state.missionFlags, viewedBlueprints: true };
        }
      }
      if (target.sidebarTab !== undefined) {
        next.sidebarTab = target.sidebarTab;
        next.sidebarCollapsed = false;
      }
      if (target.dockTab !== undefined) next.dockTab = target.dockTab;
      if (target.openDock) next.dockCollapsed = false;
      if (target.selectComponentKind !== undefined) {
        const match = state.project.components.find((c) => c.kind === target.selectComponentKind);
        if (match) next.selectedComponentId = match.id;
      }
      return next;
    }),
}));
