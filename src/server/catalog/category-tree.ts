/**
 * Pure helpers over the category tree (no I/O): building the visible tree,
 * lookups by slug, descendants and breadcrumbs. Loaded and cached by
 * `navigation.ts`.
 */

export type CategoryRow = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  imageUrl: string | null;
  position: number;
  isVisible: boolean;
};

export type CategoryNode = Omit<CategoryRow, "isVisible"> & { children: CategoryNode[] };

export type CategoryTree = {
  /** Visible top-level categories in display order, children nested. */
  roots: CategoryNode[];
  /** Every VISIBLE category (whose ancestors are all visible too), by slug. */
  bySlug: Record<string, CategoryNode>;
};

const byPosition = (a: CategoryRow, b: CategoryRow) =>
  a.position - b.position || a.name.localeCompare(b.name, "bs");

/**
 * Builds the tree of visible categories. A hidden category hides its whole
 * subtree (its children are unreachable in the shop). Cycles are cut.
 */
export function buildCategoryTree(rows: readonly CategoryRow[]): CategoryTree {
  const childrenOf = new Map<string | null, CategoryRow[]>();
  for (const row of rows) {
    const key = row.parentId && rows.some((r) => r.id === row.parentId) ? row.parentId : null;
    const list = childrenOf.get(key) ?? [];
    list.push(row);
    childrenOf.set(key, list);
  }
  const bySlug: Record<string, CategoryNode> = {};
  const seen = new Set<string>();

  const build = (parentId: string | null): CategoryNode[] =>
    (childrenOf.get(parentId) ?? [])
      .filter((row) => row.isVisible && !seen.has(row.id))
      .sort(byPosition)
      .map((row) => {
        seen.add(row.id);
        const node: CategoryNode = {
          id: row.id,
          parentId: row.parentId,
          name: row.name,
          slug: row.slug,
          description: row.description,
          seoTitle: row.seoTitle,
          seoDescription: row.seoDescription,
          imageUrl: row.imageUrl,
          position: row.position,
          children: build(row.id),
        };
        bySlug[node.slug] = node;
        return node;
      });

  return { roots: build(null), bySlug };
}

/** The category's id and all its visible descendants' ids. */
export function descendantIds(node: CategoryNode): string[] {
  return [node.id, ...node.children.flatMap(descendantIds)];
}

/** Path from the root to the node (inclusive), e.g. [Žene, Haljine]. */
export function categoryPath(tree: CategoryTree, slug: string): CategoryNode[] {
  const target = tree.bySlug[slug];
  if (!target) return [];
  const byId = new Map(Object.values(tree.bySlug).map((n) => [n.id, n]));
  const path: CategoryNode[] = [];
  let current: CategoryNode | undefined = target;
  while (current && !path.includes(current)) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}
