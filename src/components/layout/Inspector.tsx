import React, { useMemo } from 'react';
import {
  Copy,
  Trash2,
  Layers,
  BarChart3,
  Sliders,
  DoorOpen,
  Plus,
  Building2,
} from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import {
  ConstructionPhase,
  MATERIAL_META,
  MaterialType,
  PHASE_META,
  PRIMITIVE_LABELS,
  ROOM_TYPE_META,
  RoomType,
} from '../../types/blueprint';
import { computeProjectAnalytics } from '../../utils/analytics';

export const Inspector: React.FC = () => {
  const project = useBlueprintStore((s) => s.project);
  const selectedId = useBlueprintStore((s) => s.selectedId);
  const selectedRoomId = useBlueprintStore((s) => s.selectedRoomId);
  const activeFloor = useBlueprintStore((s) => s.activeFloor);
  const setActiveFloor = useBlueprintStore((s) => s.setActiveFloor);
  const selectElement = useBlueprintStore((s) => s.selectElement);
  const selectRoom = useBlueprintStore((s) => s.selectRoom);
  const updateElement = useBlueprintStore((s) => s.updateElement);
  const deleteElement = useBlueprintStore((s) => s.deleteElement);
  const duplicateElement = useBlueprintStore((s) => s.duplicateElement);
  const addRoom = useBlueprintStore((s) => s.addRoom);
  const updateRoom = useBlueprintStore((s) => s.updateRoom);
  const deleteRoom = useBlueprintStore((s) => s.deleteRoom);
  const duplicateRoom = useBlueprintStore((s) => s.duplicateRoom);

  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const selected = project.elements.find((e) => e.id === selectedId) ?? null;
  const selectedRoom = (project.rooms ?? []).find((r) => r.id === selectedRoomId) ?? null;

  const availableFloors = useMemo(() => {
    const maxFromRooms = (project.rooms ?? []).reduce((m, r) => Math.max(m, r.floor), 0);
    const count = Math.max(project.floorCount ?? 0, maxFromRooms);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [project.floorCount, project.rooms]);

  const floorRooms = useMemo(() => {
    const rooms = project.rooms ?? [];
    if (activeFloor === null) return rooms;
    return rooms.filter((r) => r.floor === activeFloor);
  }, [project.rooms, activeFloor]);

  const updateVector = (field: 'position' | 'size', axis: 0 | 1 | 2, val: number) => {
    if (!selected || Number.isNaN(val)) return;
    const next: [number, number, number] = [...selected[field]];
    next[axis] = field === 'size' ? Math.max(0.05, val) : val;
    updateElement(selected.id, { [field]: next });
  };

  return (
    <aside className="w-76 bg-slate-900/95 border-l border-slate-800 flex flex-col shrink-0 overflow-hidden w-72">
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Floor Architecture & Room Editor Section */}
        {availableFloors.length > 0 && (
          <div className="space-y-2.5 pb-3 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <Building2 className="w-3.5 h-3.5" />
                Floor Architecture
              </div>
              <button
                onClick={() => addRoom(activeFloor ?? 1)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold transition"
              >
                <Plus className="w-3 h-3" />
                Add Room
              </button>
            </div>

            {/* Clickable Floor Selector Pills */}
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setActiveFloor(null)}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition ${
                  activeFloor === null
                    ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                All Floors
              </button>
              {availableFloors.map((f) => (
                <button
                  key={f}
                  onClick={() => setActiveFloor(f)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition ${
                    activeFloor === f
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  Floor {f}
                </button>
              ))}
            </div>

            {/* Selected Room Editor */}
            {selectedRoom && (
              <div className="rounded-lg bg-slate-950 border border-amber-500/40 p-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                    <DoorOpen className="w-3.5 h-3.5" />
                    Edit Room (Floor {selectedRoom.floor})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => duplicateRoom(selectedRoom.id)}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title="Duplicate Room"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => deleteRoom(selectedRoom.id)}
                      className="p-1 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300"
                      title="Delete Room"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-0.5">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={selectedRoom.name}
                    onChange={(e) => updateRoom(selectedRoom.id, { name: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-0.5">
                    Room Type
                  </label>
                  <select
                    value={selectedRoom.type}
                    onChange={(e) =>
                      updateRoom(selectedRoom.id, { type: e.target.value as RoomType })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  >
                    {Object.entries(ROOM_TYPE_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Width (m)</label>
                    <input
                      type="number"
                      step={0.25}
                      min={1.2}
                      value={selectedRoom.width}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, {
                          width: Math.max(1.2, parseFloat(e.target.value) || 2),
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Depth (m)</label>
                    <input
                      type="number"
                      step={0.25}
                      min={1.2}
                      value={selectedRoom.depth}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, {
                          depth: Math.max(1.2, parseFloat(e.target.value) || 2),
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Pos X (m)</label>
                    <input
                      type="number"
                      step={0.25}
                      value={selectedRoom.x}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, { x: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Pos Z (m)</label>
                    <input
                      type="number"
                      step={0.25}
                      value={selectedRoom.z}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, { z: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                    />
                  </div>
                </div>

                <div className="text-[10px] font-mono text-sky-400 text-right">
                  Room Area: {(selectedRoom.width * selectedRoom.depth).toFixed(1)} m²
                </div>
              </div>
            )}

            {/* Room List for Active Floor */}
            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {floorRooms.map((r) => {
                const meta = ROOM_TYPE_META[r.type];
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      if (activeFloor !== r.floor) setActiveFloor(r.floor);
                      selectRoom(r.id);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left text-[11px] transition ${
                      r.id === selectedRoomId
                        ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                        : 'bg-slate-950/70 hover:bg-slate-800 border border-transparent text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: r.color || meta.color }}
                      />
                      <span className="truncate">{r.name}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      F{r.floor} · {(r.width * r.depth).toFixed(0)}m²
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Structural Element Inspector */}
        {selected ? (
          <div className="space-y-3 pb-3 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                <Sliders className="w-3.5 h-3.5" />
                Element Properties
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => duplicateElement(selected.id)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Duplicate"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => deleteElement(selected.id)}
                  className="p-1 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">Name</label>
              <input
                type="text"
                value={selected.name}
                onChange={(e) => updateElement(selected.id, { name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Type</label>
                <div className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-300">
                  {PRIMITIVE_LABELS[selected.type]}
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Phase</label>
                <select
                  value={selected.phase}
                  onChange={(e) =>
                    updateElement(selected.id, {
                      phase: Number(e.target.value) as ConstructionPhase,
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                >
                  {([1, 2, 3, 4, 5, 6] as ConstructionPhase[]).map((p) => (
                    <option key={p} value={p}>
                      {p}. {PHASE_META[p].short}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">Material</label>
              <select
                value={selected.material}
                onChange={(e) =>
                  updateElement(selected.id, { material: e.target.value as MaterialType })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
              >
                {Object.entries(MATERIAL_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">
                Position (X, Y Bottom, Z) in m
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <div key={axis} className="relative">
                    <span className="absolute left-1.5 top-1 text-[10px] font-mono text-slate-500">
                      {axis}
                    </span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number(selected.position[idx].toFixed(2))}
                      onChange={(e) =>
                        updateVector('position', idx as 0 | 1 | 2, parseFloat(e.target.value))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded pl-5 pr-1 py-1 text-xs font-mono text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>

            {selected.type !== 'cable' && (
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">
                  Dimensions (W, H, D) in m
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['W', 'H', 'D'] as const).map((axis, idx) => (
                    <div key={axis} className="relative">
                      <span className="absolute left-1.5 top-1 text-[10px] font-mono text-slate-500">
                        {axis}
                      </span>
                      <input
                        type="number"
                        step={0.25}
                        min={0.1}
                        value={Number(selected.size[idx].toFixed(2))}
                        onChange={(e) =>
                          updateVector('size', idx as 0 | 1 | 2, parseFloat(e.target.value))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded pl-5 pr-1 py-1 text-xs font-mono text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : !selectedRoom ? (
          <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 text-[11px] text-slate-400">
            Click a <span className="text-emerald-400 font-semibold">Floor</span> button to animate
            its interior cutaway, then click or drag any room to customize it.
          </div>
        ) : null}

        {/* Engineering Analytics & BOQ */}
        <div className="space-y-2.5 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
            <BarChart3 className="w-3.5 h-3.5" />
            Engineering &amp; BOQ Estimate
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {project.plotLabel && (
              <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-2 col-span-2">
                <div className="text-[10px] text-amber-400">Land / Field Size</div>
                <div className="font-mono font-bold text-amber-200 text-[11px]">
                  {project.plotLabel}
                </div>
              </div>
            )}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">Footprint Area</div>
              <div className="font-mono font-bold text-slate-100">
                {analytics.footprintArea.toFixed(1)} m²
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">Est. Volume</div>
              <div className="font-mono font-bold text-emerald-400">
                {analytics.totalVolume.toFixed(1)} m³
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400">Envelope (W × D × H)</div>
              <div className="font-mono font-semibold text-slate-200">
                {analytics.boundingBox.width.toFixed(1)}m × {analytics.boundingBox.depth.toFixed(1)}m ×{' '}
                {analytics.boundingBox.height.toFixed(1)}m
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            {(
              Object.entries(analytics.byMaterial) as Array<
                [MaterialType, { count: number; volume: number }]
              >
            )
              .filter(([, v]) => v.count > 0)
              .sort((a, b) => b[1].volume - a[1].volume)
              .map(([mat, data]) => {
                const pct =
                  analytics.totalVolume > 0
                    ? Math.round((data.volume / analytics.totalVolume) * 100)
                    : 0;
                return (
                  <div key={mat} className="text-[11px]">
                    <div className="flex justify-between text-slate-300 mb-0.5">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: MATERIAL_META[mat].color }}
                        />
                        {MATERIAL_META[mat].label}
                      </span>
                      <span className="font-mono text-slate-400">
                        {data.volume.toFixed(1)}m³ ({pct}%)
                      </span>
                    </div>
                    <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: MATERIAL_META[mat].color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Element Hierarchy List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              Structural Parts ({project.elements.length})
            </span>
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
            {project.elements.map((el) => (
              <button
                key={el.id}
                onClick={() => selectElement(el.id)}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left text-[11px] transition ${
                  el.id === selectedId
                    ? 'bg-sky-500/20 border border-sky-500/50 text-sky-200'
                    : 'bg-slate-950/60 hover:bg-slate-800 border border-transparent text-slate-300'
                }`}
              >
                <span className="truncate pr-2">{el.name}</span>
                <span
                  className="text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0"
                  style={{
                    backgroundColor: `${PHASE_META[el.phase].color}22`,
                    color: PHASE_META[el.phase].color,
                  }}
                >
                  P{el.phase}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
