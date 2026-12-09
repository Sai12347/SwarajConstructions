import React, { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Compass } from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import {
  BlueprintElement,
  BlueprintTheme2D,
  PHASE_META,
  Projection2D,
  ROOM_TYPE_META,
  RoomDefinition,
} from '../../types/blueprint';
import { computeProjectAnalytics, getElementAnimationProgress } from '../../utils/analytics';
import { moveRoomWithinPlot, resizeRoomWithinPlot } from '../../utils/roomLayout';

interface Blueprint2DProps {
  svgRef?: React.RefObject<SVGSVGElement>;
}

const THEME_STYLES: Record<
  BlueprintTheme2D,
  {
    bg: string;
    gridMinor: string;
    gridMajor: string;
    stroke: string;
    fill: string;
    text: string;
    dim: string;
    selected: string;
    titleBg: string;
  }
> = {
  blueprint: {
    bg: '#0b2545',
    gridMinor: 'rgba(125, 211, 252, 0.12)',
    gridMajor: 'rgba(125, 211, 252, 0.28)',
    stroke: '#e0f2fe',
    fill: 'rgba(56, 189, 248, 0.16)',
    text: '#bae6fd',
    dim: '#38bdf8',
    selected: '#facc15',
    titleBg: 'rgba(7, 25, 48, 0.92)',
  },
  dark: {
    bg: '#090d16',
    gridMinor: 'rgba(148, 163, 184, 0.08)',
    gridMajor: 'rgba(148, 163, 184, 0.22)',
    stroke: '#cbd5e1',
    fill: 'rgba(56, 189, 248, 0.14)',
    text: '#94a3b8',
    dim: '#38bdf8',
    selected: '#f59e0b',
    titleBg: 'rgba(15, 23, 42, 0.92)',
  },
  paper: {
    bg: '#f8fafc',
    gridMinor: 'rgba(15, 23, 42, 0.07)',
    gridMajor: 'rgba(15, 23, 42, 0.18)',
    stroke: '#0f172a',
    fill: 'rgba(30, 64, 175, 0.08)',
    text: '#334155',
    dim: '#0284c7',
    selected: '#ea580c',
    titleBg: 'rgba(255, 255, 255, 0.95)',
  },
};

