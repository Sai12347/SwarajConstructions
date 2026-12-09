import { create } from 'zustand';
import {
  BlueprintElement,
  BlueprintProject,
  BlueprintTheme2D,
  ConstructionPhase,
  MaterialType,
  PrimitiveType,
  Projection2D,
  RenderMode3D,
  RoomDefinition,
  RoomType,
  ViewportMode,
} from '../types/blueprint';
import { PRESET_PROJECTS } from '../data/presets';
import { clampRoomToPlot } from '../utils/roomLayout';

interface BlueprintState {
  project: BlueprintProject;
  selectedId: string | null;
  selectedRoomId: string | null;

  /** null = show all floors; number (1, 2, ...) = isolate & animate that floor's architecture */
  activeFloor: number | null;
  /** 0..1 local reveal animation progress when clicking into a specific floor */
  floorAnimProgress: number;
  /** Show the first-step Field / Plot Length & Width Wizard */
  showPlotWizard: boolean;

  // Viewport & visual settings
  viewportMode: ViewportMode;
  projection2D: Projection2D;
  theme2D: BlueprintTheme2D;
  renderMode3D: RenderMode3D;
  explodedAmount: number;
  sectionCutEnabled: boolean;
  sectionCutY: number;
  showDimensions: boolean;
  showGrid: boolean;
  showCrane: boolean;

  // Animation timeline
  timelineProgress: number; // 0 to 1
  isPlaying: boolean;
  playbackSpeed: number;

  // Server AI proxy status (keys live strictly on the serverless backend)
  serverAiStatus: { geminiConfigured: boolean; falConfigured: boolean };

  // Actions
  loadPreset: (presetId: string) => void;
  setProject: (project: BlueprintProject) => void;
  updateProjectMeta: (patch: Partial<Pick<BlueprintProject, 'name' | 'description' | 'category'>>) => void;

  // Element CRUD
  selectElement: (id: string | null) => void;
  addElement: (type: PrimitiveType, material?: MaterialType, phase?: ConstructionPhase) => void;
  updateElement: (id: string, patch: Partial<BlueprintElement>) => void;
  deleteElement: (id: string) => void;
  duplicateElement: (id: string) => void;

  // Floor & Room CRUD
  setActiveFloor: (floor: number | null) => void;
  setFloorAnimProgress: (val: number) => void;
  selectRoom: (roomId: string | null) => void;
  addRoom: (floor: number, type?: RoomType) => void;
  updateRoom: (roomId: string, patch: Partial<RoomDefinition>) => void;
  deleteRoom: (roomId: string) => void;
  duplicateRoom: (roomId: string) => void;

  clearProject: () => void;

  setViewportMode: (mode: ViewportMode) => void;
  setProjection2D: (proj: Projection2D) => void;
  setTheme2D: (theme: BlueprintTheme2D) => void;
  setRenderMode3D: (mode: RenderMode3D) => void;
  setExplodedAmount: (val: number) => void;
  setSectionCutEnabled: (enabled: boolean) => void;
  setSectionCutY: (y: number) => void;
  setShowDimensions: (show: boolean) => void;
  setShowGrid: (show: boolean) => void;
  setShowCrane: (show: boolean) => void;
  setShowPlotWizard: (show: boolean) => void;

  setTimelineProgress: (progress: number) => void;
  togglePlay: () => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  jumpToPhase: (phase: ConstructionPhase) => void;
  setServerAiStatus: (status: { geminiConfigured: boolean; falConfigured: boolean }) => void;
}

const DEFAULT_SIZES: Record<PrimitiveType, [number, number, number]> = {
  slab: [8, 0.5, 6],
  wall: [6, 3.2, 0.3],
  column: [0.5, 4.0, 0.5],
  beam: [8, 0.5, 0.45],
  cylinder: [2.4, 5.0, 2.4],
  arch: [5.0, 4.0, 1.0],
  dome: [8.0, 4.0, 8.0],
  cone: [4.0, 3.0, 4.0],
  cable: [0.09, 0, 0],
  ramp: [2.8, 2.5, 4.5],
  roof: [8.4, 2.4, 6.4],
};

const DEFAULT_PHASES: Record<PrimitiveType, ConstructionPhase> = {
  slab: 1,
  column: 2,
  beam: 3,
  wall: 4,
  cylinder: 4,
  arch: 3,
  dome: 5,
  cone: 5,
  roof: 5,
  cable: 5,
  ramp: 6,
};

