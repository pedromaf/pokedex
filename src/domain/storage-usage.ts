export type UsageStorage = {
  id: string;
  slotsPerBox: number;
  boxes: readonly { id: string }[];
};

export type StorageUsage = {
  occupied: number;
  capacity: number;
  boxesUsed: number;
  boxes: number;
};

export function storageUsage(
  storage: UsageStorage,
  pokemon: readonly { boxId: string | null }[],
): StorageUsage {
  const boxIds = new Set(storage.boxes.map((box) => box.id));
  const perBox = new Map<string, number>();
  for (const entry of pokemon) {
    if (entry.boxId && boxIds.has(entry.boxId)) perBox.set(entry.boxId, (perBox.get(entry.boxId) ?? 0) + 1);
  }
  let occupied = 0;
  for (const count of perBox.values()) occupied += count;
  return {
    occupied,
    capacity: storage.boxes.length * storage.slotsPerBox,
    boxesUsed: perBox.size,
    boxes: storage.boxes.length,
  };
}