export const Blueprint2D: React.FC<Blueprint2DProps> = ({ svgRef }) => {
  const internalRef = useRef<SVGSVGElement>(null);
  const activeRef = svgRef ?? internalRef;

  const project = useBlueprintStore((s) => s.project);
  const selectedId = useBlueprintStore((s) => s.selectedId);
  const selectedRoomId = useBlueprintStore((s) => s.selectedRoomId);
  const selectElement = useBlueprintStore((s) => s.selectElement);
  const selectRoom = useBlueprintStore((s) => s.selectRoom);
  const updateElement = useBlueprintStore((s) => s.updateElement);
  const updateRoom = useBlueprintStore((s) => s.updateRoom);
  const activeFloor = useBlueprintStore((s) => s.activeFloor);
  const floorAnimProgress = useBlueprintStore((s) => s.floorAnimProgress);

  const projection = useBlueprintStore((s) => s.projection2D);
  const setProjection = useBlueprintStore((s) => s.setProjection2D);
  const theme = useBlueprintStore((s) => s.theme2D);
  const setTheme = useBlueprintStore((s) => s.setTheme2D);
  const timelineProgress = useBlueprintStore((s) => s.timelineProgress);
  const showDimensions = useBlueprintStore((s) => s.showDimensions);
  const showGrid = useBlueprintStore((s) => s.showGrid);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const [dragElement, setDragElement] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origPos: [number, number, number];
  } | null>(null);

  const [dragRoom, setDragRoom] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origZ: number;
    origW: number;
    origD: number;
  } | null>(null);

  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const colors = THEME_STYLES[theme];

  const span = Math.max(
    18,
    analytics.boundingBox.width + 8,
    analytics.boundingBox.depth + 8,
    analytics.boundingBox.height + 8
  );
  const viewWidth = 900;
  const viewHeight = 620;
  const baseScale = Math.min(viewWidth, viewHeight) / span;
  const scale = baseScale * zoom;

  const originX = viewWidth / 2 + pan.x;
  const originY =
    projection === 'top' ? viewHeight / 2 + pan.y : viewHeight * 0.78 + pan.y;

  const toScreen = (wx: number, wy: number, wz: number): [number, number] => {
    if (projection === 'top') {
      return [originX + wx * scale, originY + wz * scale];
    }
    if (projection === 'front') {
      return [originX + wx * scale, originY - wy * scale];
    }
    return [originX + wz * scale, originY - wy * scale];
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.35, Math.min(4.5, z * factor)));
  };

  const handleBgMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    selectElement(null);
    selectRoom(null);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleElementMouseDown = (e: React.MouseEvent, el: BlueprintElement) => {
    e.stopPropagation();
    selectElement(el.id);
    if (el.type === 'cable') return;
    setDragElement({
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPos: [...el.position],
    });
  };

  const handleRoomMouseDown = (
    e: React.MouseEvent,
    room: RoomDefinition,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    selectRoom(room.id);
    setDragRoom({
      id: room.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: room.x,
      origZ: room.z,
      origW: room.width,
      origD: room.depth,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const svg = activeRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();

    if (dragRoom) {
      const dxSvg = ((e.clientX - dragRoom.startClientX) / rect.width) * viewWidth;
      const dySvg = ((e.clientY - dragRoom.startClientY) / rect.height) * viewHeight;
      const dxMeters = dxSvg / scale;
      const dzMeters = dySvg / scale;

      const baseRoom = project.rooms.find((r) => r.id === dragRoom.id);
      if (baseRoom) {
        const snapshot: RoomDefinition = {
          ...baseRoom,
          x: dragRoom.origX,
          z: dragRoom.origZ,
          width: dragRoom.origW,
          depth: dragRoom.origD,
        };
        if (dragRoom.mode === 'move') {
          const moved = moveRoomWithinPlot(
            snapshot,
            dxMeters,
            dzMeters,
            project.plotWidth,
            project.plotLength
          );
          updateRoom(dragRoom.id, moved);
        } else {
          const resized = resizeRoomWithinPlot(
            snapshot,
            dxMeters * 2,
            dzMeters * 2,
            project.plotWidth,
            project.plotLength
          );
          updateRoom(dragRoom.id, resized);
        }
      }
      return;
    }

    if (dragElement) {
      const dxSvg = ((e.clientX - dragElement.startClientX) / rect.width) * viewWidth;
      const dySvg = ((e.clientY - dragElement.startClientY) / rect.height) * viewHeight;
      const dxMeters = Math.round((dxSvg / scale) * 2) / 2;
      const dyMeters = Math.round((dySvg / scale) * 2) / 2;

      const [ox, oy, oz] = dragElement.origPos;
      if (projection === 'top') {
        updateElement(dragElement.id, { position: [ox + dxMeters, oy, oz + dyMeters] });
      } else if (projection === 'front') {
        updateElement(dragElement.id, {
          position: [ox + dxMeters, Math.max(0, oy - dyMeters), oz],
        });
      } else {
        updateElement(dragElement.id, {
          position: [ox, Math.max(0, oy - dyMeters), oz + dxMeters],
        });
      }
      return;
    }

    if (isPanning) {
      const dx = ((e.clientX - panStartRef.current.x) / rect.width) * viewWidth;
      const dy = ((e.clientY - panStartRef.current.y) / rect.height) * viewHeight;
      setPan({ x: panStartRef.current.panX + dx, y: panStartRef.current.panY + dy });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDragElement(null);
    setDragRoom(null);
  };

  // Filter elements when a specific floor is isolated
  const visibleElements = useMemo(() => {
    if (activeFloor === null) return project.elements;
    return project.elements.filter((el) => {
      const f = el.floor ?? 1;
      // Show foundation (0) lightly and current floor elements; hide roofs & upper floors
      if (projection === 'top') {
        return f === activeFloor || (activeFloor === 1 && f === 0);
      }
      return f <= activeFloor;
    });
  }, [project.elements, activeFloor, projection]);

  // Rooms to display in 2D Top Plan
  const visibleRooms = useMemo(() => {
    if (projection !== 'top') return [];
    const targetFloor = activeFloor ?? 1;
    return (project.rooms ?? []).filter((r) => r.floor === targetFloor);
  }, [project.rooms, activeFloor, projection]);

  const renderRoom2D = (room: RoomDefinition) => {
    const progress =
      activeFloor !== null
        ? floorAnimProgress
        : getElementAnimationProgress(4, timelineProgress);
    if (progress <= 0.01) return null;

    const isSelected = room.id === selectedRoomId;
    const meta = ROOM_TYPE_META[room.type];
    const roomColor = room.color || meta.color;
    const [cx, cy] = toScreen(room.x, room.elevation, room.z);
    const pw = Math.max(8, room.width * scale * (0.35 + 0.65 * progress));
    const pd = Math.max(8, room.depth * scale * (0.35 + 0.65 * progress));
    const area = (room.width * room.depth).toFixed(1);

    return (
      <g
        key={room.id}
        onMouseDown={(e) => handleRoomMouseDown(e, room, 'move')}
        className="cursor-move"
        opacity={0.25 + 0.75 * progress}
      >
        <rect
          x={cx - pw / 2}
          y={cy - pd / 2}
          width={pw}
          height={pd}
          fill={roomColor}
          fillOpacity={isSelected ? 0.34 : 0.18}
          stroke={isSelected ? colors.selected : roomColor}
          strokeWidth={isSelected ? 2.6 : 1.6}
          strokeDasharray={isSelected ? undefined : 'none'}
        />
        {/* Room Name & Area Label */}
        {pw > 38 && pd > 24 && (
          <g className="pointer-events-none">
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              fill={theme === 'paper' ? '#0f172a' : '#f8fafc'}
              fontSize={Math.min(11.5, Math.max(8, pw / 9))}
              fontWeight="bold"
              fontFamily="monospace"
            >
              {room.name}
            </text>
            <text
              x={cx}
              y={cy + 10}
              textAnchor="middle"
              fill={theme === 'paper' ? '#334155' : '#bae6fd'}
              fontSize={9}
              fontFamily="monospace"
            >
              {room.width.toFixed(1)}×{room.depth.toFixed(1)}m ({area}m²)
            </text>
          </g>
        )}

        {/* Interactive Resize Handle when selected */}
        {isSelected && (
          <g
            onMouseDown={(e) => handleRoomMouseDown(e, room, 'resize')}
            className="cursor-nwse-resize"
          >
            <rect
              x={cx + pw / 2 - 5}
              y={cy + pd / 2 - 5}
              width={10}
              height={10}
              fill={colors.selected}
              stroke="#0f172a"
              strokeWidth={1.5}
              rx={2}
            />
          </g>
        )}
      </g>
    );
  };

  const renderElement2D = (el: BlueprintElement) => {
    const progress = getElementAnimationProgress(el.phase, timelineProgress);
    if (progress <= 0.005) return null;

    const isSelected = el.id === selectedId;
    const phaseColor = PHASE_META[el.phase].color;
    const strokeColor = isSelected ? colors.selected : theme === 'dark' ? phaseColor : colors.stroke;
    const strokeWidth = isSelected ? 2.6 : el.type === 'wall' || el.type === 'column' ? 1.8 : 1.2;
    const fill = isSelected
      ? 'rgba(250, 204, 21, 0.25)'
      : el.material === 'glass'
        ? 'rgba(56, 189, 248, 0.24)'
        : colors.fill;

    const [x, y, z] = el.position;
    const [w, h, d] = el.size;

    if (el.type === 'cable' && el.endPosition) {
      const [sx, sy] = toScreen(x, y, z);
      const [ex, ey] = toScreen(el.endPosition[0], el.endPosition[1], el.endPosition[2]);
      const cx = sx + (ex - sx) * progress;
      const cy = sy + (ey - sy) * progress;
      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-pointer"
          opacity={0.3 + 0.7 * progress}
        >
          <line
            x1={sx}
            y1={sy}
            x2={cx}
            y2={cy}
            stroke={strokeColor}
            strokeWidth={isSelected ? 2.8 : 1.4}
            strokeDasharray="4 2"
          />
          <circle cx={sx} cy={sy} r={2.5} fill={strokeColor} />
          <circle cx={cx} cy={cy} r={2.5} fill={strokeColor} />
        </g>
      );
    }

    if (projection === 'top') {
      const [cx, cy] = toScreen(x, y, z);
      const pw = Math.max(2, w * scale * (0.2 + 0.8 * progress));
      const pd = Math.max(2, d * scale * (0.2 + 0.8 * progress));

      if (el.type === 'cylinder' || el.type === 'dome' || el.type === 'cone') {
        const r = Math.max(2, (Math.max(w, d) / 2) * scale * progress);
        return (
          <g
            key={el.id}
            onMouseDown={(e) => handleElementMouseDown(e, el)}
            className="cursor-move"
            opacity={progress}
          >
            <circle cx={cx} cy={cy} r={r} fill={fill} stroke={strokeColor} strokeWidth={strokeWidth} />
            {el.type === 'dome' && (
              <>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r * 0.65}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={0.8}
                  strokeDasharray="3 3"
                />
                <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={strokeColor} strokeWidth={0.7} opacity={0.6} />
                <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke={strokeColor} strokeWidth={0.7} opacity={0.6} />
              </>
            )}
            {el.type === 'cone' && <circle cx={cx} cy={cy} r={2.5} fill={strokeColor} />}
          </g>
        );
      }

      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-move"
          opacity={progress}
        >
          <rect
            x={cx - pw / 2}
            y={cy - pd / 2}
            width={pw}
            height={pd}
            fill={el.type === 'column' ? strokeColor : fill}
            fillOpacity={el.type === 'column' ? 0.5 : el.type === 'slab' ? 0.35 : 0.85}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {el.type === 'roof' && (
            <line
              x1={cx - pw / 2}
              y1={cy}
              x2={cx + pw / 2}
              y2={cy}
              stroke={strokeColor}
              strokeWidth={1.1}
              strokeDasharray="5 3"
            />
          )}
          {el.type === 'ramp' && (
            <line
              x1={cx}
              y1={cy + pd / 2 - 4}
              x2={cx}
              y2={cy - pd / 2 + 4}
              stroke={strokeColor}
              strokeWidth={1.2}
              markerEnd="url(#bp-arrow)"
            />
          )}
          {el.type === 'wall' &&
            el.openings?.map((op, idx) => {
              const isHoriz = w >= d;
              if (!isHoriz) return null;
              const ox = cx + op.offset * scale;
              const ow = op.width * scale;
              if (op.type === 'door') {
                return (
                  <g key={idx}>
                    <rect
                      x={ox - ow / 2}
                      y={cy - pd / 2 - 1}
                      width={ow}
                      height={pd + 2}
                      fill={colors.bg}
                    />
                    <path
                      d={`M ${ox - ow / 2} ${cy} L ${ox - ow / 2} ${cy + ow * 0.85} A ${ow * 0.85} ${ow * 0.85} 0 0 0 ${ox + ow / 2} ${cy}`}
                      fill="none"
                      stroke={colors.dim}
                      strokeWidth={1.1}
                      strokeDasharray="2 2"
                    />
                  </g>
                );
              }
              return (
                <rect
                  key={idx}
                  x={ox - ow / 2}
                  y={cy - pd / 2}
                  width={ow}
                  height={pd}
                  fill={colors.dim}
                  fillOpacity={0.45}
                  stroke={colors.dim}
                  strokeWidth={1}
                />
              );
            })}
        </g>
      );
    }

    // Front or Side Elevation
    const horizCoord = projection === 'front' ? x : z;
    const horizSize = projection === 'front' ? w : d;
    const [bx, by] = toScreen(
      projection === 'front' ? horizCoord : 0,
      y,
      projection === 'side' ? horizCoord : 0
    );
    const pw = Math.max(2, horizSize * scale);
    const ph = Math.max(2, h * scale * progress);
    const topY = by - ph;

    if (el.type === 'dome') {
      const rx = pw / 2;
      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-move"
          opacity={progress}
        >
          <path
            d={`M ${bx - rx} ${by} A ${rx} ${ph} 0 0 1 ${bx + rx} ${by} Z`}
            fill={fill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
        </g>
      );
    }

    if (el.type === 'roof' || el.type === 'cone') {
      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-move"
          opacity={progress}
        >
          <polygon
            points={`${bx - pw / 2},${by} ${bx},${topY} ${bx + pw / 2},${by}`}
            fill={fill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
        </g>
      );
    }

    if (el.type === 'arch') {
      const rx = pw / 2;
      const innerRx = rx * 0.72;
      const innerRy = ph * 0.75;
      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-move"
          opacity={progress}
        >
          <path
            d={`M ${bx - rx} ${by} A ${rx} ${ph} 0 0 1 ${bx + rx} ${by} L ${bx + innerRx} ${by} A ${innerRx} ${innerRy} 0 0 0 ${bx - innerRx} ${by} Z`}
            fill={fill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
        </g>
      );
    }

    if (el.type === 'ramp') {
      return (
        <g
          key={el.id}
          onMouseDown={(e) => handleElementMouseDown(e, el)}
          className="cursor-move"
          opacity={progress}
        >
          <polygon
            points={`${bx - pw / 2},${by} ${bx + pw / 2},${topY} ${bx + pw / 2},${by}`}
            fill={fill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
        </g>
      );
    }

    return (
      <g
        key={el.id}
        onMouseDown={(e) => handleElementMouseDown(e, el)}
        className="cursor-move"
        opacity={progress}
      >
        <rect
          x={bx - pw / 2}
          y={topY}
          width={pw}
          height={ph}
          fill={fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      </g>
    );
  };

  const bb = analytics.boundingBox;
  const [dimStartX, dimStartY] =
    projection === 'top'
      ? toScreen(bb.minX, 0, bb.minZ)
      : projection === 'front'
        ? toScreen(bb.minX, bb.maxY, 0)
        : toScreen(0, bb.maxY, bb.minZ);
  const [dimEndX, dimEndY] =
    projection === 'top'
      ? toScreen(bb.maxX, 0, bb.maxZ)
      : projection === 'front'
        ? toScreen(bb.maxX, bb.minY, 0)
        : toScreen(0, bb.minY, bb.maxZ);

  const horizLabel =
    projection === 'side' ? `${bb.depth.toFixed(1)}m` : `${bb.width.toFixed(1)}m`;
  const vertLabel =
    projection === 'top' ? `${bb.depth.toFixed(1)}m` : `${bb.height.toFixed(1)}m`;

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-slate-950">
      {/* 2D Floating Toolbar */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-2 py-1.5 shadow-lg">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400 px-1.5">
          {activeFloor !== null ? `Floor ${activeFloor} Plan` : '2D Blueprint'}
        </span>
        <div className="h-4 w-px bg-slate-700" />
        {(['top', 'front', 'side'] as Projection2D[]).map((p) => (
          <button
            key={p}
            onClick={() => setProjection(p)}
            className={`px-2 py-0.5 text-xs rounded font-medium transition ${
              projection === p
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {p === 'top' ? 'Top Plan' : p === 'front' ? 'Front Elev' : 'Side Elev'}
          </button>
        ))}
        <div className="h-4 w-px bg-slate-700" />
        {(['blueprint', 'dark', 'paper'] as BlueprintTheme2D[]).map((t) => (
          <button
            key={t}
            onClick={() => setTheme(t)}
            className={`px-2 py-0.5 text-[11px] rounded capitalize transition ${
              theme === t
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Zoom Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg p-1 shadow-lg">
        <button
          onClick={() => setZoom((z) => Math.min(4.5, z * 1.2))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(0.35, z * 0.85))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Reset View"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Interactive SVG Blueprint Canvas */}
      <svg
        ref={activeRef}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="w-full h-full select-none"
        style={{ backgroundColor: colors.bg }}
        onWheel={handleWheel}
        onMouseDown={handleBgMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <defs>
          <marker
            id="bp-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={colors.dim} />
          </marker>
        </defs>

        {/* Engineering Grid */}
        {showGrid && (
          <g>
            {Array.from({ length: 61 }, (_, i) => i - 30).map((m) => {
              const gx = originX + m * scale;
              const gy = originY + m * scale;
              const isMajor = m % 5 === 0;
              return (
                <React.Fragment key={m}>
                  <line
                    x1={gx}
                    y1={0}
                    x2={gx}
                    y2={viewHeight}
                    stroke={isMajor ? colors.gridMajor : colors.gridMinor}
                    strokeWidth={isMajor ? 1 : 0.6}
                  />
                  <line
                    x1={0}
                    y1={gy}
                    x2={viewWidth}
                    y2={gy}
                    stroke={isMajor ? colors.gridMajor : colors.gridMinor}
                    strokeWidth={isMajor ? 1 : 0.6}
                  />
                </React.Fragment>
              );
            })}
          </g>
        )}

        {/* Ground Datum Line in Elevation Views */}
        {projection !== 'top' && (
          <g>
            <line
              x1={0}
              y1={originY}
              x2={viewWidth}
              y2={originY}
              stroke={colors.dim}
              strokeWidth={1.6}
              strokeDasharray="8 4"
            />
            <text
              x={16}
              y={originY - 6}
              fill={colors.dim}
              fontSize={10}
              fontFamily="monospace"
            >
              GROUND DATUM EL 0.00m
            </text>
          </g>
        )}

        {/* Plot / Field Property Boundary in Top Plan */}
        {projection === 'top' && project.plotWidth && project.plotLength && (() => {
          const [pcx, pcy] = toScreen(0, 0, 0);
          const pw = project.plotWidth * scale;
          const pl = project.plotLength * scale;
          const unitFactor = project.units === 'ft' ? 3.28084 : 1;
          const u = project.units;
          return (
            <g className="pointer-events-none">
              <rect
                x={pcx - pw / 2}
                y={pcy - pl / 2}
                width={pw}
                height={pl}
                fill="rgba(250, 204, 21, 0.04)"
                stroke="#f59e0b"
                strokeWidth={1.8}
                strokeDasharray="8 4"
              />
              <text
                x={pcx}
                y={pcy - pl / 2 - 6}
                textAnchor="middle"
                fill="#fbbf24"
                fontSize={10}
                fontWeight="bold"
                fontFamily="monospace"
              >
                FIELD BOUNDARY:{' '}
                {project.plotLabel
                  ? project.plotLabel
                  : `${(project.plotWidth * unitFactor).toFixed(0)}${u} × ${(project.plotLength * unitFactor).toFixed(0)}${u}`}
              </text>
            </g>
          );
        })()}

        {/* Structural Elements */}
        <g>{visibleElements.map(renderElement2D)}</g>

        {/* Interactive Floor Plan Rooms (Top Plan) */}
        <g>{visibleRooms.map(renderRoom2D)}</g>

        {/* Overall Dimension Callouts */}
        {showDimensions && project.elements.length > 0 && (
          <g fontFamily="monospace" fontSize={11} fill={colors.dim}>
            <line
              x1={dimStartX}
              y1={dimStartY - 22}
              x2={dimEndX}
              y2={dimStartY - 22}
              stroke={colors.dim}
              strokeWidth={1}
              markerStart="url(#bp-arrow)"
              markerEnd="url(#bp-arrow)"
            />
            <text
              x={(dimStartX + dimEndX) / 2}
              y={dimStartY - 28}
              textAnchor="middle"
              fontWeight="bold"
            >
              {horizLabel}
            </text>

            <line
              x1={dimEndX + 24}
              y1={dimStartY}
              x2={dimEndX + 24}
              y2={dimEndY}
              stroke={colors.dim}
              strokeWidth={1}
              markerStart="url(#bp-arrow)"
              markerEnd="url(#bp-arrow)"
            />
            <text
              x={dimEndX + 32}
              y={(dimStartY + dimEndY) / 2 + 4}
              textAnchor="start"
              fontWeight="bold"
            >
              {vertLabel}
            </text>
          </g>
        )}

        {/* Technical Border Frame */}
        <rect
          x={10}
          y={10}
          width={viewWidth - 20}
          height={viewHeight - 20}
          fill="none"
          stroke={colors.stroke}
          strokeOpacity={0.35}
          strokeWidth={1.5}
        />

        {/* Architectural Title Block */}
        <g transform={`translate(${viewWidth - 255}, ${viewHeight - 82})`}>
          <rect
            width={238}
            height={65}
            fill={colors.titleBg}
            stroke={colors.stroke}
            strokeOpacity={0.5}
            strokeWidth={1.2}
          />
          <text
            x={10}
            y={19}
            fill={colors.stroke}
            fontSize={11}
            fontWeight="bold"
            fontFamily="monospace"
          >
            {project.name.slice(0, 28)}
          </text>
          <text x={10} y={36} fill={colors.text} fontSize={9.5} fontFamily="monospace">
            {activeFloor !== null
              ? `FLOOR ${activeFloor} ARCHITECTURE`
              : `VIEW: ${projection.toUpperCase()} | ${project.category.toUpperCase()}`}
          </text>
          <text x={10} y={53} fill={colors.dim} fontSize={9.5} fontFamily="monospace">
            BUILD: {Math.round(timelineProgress * 100)}% | ROOMS: {visibleRooms.length}
          </text>
        </g>

        {/* Scale Bar */}
        <g transform={`translate(24, ${viewHeight - 36})`}>
          <line x1={0} y1={10} x2={scale * 5} y2={10} stroke={colors.stroke} strokeWidth={2} />
          <line x1={0} y1={5} x2={0} y2={15} stroke={colors.stroke} strokeWidth={1.5} />
          <line x1={scale * 5} y1={5} x2={scale * 5} y2={15} stroke={colors.stroke} strokeWidth={1.5} />
          <text x={0} y={2} fill={colors.text} fontSize={9.5} fontFamily="monospace">
            0
          </text>
          <text x={scale * 5} y={2} fill={colors.text} fontSize={9.5} textAnchor="end" fontFamily="monospace">
            5m
          </text>
        </g>
      </svg>

      {/* Hint / Compass */}
      {projection === 'top' && (
        <div className="pointer-events-none absolute bottom-4 left-44 flex items-center gap-2 text-[10px] font-mono text-sky-300/85 bg-slate-900/70 px-2 py-1 rounded border border-sky-400/20">
          <Compass className="w-3.5 h-3.5" /> N ↑
          {visibleRooms.length > 0 && (
            <span className="text-slate-300">· Drag rooms to move · Corner handle to resize</span>
          )}
        </div>
      )}
    </div>
  );
};
