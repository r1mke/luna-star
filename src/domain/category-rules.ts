/** Category tree rules for the admin (pure). */

export type CategoryLink = { id: string; parentId: string | null };

/** Whether putting `id` under `newParentId` would make a category its own ancestor. */
export function wouldCreateCycle(
  categories: readonly CategoryLink[],
  id: string,
  newParentId: string | null,
): boolean {
  const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
  const seen = new Set<string>();
  let current = newParentId;
  while (current !== null) {
    if (current === id || seen.has(current)) return true;
    seen.add(current);
    current = parentOf.get(current) ?? null;
  }
  return false;
}

export type FlatCategory<T> = T & { depth: number };

/** Depth-first flat list (parents before children, siblings by position, then name). */
export function flattenCategories<T extends CategoryLink & { position: number; name: string }>(
  categories: readonly T[],
): FlatCategory<T>[] {
  const known = new Set(categories.map((c) => c.id));
  const out: FlatCategory<T>[] = [];
  const seen = new Set<string>();
  const visit = (parentId: string | null, depth: number) => {
    categories
      .filter(
        (c) => (c.parentId !== null && known.has(c.parentId) ? c.parentId : null) === parentId,
      )
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "bs"))
      .forEach((c) => {
        if (seen.has(c.id)) return;
        seen.add(c.id);
        out.push({ ...c, depth });
        visit(c.id, depth + 1);
      });
  };
  visit(null, 0);
  return out;
}

/** The category and everything below it. */
export function subtreeIds(categories: readonly CategoryLink[], id: string): string[] {
  const ids = [id];
  for (let i = 0; i < ids.length; i++) {
    for (const c of categories) if (c.parentId === ids[i] && !ids.includes(c.id)) ids.push(c.id);
  }
  return ids;
}
