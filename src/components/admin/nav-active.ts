/** Whether a nav item is the current section. "/admin" matches only itself, others their subtree. */
export function isActiveNavItem(href: string, pathname: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
