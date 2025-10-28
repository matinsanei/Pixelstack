#!/bin/bash

set -e

echo "════════════════════════════════════════════════════"
echo "   Persian Name Rename: قائم پلاست → IgniteStack"
echo "════════════════════════════════════════════════════"
echo ""

# Define the files to update
files=(
    "ghaem-plastic-project/apps/web/src/components/ui/navbarcomponents/Logo.tsx"
    "ghaem-plastic-project/apps/web/src/components/ui/navbarcomponents/SearchBar.tsx"
    "ghaem-plastic-project/apps/web/src/components/ui/Footer.tsx"
    "ghaem-plastic-project/apps/web/src/components/ui/Mainheader.tsx"
    "ghaem-plastic-project/apps/web/src/app/order-success/page.tsx"
    "ghaem-plastic-project/apps/web/src/app/(main)/products/page.tsx"
    "ghaem-plastic-project/apps/web/src/app/(main)/product/[productSlug]/ProductDetailClient.tsx"
    "ghaem-plastic-project/apps/web/src/app/(main)/cart/page.tsx"
    "ghaem-plastic-project/apps/web/src/app/(main)/categories/layout.tsx"
    "ghaem-plastic-project/apps/web/src/app/categories/layout.tsx"
    "ghaem-plastic-project/apps/admin-vip/src/pages/Login.jsx"
    "ghaem-plastic-project/apps/admin-vip/src/pages/executive-overview-dashboard/index.jsx"
)

echo "Updating Persian names in project files..."
echo ""

count=0
for file in "${files[@]}"; do
    if [ -f "/home/matin/IgniteStack/$file" ]; then
        # Replace all variations of Persian name
        sed -i 's/قائم پلاست/IgniteStack/g' "/home/matin/IgniteStack/$file"
        sed -i 's/قائم پلاستیک/IgniteStack/g' "/home/matin/IgniteStack/$file"
        sed -i 's/قائمپلاست/IgniteStack/g' "/home/matin/IgniteStack/$file"
        sed -i 's/قائم‌پلاست/IgniteStack/g' "/home/matin/IgniteStack/$file"
        sed -i 's/قائمپلاستیک/IgniteStack/g' "/home/matin/IgniteStack/$file"
        
        echo "  → $file"
        ((count++))
    fi
done

echo ""
echo "✓ Updated $count files"
echo ""
echo "════════════════════════════════════════════════════"
echo "   ✓ Persian Name Rename Complete!"
echo "════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo "  1. Review changes: git diff"
echo "  2. Commit changes: git commit -am 'Replace Persian name with IgniteStack'"
echo "  3. Push changes: git push"
echo ""
