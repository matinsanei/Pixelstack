// src/utils/category-path.js
//
// Shared helper that parses the `category_path` jsonb column (root → leaf,
// produced by the materialized views) into the API category object:
//   { id, name, slug, parent, root, path }
//
// The last element of the path is the product's immediate category; `parent`
// and `root` are derived from it. Falls back to the view's flat category
// columns (category_id/category_name/category_slug) when the path is missing.
//
// Used by productDetails.service.js and productsSearch.service.js so the
// hierarchy is shaped identically everywhere.

const parseCategoryPath = (row) => {
  let path = row.category_path;
  if (typeof path === 'string') {
    try { path = JSON.parse(path); } catch { path = []; }
  }
  if (!Array.isArray(path)) path = [];
  path = path.filter(Boolean);

  const leaf = path[path.length - 1] || null;
  const parent = path.length >= 2 ? path[path.length - 2] : null;
  const root = path.length > 0 ? path[0] : null;

  return {
    id: leaf?.id ?? row.category_id ?? null,
    name: leaf?.name ?? row.category_name ?? null,
    slug: leaf?.slug ?? row.category_slug ?? null,
    parent: parent ? { id: parent.id, name: parent.name, slug: parent.slug } : null,
    root: root ? { id: root.id, name: root.name, slug: root.slug } : null,
    path: path.map(n => ({ id: n.id, name: n.name, slug: n.slug, level: n.level })),
  };
};

export default parseCategoryPath;
