/** Formats a sequence value as an order number: 1 → "MS-000001". */
export function formatOrderNumber(n: number | bigint): string {
  const value = BigInt(n);
  if (value < BigInt(1)) throw new RangeError(`Invalid order sequence value ${n}`);
  return `MS-${value.toString().padStart(6, "0")}`;
}
