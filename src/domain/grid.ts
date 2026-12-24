export type Frame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function contains(frame: Frame, x: number, y: number): boolean {
  return x >= frame.x && x < frame.x + frame.width && y >= frame.y && y < frame.y + frame.height;
}

export function slotAtPoint(frame: Frame, columns: number, rows: number, x: number, y: number): number | null {
  if (!contains(frame, x, y)) return null;
  const column = Math.min(columns - 1, Math.floor(((x - frame.x) / frame.width) * columns));
  const row = Math.min(rows - 1, Math.floor(((y - frame.y) / frame.height) * rows));
  return row * columns + column;
}
