-- 0036: explorer preset (discovery-first look for page-builder/social surfaces)
INSERT INTO "cms_theme_presets" ("slug", "name", "tokens", "blocks", "is_default", "is_active")
SELECT 'explore', 'Explorer',
  '{"primaryColor":"#EC4899","secondaryColor":"#8B5CF6","fontHeading":"shabnam","fontBody":"vazirmatn","radius":"xl","spacing":"comfortable"}'::jsonb,
  '[
    {"blockType":"searchbar","title":"Explore","subtitle":"Search stores, posts and products","showTitle":true,"showSubtitle":true},
    {"blockType":"categoriesBlock"},
    {"blockType":"featuredProducts","title":"Trending now","subtitle":"","prod_id":[]},
    {"blockType":"marquee"}
  ]'::jsonb,
  false, true
WHERE NOT EXISTS (SELECT 1 FROM "cms_theme_presets" WHERE "slug" = 'explore');
