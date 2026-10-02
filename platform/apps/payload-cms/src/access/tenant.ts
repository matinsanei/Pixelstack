// Single source of truth for tenant membership on the request user.
// The multi-tenant plugin tracks membership in the `tenants[]` array
// (`tenants[].tenant`); every manual access rule must use this — never a
// separate singular field.
export const getUserTenantIds = (user: any): (string | number)[] => {
    const memberships = user?.tenants
    if (!Array.isArray(memberships)) return []
    return memberships
        .map((m: any) => {
            const v = m?.tenant
            return typeof v === 'object' && v !== null ? v.id : v
        })
        .filter((v: any) => v !== undefined && v !== null)
}
