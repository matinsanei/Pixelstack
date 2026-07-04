// Stub - Saleor DB not available in lite mode
export const saleorDb = {
  execute: (queryOrFn: any) => {
    if (typeof queryOrFn === 'function') {
      return queryOrFn({
        query: () => ({ rows: [] }),
        select: () => ({ from: () => ({ where: () => ({ then: (cb: any) => cb({ rows: [] }) }) }) }),
      });
    }
    return { rows: [] };
  },
};
