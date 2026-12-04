import { memo, useRef, useState } from 'react';
import { PAGE_UNITS } from '../../lib/pdf';
import { cn } from '../../lib/utils';
import { distanceToStroke, simplify, strokePath } from './geometry';
import type { Annotation, Comment } from '../../../shared/types';

export type Tool = 'hand' | 'pen' | 'highlight' | 'comment' | 'eraser';

export const PEN_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#14201b'];
export const HIGHLIGHT_COLOR = '#facc1566';
export const PEN_WIDTH = 2.6;
export const HIGHLIGHT_WIDTH = 22;

interface Props {
  page: number;
  unitsHeight: number;
  annotations: Annotation[];
  pins: { comment: Comment; number: number }[];
  tool: Tool;
  penColor: string;
  interactive: boolean;
  selectedPin: string | null;
  draftPin: { x: number; y: number } | null;
  onStroke: (kind: 'ink' | 'highlight', points: [number, number][], color: string, width: number) => void;
  onErase: (id: string) => void;
  onPlaceComment: (x: number, y: number) => void;
  onSelectPin: (id: string) => void;
}

export const AnnotationLayer = memo(function AnnotationLayer(p: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const points = useRef<[number, number][]>([]);
  const drawing = useRef(false);
  const [live, setLive] = useState<[number, number][] | null>(null);
  const frame = useRef(0);

  const toUnits = (e: React.PointerEvent): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * PAGE_UNITS, ((e.clientY - r.top) / r.height) * p.unitsHeight];
  };

  const eraseAt = (x: number, y: number) => {
    for (const a of p.annotations) {
      if (distanceToStroke(a.data.points, x, y) <= a.data.width / 2 + 8) {
        p.onErase(a.id);
        return;
      }
    }
  };

  const drawingTool = p.interactive && (p.tool === 'pen' || p.tool === 'highlight' || p.tool === 'eraser');
  const captures = p.interactive && p.tool !== 'hand';

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${PAGE_UNITS} ${p.unitsHeight}`}
      preserveAspectRatio="none"
      className={cn('absolute inset-0 h-full w-full select-none', captures ? 'cursor-crosshair' : 'pointer-events-none')}
      style={{ touchAction: drawingTool ? 'none' : 'auto' }}
      onPointerDown={(e) => {
        if (!captures || e.button > 0) return;
        const pt = toUnits(e);
        if (p.tool === 'comment') {
          p.onPlaceComment(Math.round(pt[0]), Math.round(pt[1]));
          return;
        }
        (e.target as Element).setPointerCapture?.(e.pointerId);
        drawing.current = true;
        if (p.tool === 'eraser') {
          eraseAt(pt[0], pt[1]);
          return;
        }
        points.current = [pt];
        setLive([pt]);
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const pt = toUnits(e);
        if (p.tool === 'eraser') {
          eraseAt(pt[0], pt[1]);
          return;
        }
        if (p.tool === 'highlight') {
          // Highlighter stays on the line: lock y to where the stroke started.
          points.current = [points.current[0], [pt[0], points.current[0][1]]];
        } else {
          const events = (e.nativeEvent.getCoalescedEvents?.() ?? []).length ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
          const r = svgRef.current!.getBoundingClientRect();
          for (const ev of events) {
            points.current.push([((ev.clientX - r.left) / r.width) * PAGE_UNITS, ((ev.clientY - r.top) / r.height) * p.unitsHeight]);
          }
        }
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => setLive([...points.current]));
      }}
      onPointerUp={() => {
        if (!drawing.current) return;
        drawing.current = false;
        if (p.tool === 'pen' || p.tool === 'highlight') {
          const pts = simplify(points.current, p.tool === 'pen' ? 1.2 : 0).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as [number, number]);
          if (pts.length) {
            if (p.tool === 'pen') p.onStroke('ink', pts, p.penColor, PEN_WIDTH);
            else p.onStroke('highlight', pts, HIGHLIGHT_COLOR, HIGHLIGHT_WIDTH);
          }
        }
        points.current = [];
        cancelAnimationFrame(frame.current);
        setLive(null);
      }}
      onPointerCancel={() => {
        drawing.current = false;
        points.current = [];
        setLive(null);
      }}
    >
      {p.annotations.map((a) => (
        <path
          key={a.id}
          d={strokePath(a.data.points)}
          fill="none"
          stroke={a.data.color}
          strokeWidth={a.data.width}
          strokeLinecap={a.kind === 'highlight' ? 'butt' : 'round'}
          strokeLinejoin="round"
          style={a.kind === 'highlight' ? { mixBlendMode: 'multiply' } : undefined}
          className={cn(p.interactive && p.tool === 'eraser' && 'hover:opacity-40')}
        />
      ))}
      {live && (
        <path
          d={strokePath(live)}
          fill="none"
          stroke={p.tool === 'highlight' ? HIGHLIGHT_COLOR : p.penColor}
          strokeWidth={p.tool === 'highlight' ? HIGHLIGHT_WIDTH : PEN_WIDTH}
          strokeLinecap={p.tool === 'highlight' ? 'butt' : 'round'}
          strokeLinejoin="round"
          style={p.tool === 'highlight' ? { mixBlendMode: 'multiply' } : undefined}
        />
      )}
      {p.pins.map(({ comment, number }) => {
        const selected = p.selectedPin === comment.id;
        return (
          <g
            key={comment.id}
            transform={`translate(${comment.x} ${comment.y})`}
            className="pointer-events-auto cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              p.onSelectPin(comment.id);
            }}
          >
            <circle r={selected ? 17 : 14} fill={comment.resolved ? '#16a34a' : '#dc2626'} stroke="white" strokeWidth={3} />
            <text textAnchor="middle" dy="5" fontSize="14" fontWeight="700" fill="white" style={{ fontFamily: 'Geist Variable, sans-serif' }}>
              {number}
            </text>
          </g>
        );
      })}
      {p.draftPin && (
        <g transform={`translate(${p.draftPin.x} ${p.draftPin.y})`}>
          <circle r={16} fill="#dc2626" stroke="white" strokeWidth={3} className="animate-pulse" />
          <text textAnchor="middle" dy="5" fontSize="16" fontWeight="700" fill="white">+</text>
        </g>
      )}
    </svg>
  );
});