const DEFAULT_MATERIALS: Record<PrimitiveType, MaterialType> = {
  slab: 'concrete',
  wall: 'concrete',
  column: 'concrete',
  beam: 'steel',
  cylinder: 'steel',
  arch: 'stone',
  dome: 'copper',
  cone: 'copper',
  cable: 'steel',
  ramp: 'asphalt',
  roof: 'copper',
};

export const useBlueprintStore = create<BlueprintState>((set) => ({
  project: structuredClone(PRESET_PROJECTS[0]),
  selectedId: null,
  selectedRoomId: null,
  activeFloor: null,
  floorAnimProgress: 1,
  showPlotWizard: true,

  viewportMode: 'split',
  projection2D: 'top',
  theme2D: 'blueprint',
  renderMode3D: 'shaded',
  explodedAmount: 0,
  sectionCutEnabled: false,
  sectionCutY: 10,
  showDimensions: true,
  showGrid: true,
  showCrane: true,

  timelineProgress: 1,
  isPlaying: false,
  playbackSpeed: 1,

  serverAiStatus: { geminiConfigured: false, falConfigured: false },

  loadPreset: (presetId) => {
    const found = PRESET_PROJECTS.find((p) => p.id === presetId);
    if (!found) return;
    set({
      project: structuredClone(found),
      selectedId: null,
      selectedRoomId: null,
      activeFloor: null,
      floorAnimProgress: 1,
      timelineProgress: 1,
      isPlaying: false,
      explodedAmount: 0,
      sectionCutEnabled: false,
    });
  },

  setProject: (project) =>
    set({
      project: structuredClone({
        ...project,
        rooms: project.rooms ?? [],
      }),
      selectedId: null,
      selectedRoomId: null,
      activeFloor: null,
      floorAnimProgress: 1,
      timelineProgress: 0,
      isPlaying: true,
      explodedAmount: 0,
      sectionCutEnabled: false,
    }),

  updateProjectMeta: (patch) =>
    set((s) => ({
      project: { ...s.project, ...patch },
    })),

  selectElement: (id) => set({ selectedId: id, selectedRoomId: id ? null : undefined }),

  addElement: (type, material, phase) =>
    set((s) => {
      const id = `el-${type}-${Date.now().toString(36)}`;
      const offset = ((s.project.elements.length % 5) - 2) * 1.2;
      const floorNum = s.activeFloor ?? 1;
      const floorH = s.project.floorHeight ?? 3.4;
      const baseY = floorNum > 1 ? 0.5 + (floorNum - 1) * floorH : 0.5;
      const newEl: BlueprintElement = {
        id,
        name: `New ${type.charAt(0).toUpperCase() + type.slice(1)}`,
        type,
        phase: phase ?? DEFAULT_PHASES[type],
        material: material ?? DEFAULT_MATERIALS[type],
        floor: floorNum,
        position: type === 'cable' ? [-3 + offset, 6, 0] : [offset, baseY, offset],
        endPosition: type === 'cable' ? [3 + offset, baseY, 0] : undefined,
        size: [...DEFAULT_SIZES[type]],
      };
      return {
        project: {
          ...s.project,
          elements: [...s.project.elements, newEl],
        },
        selectedId: id,
        selectedRoomId: null,
        timelineProgress: 1,
      };
    }),

  updateElement: (id, patch) =>
    set((s) => ({
      project: {
        ...s.project,
        elements: s.project.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
      },
    })),

  deleteElement: (id) =>
    set((s) => ({
      project: {
        ...s.project,
        elements: s.project.elements.filter((el) => el.id !== id),
      },
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  duplicateElement: (id) =>
    set((s) => {
      const src = s.project.elements.find((el) => el.id === id);
      if (!src) return s;
      const copy: BlueprintElement = {
        ...structuredClone(src),
        id: `el-${src.type}-${Date.now().toString(36)}`,
        name: `${src.name} (Copy)`,
        position: [src.position[0] + 1.5, src.position[1], src.position[2] + 1.5],
        endPosition: src.endPosition
          ? [src.endPosition[0] + 1.5, src.endPosition[1], src.endPosition[2] + 1.5]
          : undefined,
      };
      return {
        project: {
          ...s.project,
          elements: [...s.project.elements, copy],
        },
        selectedId: copy.id,
        selectedRoomId: null,
      };
    }),

  setActiveFloor: (floor) =>
    set((s) => ({
      activeFloor: floor,
      // Trigger smooth floor-architecture reveal animation whenever a specific floor is clicked!
      floorAnimProgress: floor !== null ? 0.05 : 1,
      selectedId: null,
      selectedRoomId: null,
      // Auto-switch 2D to Top Plan so the user immediately sees the floor's room layout
      projection2D: floor !== null ? 'top' : s.projection2D,
      // Ensure full construction is visible when inspecting a floor
      timelineProgress: floor !== null ? 1 : s.timelineProgress,
      isPlaying: floor !== null ? false : s.isPlaying,
    })),

  setFloorAnimProgress: (val) => set({ floorAnimProgress: Math.max(0, Math.min(1, val)) }),

  selectRoom: (roomId) => set({ selectedRoomId: roomId, selectedId: roomId ? null : undefined }),

  addRoom: (floor, type = 'bedroom') =>
    set((s) => {
      const floorH = s.project.floorHeight ?? 3.4;
      const existingOnFloor = s.project.rooms.filter((r) => r.floor === floor);
      const elevation =
        existingOnFloor[0]?.elevation ?? (floor === 1 ? 0.5 : 0.5 + (floor - 1) * floorH);
      const height = existingOnFloor[0]?.height ?? floorH - 0.3;
      const offset = ((existingOnFloor.length % 4) - 1.5) * 1.6;
      const newRoom: RoomDefinition = {
        id: `room-${Date.now().toString(36)}`,
        name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${existingOnFloor.length + 1}`,
        type,
        floor,
        x: offset,
        z: 0,
        width: 4.0,
        depth: 3.6,
        elevation,
        height,
      };
      return {
        project: {
          ...s.project,
          floorCount: Math.max(s.project.floorCount ?? 1, floor),
          rooms: [...s.project.rooms, newRoom],
        },
        selectedRoomId: newRoom.id,
        selectedId: null,
        activeFloor: floor,
        floorAnimProgress: 1,
      };
    }),

  updateRoom: (roomId, patch) =>
    set((s) => ({
      project: {
        ...s.project,
        rooms: s.project.rooms.map((r) =>
          r.id === roomId
            ? clampRoomToPlot({ ...r, ...patch }, s.project.plotWidth, s.project.plotLength)
            : r
        ),
      },
    })),

  deleteRoom: (roomId) =>
    set((s) => ({
      project: {
        ...s.project,
        rooms: s.project.rooms.filter((r) => r.id !== roomId),
      },
      selectedRoomId: s.selectedRoomId === roomId ? null : s.selectedRoomId,
    })),

  duplicateRoom: (roomId) =>
    set((s) => {
      const src = s.project.rooms.find((r) => r.id === roomId);
      if (!src) return s;
      const copy: RoomDefinition = {
        ...structuredClone(src),
        id: `room-${Date.now().toString(36)}`,
        name: `${src.name} (Copy)`,
        x: src.x + 1.5,
        z: src.z + 1.5,
      };
      return {
        project: {
          ...s.project,
          rooms: [...s.project.rooms, copy],
        },
        selectedRoomId: copy.id,
        selectedId: null,
      };
    }),

  clearProject: () =>
    set({
      project: {
        id: `custom-${Date.now()}`,
        name: 'Untitled Construction',
        category: 'Custom',
        description: 'Blank construction canvas. Add structural primitives, rooms, or generate from a prompt.',
        units: 'm',
        gridSize: 28,
        floorCount: 1,
        floorHeight: 3.4,
        rooms: [],
        elements: [],
      },
      selectedId: null,
      selectedRoomId: null,
      activeFloor: null,
      timelineProgress: 1,
      isPlaying: false,
    }),

  setViewportMode: (viewportMode) => set({ viewportMode }),
  setProjection2D: (projection2D) => set({ projection2D }),
  setTheme2D: (theme2D) => set({ theme2D }),
  setRenderMode3D: (renderMode3D) => set({ renderMode3D }),
  setExplodedAmount: (explodedAmount) => set({ explodedAmount }),
  setSectionCutEnabled: (sectionCutEnabled) => set({ sectionCutEnabled }),
  setSectionCutY: (sectionCutY) => set({ sectionCutY }),
  setShowDimensions: (showDimensions) => set({ showDimensions }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setShowCrane: (showCrane) => set({ showCrane }),
  setShowPlotWizard: (showPlotWizard) => set({ showPlotWizard }),

  setTimelineProgress: (progress) =>
    set({ timelineProgress: Math.max(0, Math.min(1, progress)) }),

  togglePlay: () =>
    set((s) => {
      if (!s.isPlaying && s.timelineProgress >= 0.999) {
        return { isPlaying: true, timelineProgress: 0, activeFloor: null };
      }
      return { isPlaying: !s.isPlaying, activeFloor: null };
    }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

  jumpToPhase: (phase) =>
    set({
      timelineProgress: phase / 6,
      isPlaying: false,
      activeFloor: null,
    }),

  setServerAiStatus: (serverAiStatus) => set({ serverAiStatus }),
}));
