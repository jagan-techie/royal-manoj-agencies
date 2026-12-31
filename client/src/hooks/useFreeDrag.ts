import { useState, useRef, useEffect, useCallback } from 'react';

export interface DragPosition {
  x: number;
  y: number;
}

const EDGE_MARGIN = 8;
const DRAG_THRESHOLD_PX = 6;

function clampPosition(pos: DragPosition, elWidth: number, elHeight: number): DragPosition {
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - elWidth - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - elHeight - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, pos.y), maxY),
  };
}

function readStoredPosition(storageKey: string): DragPosition | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DragPosition>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number' && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

/**
 * Enables smooth free-hand pointer dragging (mouse + touch) for floating UI widgets.
 * - Persists dropped position in localStorage.
 * - Clamps strictly inside the visible viewport (including on resize/rotate).
 * - Distinguishes drags (> 6px) from clicks/taps so links/buttons never fire accidentally.
 */
export function useFreeDrag(storageKey: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<DragPosition | null>(() => {
    if (typeof window === 'undefined') return null;
    return readStoredPosition(storageKey);
  });
  const [isDragging, setIsDragging] = useState(false);

  const dragState = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    width: number;
    height: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    width: 64,
    height: 64,
  });

  // Clamp saved position once mounted and whenever the viewport resizes/rotates
  useEffect(() => {
    const syncClamp = () => {
      setPosition((prev) => {
        if (!prev || !ref.current) return prev;
        const rect = ref.current.getBoundingClientRect();
        const clamped = clampPosition(prev, rect.width || 64, rect.height || 64);
        if (clamped.x === prev.x && clamped.y === prev.y) return prev;
        return clamped;
      });
    };
    const raf = window.requestAnimationFrame(syncClamp);
    window.addEventListener('resize', syncClamp, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncClamp);
    };
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();

    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
      width: rect.width || 64,
      height: rect.height || 64,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const st = dragState.current;
    if (!st.active || st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      st.moved = true;
      setIsDragging(true);
    }
    if (st.moved) {
      const next = clampPosition(
        { x: st.originX + dx, y: st.originY + dy },
        st.width,
        st.height
      );
      setPosition(next);
    }
  }, []);

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const st = dragState.current;
      if (!st.active || st.pointerId !== e.pointerId) return;
      st.active = false;
      st.pointerId = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      if (st.moved) {
        setIsDragging(false);
        setPosition((curr) => {
          if (curr) {
            try {
              localStorage.setItem(storageKey, JSON.stringify(curr));
            } catch {
              // ignore storage errors
            }
          }
          return curr;
        });
      }
    },
    [storageKey]
  );

  const consumeDragFlag = useCallback(() => {
    if (dragState.current.moved) {
      dragState.current.moved = false;
      return true;
    }
    return false;
  }, []);

  const isOnLeftHalf =
    position !== null && typeof window !== 'undefined'
      ? position.x < window.innerWidth / 2
      : false;

  const style = position
    ? { left: `${position.x}px`, top: `${position.y}px`, right: 'auto', bottom: 'auto' }
    : undefined;

  return {
    ref,
    position,
    isDragging,
    isOnLeftHalf,
    style,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
    consumeDragFlag,
  };
}
