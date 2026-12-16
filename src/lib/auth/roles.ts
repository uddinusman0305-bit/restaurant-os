/** Server-side role checks. RLS is the safety net; these checks run in
 * server actions / route handlers before any sensitive write. */
export const ROLE_KEYS = ["super_admin","owner","branch_manager","accountant","cashier","waiter","kitchen","inventory_manager","delivery"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];
export type BranchRole = { role_key: string; branch_id: string | null };
export function hasRole(roles: BranchRole[], allowed: RoleKey[], branchId?: string | null): boolean {
  return roles.some(r => allowed.includes(r.role_key as RoleKey) && (r.branch_id === null || !branchId || r.branch_id === branchId));
}
export function requireRole(roles: BranchRole[], allowed: RoleKey[], branchId?: string | null): void {
  if (!hasRole(roles, allowed, branchId)) throw new Error(`Forbidden: requires one of ${allowed.join(", ")}`);
}
export const OWNER_ONLY: RoleKey[] = ["super_admin", "owner"];
export const MANAGERS: RoleKey[] = ["super_admin", "owner", "branch_manager"];
