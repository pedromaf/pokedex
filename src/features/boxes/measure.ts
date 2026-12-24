import { type Frame } from '@/domain/grid';

export type Measurable = {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
};

export function measure(target: Measurable | null): Promise<Frame | null> {
  if (!target) return Promise.resolve(null);
  return new Promise((resolve) => {
    target.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}
