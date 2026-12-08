// src/config/attribute-aliases.js
//
// Legacy rename map: the old listing UI sent filters under hardcoded keys
// (brands/materials/features). The new dynamic filter surface is fully generic
// (attribute slug -> values), so this map only bridges OLD clients / URLs.
// Keep these slugs in sync with the actual Saleor attribute slugs.
export const LEGACY_ATTRIBUTE_ALIASES = {
  brands: 'brand',
  materials: 'material',
  features: 'key-features',
};