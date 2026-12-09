export async function readMatrixPositionOrdering(manager) {
  try {
    const ordering = BigInt(await manager.matrixPositionOrdering());
    if (ordering !== 1n) throw new Error("Unsupported matrix position ordering");
    return 1;
  } catch (error) {
    if (error?.code === "CALL_EXCEPTION" || error?.code === "BAD_DATA") return 0;
    throw error;
  }
}

export function displayMatrixPosition(position, ordering) {
  const value = BigInt(position);
  if (value <= 1n || ordering !== 1) return value.toString();
  const depth = BigInt(value.toString(2).length - 1);
  const first = 1n << depth;
  const offset = value - first;
  return (first + (offset >> 1n) + ((offset & 1n) << (depth - 1n))).toString();
}
