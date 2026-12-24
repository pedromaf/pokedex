import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { type Frame, slotAtPoint } from '@/domain/grid';
import { slotsInRectangle } from '@/domain/group-move';

import { type Measurable, measure } from './measure';

const CLICK_GUARD_MS = 300;

type Area = {
  start: number;
  end: number;
};

export type AreaSelection = {
  cells: ReadonlySet<number> | null;
  isActive: () => boolean;
  start: (cell: number) => void;
  move: (x: number, y: number) => void;
  end: (canceled: boolean) => void;
  consumeClick: () => boolean;
};

export function useAreaSelection(
  gridRef: RefObject<Measurable | null>,
  columns: number,
  rows: number,
  onCommit: (cells: number[]) => void,
): AreaSelection {
  const [area, setArea] = useState<Area | null>(null);
  const current = useRef<Area | null>(null);
  const frame = useRef<Frame | null>(null);
  const clickPending = useRef(false);
  const commit = useRef(onCommit);

  useEffect(() => {
    commit.current = onCommit;
  }, [onCommit]);

  const isActive = useCallback(() => current.current !== null, []);

  const start = useCallback(
    (cell: number) => {
      current.current = { start: cell, end: cell };
      frame.current = null;
      setArea(current.current);
      void measure(gridRef.current).then((measured) => {
        if (current.current) frame.current = measured;
      });
    },
    [gridRef],
  );

  const move = useCallback(
    (x: number, y: number) => {
      const active = current.current;
      if (!active || !frame.current) return;
      const cell = slotAtPoint(frame.current, columns, rows, x, y);
      if (cell === null || cell === active.end) return;
      current.current = { start: active.start, end: cell };
      setArea(current.current);
    },
    [columns, rows],
  );

  const end = useCallback(
    (canceled: boolean) => {
      const active = current.current;
      current.current = null;
      frame.current = null;
      setArea(null);
      clickPending.current = true;
      setTimeout(() => {
        clickPending.current = false;
      }, CLICK_GUARD_MS);
      if (active && !canceled) commit.current(slotsInRectangle(active.start, active.end, columns));
    },
    [columns],
  );

  const consumeClick = useCallback(() => {
    const pending = clickPending.current;
    clickPending.current = false;
    return pending;
  }, []);

  const cells = useMemo(
    () => (area ? new Set(slotsInRectangle(area.start, area.end, columns)) : null),
    [area, columns],
  );

  return { cells, isActive, start, move, end, consumeClick };
}
