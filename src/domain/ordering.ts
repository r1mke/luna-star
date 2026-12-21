/** Manual ordering with "up/down" arrows (pure). */
export type MoveDirection = "up" | "down";

/**
 * `ids` with `id` swapped with its neighbour. `group` restricts the neighbour
 * to the same group (images of one colour) while the overall order is kept.
 * Returns null when the item is unknown or already at the edge.
 */
export function moveItem(
  ids: readonly string[],
  id: string,
  direction: MoveDirection,
  group: readonly string[] = ids,
): string[] | null {
  const members = ids.filter((other) => group.includes(other));
  const at = members.indexOf(id);
  const neighbour = at < 0 ? undefined : members[at + (direction === "up" ? -1 : 1)];
  if (neighbour === undefined) return null;
  return ids.map((other) => (other === id ? neighbour : other === neighbour ? id : other));
}
