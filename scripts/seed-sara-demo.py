#!/usr/bin/env python3
"""
Idempotent seed script for Sara Studio (sara.craftshop / studio_sarabagheri).

Populates both:
  1. Saleor GraphQL API (3.23.56):
     - Attributes (product attributes)
     - 6 Product Types
     - 6 Categories + Subcategories (matching CMS slugs)
     - 5 Collections
     - 29 Real Sara Studio products with variants, IRT placeholder prices & realistic stock
  2. ar-cms / Strapi-compatible CMS API:
     - Cleanup of leftover Test / Artemify entries (optional, enabled by default)
     - 6 Categories (exact same slugs & taxonomy as Saleor)
     - Product Showcase entries (featured items)
     - 3 Editorial Articles (published)
     - `home` page (exact 11-block layout using valid page.json / ComponentMap.tsx blocks)
     - 6 Category / Landing subpages (matching the exact 6 Saleor & CMS category slugs)
     - Publishes all created/updated CMS entries

Pure Python 3 stdlib (zero external dependencies).
Does NOT generate or download images; outputs a Markdown upload & review checklist.

Usage:
  # Preview everything without touching live servers
  python3 scripts/seed-sara-demo.py --dry-run

  # Seed live servers (credentials via env vars only; never hardcode!)
  SALEOR_API_URL=https://api-saleor.artemify.cloud/graphql/ \\
  SALEOR_TOKEN=... \\
  CMS_API_URL=https://cms.artemify.cloud \\
  CMS_TOKEN=... \\
  python3 scripts/seed-sara-demo.py --checklist-out sara-demo-checklist.md

  # Or use email/password login instead of tokens:
  SALEOR_EMAIL=... SALEOR_PASSWORD=... \\
  CMS_EMAIL=... CMS_PASSWORD=... \\
  python3 scripts/seed-sara-demo.py
"""

from __future__ import annotations

import argparse
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple


# ==============================================================================
# Constants & Brand Rules
# ==============================================================================

REAL_BRANDS = ["DMC", "Anchor", "Nurge", "Tulips"]
DEFAULT_SALEOR_URL = "https://api-saleor.artemify.cloud/graphql/"
DEFAULT_CMS_URL = "https://cms.artemify.cloud"
CURRENCY_LABEL = "IRT"

# Saleor product attributes (only created/assigned cleanly if missing)
ATTRIBUTE_DEFS: List[Dict[str, Any]] = [
    {
        "slug": "sara-brand",
        "name": "برند",
        "inputType": "DROPDOWN",
        "values": REAL_BRANDS,
    },
    {
        "slug": "sara-color-code",
        "name": "کد رنگ",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-color-family",
        "name": "خانواده رنگ",
        "inputType": "DROPDOWN",
        "values": ["سفید و کرم", "خردلی و زرد", "سبز و زیتونی", "آبی و نیلی", "صورتی و گل‌بهی", "قرمز و زرشکی", "چند‌رنگ و پاستلی", "طبیعی و چوبی"],
    },
    {
        "slug": "sara-strands-length",
        "name": "تعداد لا و متراژ",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-size-dimensions",
        "name": "سایز و ابعاد",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-material",
        "name": "جنس",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-pattern-color",
        "name": "طرح و رنگ",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-unit",
        "name": "واحد فروش",
        "inputType": "DROPDOWN",
        "values": ["نیم متر", "یک متر", "کلاف", "عدد", "بسته"],
    },
    {
        "slug": "sara-size",
        "name": "سایز لباس",
        "inputType": "DROPDOWN",
        "values": ["36", "38", "40", "42", "44", "46", "فری‌سایز"],
    },
    {
        "slug": "sara-fabric-type",
        "name": "جنس پارچه",
        "inputType": "DROPDOWN",
        "values": ["لنین", "هازان"],
    },
    {
        "slug": "sara-thread-brand",
        "name": "نخ استفاده‌شده",
        "inputType": "DROPDOWN",
        "values": ["DMC", "Anchor"],
    },
    {
        "slug": "sara-lead-time",
        "name": "زمان آماده‌سازی",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
    {
        "slug": "sara-order-mode",
        "name": "نحوه سفارش",
        "inputType": "DROPDOWN",
        "values": ["آماده ارسال", "سفارشی"],
    },
    {
        "slug": "sara-availability-mode",
        "name": "وضعیت اثر",
        "inputType": "DROPDOWN",
        "values": ["تک‌نسخه", "قابل سفارش"],
    },
    {
        "slug": "sara-skill-level",
        "name": "سطح مهارت",
        "inputType": "DROPDOWN",
        "values": ["مبتدی", "متوسط"],
    },
    {
        "slug": "sara-pack-contents",
        "name": "اقلام داخل پک",
        "inputType": "PLAIN_TEXT",
        "values": [],
    },
]

# 6 Saleor Product Types
PRODUCT_TYPES: List[Dict[str, Any]] = [
    {
        "slug": "embroidery-thread",
        "name": "نخ و کلاف گلدوزی",
        "hasVariants": True,
        "productAttributes": ["sara-brand", "sara-color-code", "sara-color-family", "sara-strands-length"],
        "variantAttributes": [],
    },
    {
        "slug": "tools-and-haberdashery",
        "name": "ابزار و خرازی",
        "hasVariants": True,
        "productAttributes": ["sara-brand", "sara-size-dimensions", "sara-material", "sara-pattern-color"],
        "variantAttributes": [],
    },
    {
        "slug": "fabric",
        "name": "پارچه",
        "hasVariants": True,
        "productAttributes": ["sara-material", "sara-color-family", "sara-unit"],
        "variantAttributes": [],
    },
    {
        "slug": "handmade-apparel",
        "name": "پوشاک دست‌دوز",
        "hasVariants": True,
        "productAttributes": ["sara-size", "sara-fabric-type", "sara-thread-brand", "sara-lead-time", "sara-order-mode"],
        "variantAttributes": [],
    },
    {
        "slug": "handmade-accessory",
        "name": "اکسسوری و تابلو دست‌دوز",
        "hasVariants": True,
        "productAttributes": ["sara-material", "sara-size-dimensions", "sara-thread-brand", "sara-lead-time", "sara-availability-mode"],
        "variantAttributes": [],
    },
    {
        "slug": "kit-and-book",
        "name": "کیت و کتاب",
        "hasVariants": True,
        "productAttributes": ["sara-skill-level", "sara-pack-contents"],
        "variantAttributes": [],
    },
]

# 6 Main Categories + Subcategories (EXACT SAME 6 slugs used in Strapi/ar-cms!)
CATEGORIES: List[Dict[str, Any]] = [
    {
        "slug": "threads-and-needles",
        "name": "نخ و سوزن",
        "icon": "scissors",
        "description": "نخ‌های اصیل DMC و Anchor، کارت رنگ و پالت‌های چیده، سوزن‌های تخصصی گلدوزی و شماره‌دوزی و سوزن‌نخ‌کن.",
        "children": [
            {"slug": "dmc-thread", "name": "نخ DMC"},
            {"slug": "anchor-thread", "name": "نخ Anchor"},
            {"slug": "color-cards-palettes", "name": "کارت رنگ و پالت"},
            {"slug": "dmc-needles", "name": "سوزن تخصصی DMC"},
            {"slug": "needle-threaders", "name": "سوزن‌نخ‌کن"},
        ],
    },
    {
        "slug": "hoops-and-tools",
        "name": "کارگاه و ابزار دوخت",
        "icon": "circle-dot",
        "description": "کارگاه‌های مربع و طرح چوب Nurge، کارگاه‌های Tulips، کارگاه ژله‌ای دیوارکوب، قیچی‌های وینتیج، خودکار حرارتی و مترهای دقیق.",
        "children": [
            {"slug": "nurge-square-hoops", "name": "کارگاه مربع نورگه"},
            {"slug": "nurge-wood-effect-hoops", "name": "کارگاه طرح چوب نورگه"},
            {"slug": "tulips-hoops", "name": "کارگاه تولیپس"},
            {"slug": "jelly-wall-hoops", "name": "کارگاه ژله‌ای دیوارکوب"},
            {"slug": "plastic-mini-hoops", "name": "کارگاه پلاستیکی و کوچک"},
            {"slug": "vintage-scissors", "name": "قیچی‌های وینتیج"},
            {"slug": "heat-erasable-pens-rulers", "name": "خودکار حرارتی و خط‌کش"},
            {"slug": "japanese-fancy-tapes", "name": "مترهای ژاپنی و فانتزی"},
        ],
    },
    {
        "slug": "storage-and-collectibles",
        "name": "قوطی، بوبین و نظم‌دهنده",
        "icon": "box",
        "description": "بوبین‌های گل‌دار، قوطی‌های فلزی کشویی و گرد، جعبه نظم‌دهنده پاستلی، قوطی‌های فصلی کریسمس و انگشتدانه چینی آنتیک.",
        "children": [
            {"slug": "floral-bobbins", "name": "بوبین گل‌دار"},
            {"slug": "slide-needle-tins", "name": "قوطی فلزی کشویی سوزن"},
            {"slug": "round-pocket-tins", "name": "قوطی گرد جیبی و فانتزی"},
            {"slug": "pastel-organizer-boxes", "name": "جعبه نظم‌دهنده پاستلی"},
            {"slug": "christmas-seasonal-tins", "name": "قوطی‌های کریسمسی و فصلی"},
            {"slug": "antique-thimbles-needle-minders", "name": "انگشتدانه چینی آنتیک و مگنت سوزن"},
        ],
    },
    {
        "slug": "fabrics-and-books",
        "name": "پارچه، دکمه و کتاب",
        "icon": "book-open",
        "description": "پارچه هازان مناسب شماره‌دوزی، دکمه‌های رنگی، قرقره‌های چوبی، کتاب‌های آموزشی شماره‌دوزی و اکسسوری میز کار.",
        "children": [
            {"slug": "hazan-fabric", "name": "پارچه هازان"},
            {"slug": "colored-buttons", "name": "دکمه‌های رنگی"},
            {"slug": "wooden-spools", "name": "قرقره چوبی"},
            {"slug": "cross-stitch-books", "name": "کتاب شماره‌دوزی"},
            {"slug": "desk-mugs-accessories", "name": "ماگ و اکسسوری میز کار"},
        ],
    },
    {
        "slug": "studio-handmade",
        "name": "آثار دست‌دوز و سفارش اختصاصی",
        "icon": "flower-2",
        "description": "پیراهن‌های لنین گلدوزی‌شده، یقه‌های دست‌دوز، تابلوها و دیوارکوب‌های شماره‌دوزی و بند عینک‌های دوخته‌شده در استودیو سارا باقری.",
        "children": [
            {"slug": "linen-shirts", "name": "پیراهن‌های لنین"},
            {"slug": "handmade-collars", "name": "یقه‌های دست‌دوز"},
            {"slug": "cross-stitch-embroidery-hoops", "name": "تابلو و دیوارکوب شماره‌دوزی و گلدوزی"},
            {"slug": "embroidered-eyeglass-cords", "name": "بند عینک گلدوزی‌شده"},
        ],
    },
    {
        "slug": "start-here",
        "name": "نقطه شروع و کیت مبتدی",
        "icon": "compass",
        "description": "پک‌های آماده و فهرست‌های پیشنهادی برای کسانی که می‌خواهند اولین کار گلدوزی یا شماره‌دوزی خودشان را بدون سردرگمی شروع کنند.",
        "children": [
            {"slug": "starter-packs", "name": "پک‌ها و لیست‌های پیشنهادی شروع"},
        ],
    },
]

# 5 Saleor Collections
COLLECTIONS: List[Dict[str, Any]] = [
    {
        "slug": "popular-items",
        "name": "محبوب‌ترین‌های سارا استادیو",
        "description": "پرانتخاب‌ترین نخ‌ها، کارگاه‌ها و ابزارهایی که همراه همیشگی میز دوخت مشتری‌های ما هستند.",
    },
    {
        "slug": "new-arrivals",
        "name": "تازه‌رسیده‌ها و کالکشن‌های فصلی",
        "description": "جدیدترین ابزارهای وارداتی، پالت‌های رنگی تازه و قوطی‌های فصلی اضافه شده به فروشگاه.",
    },
    {
        "slug": "limited-collectibles",
        "name": "تک‌نسخه‌ها و آثار محدود",
        "description": "آثار تک‌نسخه استودیو، انگشتدانه‌های آنتیک انگلیسی و قوطی‌های فصلی با موجودی بسیار محدود.",
    },
    {
        "slug": "starter-kit",
        "name": "پیشنهاد شروع گلدوزی",
        "description": "هر چیزی که برای شروع مرتب و بی‌دردسر اولین گلدوزی یا شماره‌دوزی لازم دارید.",
    },
    {
        "slug": "handmade-studio",
        "name": "آثار دست‌دوز استودیو",
        "description": "پوشاک، یقه‌ها، دیوارکوب‌ها و اکسسوری‌های دست‌دوز طراحی و دوخته‌شده در studio_sarabagheri.",
    },
]

# 29 Real Sara Studio Products (ALL prices are placeholder IRT to review with Sara!)
PRODUCTS: List[Dict[str, Any]] = [
    # --- threads-and-needles (5 products) ---
    {
        "slug": "dmc-mouline-thread-6-strand",
        "name": "نخ مولینه ۶ لا DMC فرانسه (کلاف ۸ متری)",
        "productType": "embroidery-thread",
        "category": "dmc-thread",
        "collections": ["popular-items", "starter-kit"],
        "description": "نخ پنبه‌ای مرسریزه ۶ لا DMC با درخشش نرم و ثبات رنگ بالا، مناسب گلدوزی روی لباس، دیوارکوب و شماره‌دوزی دقیق. در هر کلاف ۸ متر نخ وجود دارد و می‌توانید دقیقاً بر اساس شماره رنگ مورد نیازتان انتخاب کنید.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-color-code": "B5200 / 310 / 3347 / 726",
            "sara-color-family": "چند‌رنگ و پاستلی",
            "sara-strands-length": "۶ لا — ۸ متر",
        },
        "variants": [
            {"sku": "SARA-DMC-B5200", "name": "سفید برفی (کد B5200)", "price": 75000, "stock": 48},
            {"sku": "SARA-DMC-310", "name": "مشکی کلاسیک (کد 310)", "price": 75000, "stock": 52},
            {"sku": "SARA-DMC-3347", "name": "سبز زیتونی برگ (کد 3347)", "price": 75000, "stock": 30},
            {"sku": "SARA-DMC-726", "name": "زرد آفتابگردان (کد 726)", "price": 75000, "stock": 24},
            {"sku": "SARA-DMC-3716", "name": "صورتی ملایم گل‌بهی (کد 3716)", "price": 75000, "stock": 18},
        ],
    },
    {
        "slug": "anchor-stranded-cotton-thread",
        "name": "نخ ۶ لا Anchor (کلاف ۸ متری)",
        "productType": "embroidery-thread",
        "category": "anchor-thread",
        "collections": ["popular-items"],
        "description": "نخ پنبه‌ای دو‌بار مرسریزه Anchor با بافت لطیف و کم‌پرز. انتخابی خوش‌دست برای ترکیب سایه‌روشن‌های گیاهی، شماره‌دوزی کلاسیک و دوخت‌های ظریف روی پارچه لنین.",
        "attrs": {
            "sara-brand": "Anchor",
            "sara-color-code": "1 / 403 / 266 / 302",
            "sara-color-family": "سبز و زیتونی",
            "sara-strands-length": "۶ لا — ۸ متر",
        },
        "variants": [
            {"sku": "SARA-ANC-001", "name": "سفید صدفی (کد 1)", "price": 62000, "stock": 40},
            {"sku": "SARA-ANC-403", "name": "مشکی عمیق (کد 403)", "price": 62000, "stock": 36},
            {"sku": "SARA-ANC-266", "name": "سبز مریم‌گلی (کد 266)", "price": 62000, "stock": 22},
            {"sku": "SARA-ANC-302", "name": "خردلی گرم (کد 302)", "price": 62000, "stock": 19},
        ],
    },
    {
        "slug": "dmc-printed-color-card-and-spring-palette",
        "name": "کارت رنگ چاپی و پالت آماده بهاره DMC",
        "productType": "embroidery-thread",
        "category": "color-cards-palettes",
        "collections": ["new-arrivals"],
        "description": "مجموعه راهنمای دقیق کدهای رنگی DMC برای انتخاب هارمونی پیش از شروع طرح، همراه با گزینه پالت ۱۰ کلافی بهاره بر پایه طیف سبز مریم‌گلی، کرم و گل‌بهی.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-color-code": "مجموعه انتخابی",
            "sara-color-family": "چند‌رنگ و پاستلی",
            "sara-strands-length": "کارت مرجع یا پک ۱۰ کلاف",
        },
        "variants": [
            {"sku": "SARA-DMC-CARD", "name": "کارت رنگ مرجع چاپی", "price": 490000, "stock": 12},
            {"sku": "SARA-DMC-PAL-SPR", "name": "پالت آماده ۱۰ کلافی بهاره", "price": 720000, "stock": 9},
        ],
    },
    {
        "slug": "dmc-embroidery-tapestry-needles",
        "name": "بسته سوزن تخصصی گلدوزی و شماره‌دوزی DMC",
        "productType": "tools-and-haberdashery",
        "category": "dmc-needles",
        "collections": ["popular-items", "starter-kit"],
        "description": "سوزن‌های فولادی با سوراخ کشیده و سطح صیقلی DMC؛ مدل نوک‌تیز برای گلدوزی روی پارچه لنین و مدل نوک‌گرد (تاپستری) برای شماره‌دوزی منظم روی پارچه هازان بدون آسیب به تار و پود.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "شماره ۳ تا ۹ (گلدوزی) / ۲۴ و ۲۶ (شماره‌دوزی)",
            "sara-material": "فولاد آبکاری‌شده",
            "sara-pattern-color": "نقره‌ای",
        },
        "variants": [
            {"sku": "SARA-NDL-EMB", "name": "گلدوزی نوک‌تیز (سایز ۳ تا ۹)", "price": 195000, "stock": 28},
            {"sku": "SARA-NDL-TAP24", "name": "شماره‌دوزی نوک‌گرد (سایز ۲۴)", "price": 185000, "stock": 22},
            {"sku": "SARA-NDL-TAP26", "name": "شماره‌دوزی نوک‌گرد (سایز ۲۶)", "price": 185000, "stock": 17},
        ],
    },
    {
        "slug": "minimal-metal-needle-threader",
        "name": "سوزن‌نخ‌کن فلزی دوکاره و کلاسیک",
        "productType": "tools-and-haberdashery",
        "category": "needle-threaders",
        "collections": ["starter-kit"],
        "description": "ابزار سبک و بادوام برای عبور دادن سریع نخ‌های چندلا از سوراخ سوزن‌های ظریف گلدوزی و شماره‌دوزی، بدون ریش‌ریش شدن سر نخ.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "۵ سانتی‌متر",
            "sara-material": "فلز سبک",
            "sara-pattern-color": "برنزی و نقره‌ای",
        },
        "variants": [
            {"sku": "SARA-THR-01", "name": "مدل کلاسیک سیم‌دار", "price": 68000, "stock": 35},
            {"sku": "SARA-THR-02", "name": "مدل صفحه‌ای مقاوم", "price": 115000, "stock": 16},
        ],
    },

    # --- hoops-and-tools (8 products) ---
    {
        "slug": "nurge-square-embroidery-hoop",
        "name": "کارگاه مربع کششی Nurge (نورگه)",
        "productType": "tools-and-haberdashery",
        "category": "nurge-square-hoops",
        "collections": ["popular-items", "starter-kit"],
        "description": "کارگاه مربع محبوب نورگه با فریم محکم و لبه قفل‌دار که کشش پارچه را هنگام گلدوزی و شماره‌دوزی کاملاً یکنواخت نگه می‌دارد و گوشه‌های کار را آزاد می‌گذارد.",
        "attrs": {
            "sara-brand": "Nurge",
            "sara-size-dimensions": "شماره ۱ تا ۴",
            "sara-material": "پلاستیک فشرده با پیچ فلزی",
            "sara-pattern-color": "کرم، سبز مریم‌گلی، صورتی پاستلی",
        },
        "variants": [
            {"sku": "SARA-NRG-SQ1", "name": "شماره ۱ (۹.۵×۱۱ سانتی‌متر) — کرم", "price": 260000, "stock": 18},
            {"sku": "SARA-NRG-SQ2", "name": "شماره ۲ (۱۴.۵×۱۶.۵ سانتی‌متر) — سبز مریم‌گلی", "price": 320000, "stock": 22},
            {"sku": "SARA-NRG-SQ3", "name": "شماره ۳ (۱۹.۵×۲۲ سانتی‌متر) — کرم", "price": 395000, "stock": 14},
            {"sku": "SARA-NRG-SQ4", "name": "شماره ۴ (۲۵×۲۸ سانتی‌متر) — صورتی پاستلی", "price": 470000, "stock": 8},
        ],
    },
    {
        "slug": "nurge-wood-effect-display-hoop",
        "name": "کارگاه طرح چوب دیوارکوب Nurge (نورگه)",
        "productType": "tools-and-haberdashery",
        "category": "nurge-wood-effect-hoops",
        "collections": ["popular-items"],
        "description": "فریم طرح چوب با ظاهر گرم و قلاب برنجی آماده آویختن؛ گزینه‌ای تمیز برای قاب کردن نهایی دیوارکوب‌های گلدوزی و شماره‌دوزی.",
        "attrs": {
            "sara-brand": "Nurge",
            "sara-size-dimensions": "قطر ۱۵ و ۱۹ سانتی‌متر",
            "sara-material": "فریم طرح چوب انعطاف‌پذیر",
            "sara-pattern-color": "گردویی روشن",
        },
        "variants": [
            {"sku": "SARA-NRG-WD15", "name": "گرد ۱۵ سانتی‌متر", "price": 245000, "stock": 20},
            {"sku": "SARA-NRG-WD19", "name": "گرد ۱۹ سانتی‌متر", "price": 295000, "stock": 15},
            {"sku": "SARA-NRG-WDOV", "name": "بیضی ۱۸×۱۳ سانتی‌متر", "price": 285000, "stock": 11},
        ],
    },
    {
        "slug": "tulips-embroidery-hoop",
        "name": "کارگاه دوخت حرفه‌ای Tulips (تولیپس)",
        "productType": "tools-and-haberdashery",
        "category": "tulips-hoops",
        "collections": ["new-arrivals"],
        "description": "کارگاه خوش‌ساخت Tulips با بافت داخلی ضدلغزش و پیچ تنظیم روان که بدون ایجاد خط افتادگی شدید روی پارچه لنین، کار را محکم نگه می‌دارد.",
        "attrs": {
            "sara-brand": "Tulips",
            "sara-size-dimensions": "۱۵ و ۲۰ سانتی‌متر",
            "sara-material": "پلیمر مقاوم",
            "sara-pattern-color": "کرم و زیتونی",
        },
        "variants": [
            {"sku": "SARA-TUL-15", "name": "قطر ۱۵ سانتی‌متر — کرم", "price": 340000, "stock": 14},
            {"sku": "SARA-TUL-20", "name": "قطر ۲۰ سانتی‌متر — زیتونی", "price": 410000, "stock": 10},
        ],
    },
    {
        "slug": "jelly-wall-frame-hoop",
        "name": "کارگاه ژله‌ای دیوارکوب",
        "productType": "tools-and-haberdashery",
        "category": "jelly-wall-hoops",
        "collections": ["new-arrivals"],
        "description": "فریم سبک و انعطاف‌پذیر در رنگ‌های پاستلی برای قاب‌گرفتن آثار کوچک، هدیه‌های دست‌دوز و چیدمان دیوارکوب‌های ترکیبی.",
        "attrs": {
            "sara-brand": "Nurge",
            "sara-size-dimensions": "۱۲ و ۱۷ سانتی‌متر",
            "sara-material": "رزین/پلاستیک نرم ژله‌ای",
            "sara-pattern-color": "کرم، سبز روشن، گل‌بهی",
        },
        "variants": [
            {"sku": "SARA-JEL-12", "name": "قطر ۱۲ سانتی‌متر — کرم", "price": 175000, "stock": 19},
            {"sku": "SARA-JEL-17", "name": "قطر ۱۷ سانتی‌متر — سبز روشن", "price": 215000, "stock": 15},
        ],
    },
    {
        "slug": "plastic-mini-hoop-set",
        "name": "کارگاه پلاستیکی کوچک (مناسب مبتدی و جاکلیدی)",
        "productType": "tools-and-haberdashery",
        "category": "plastic-mini-hoops",
        "collections": ["starter-kit"],
        "description": "کارگاه‌های سبک و اقتصادی برای تمرین دوخت‌های پایه، کار با کودکان و ساخت آویز یا گل‌سینه‌های کوچک گلدوزی‌شده.",
        "attrs": {
            "sara-brand": "Tulips",
            "sara-size-dimensions": "۸ و ۱۱ سانتی‌متر",
            "sara-material": "پلاستیک سبک",
            "sara-pattern-color": "پاستلی",
        },
        "variants": [
            {"sku": "SARA-MIN-08", "name": "قطر ۸ سانتی‌متر", "price": 98000, "stock": 26},
            {"sku": "SARA-MIN-11", "name": "قطر ۱۱ سانتی‌متر", "price": 125000, "stock": 21},
        ],
    },
    {
        "slug": "vintage-embroidery-scissors",
        "name": "قیچی گلدوزی وینتیج با تیغه ظریف",
        "productType": "tools-and-haberdashery",
        "category": "vintage-scissors",
        "collections": ["popular-items", "new-arrivals"],
        "description": "قیچی کوچک با نوک تیز و برش دقیق تا نزدیک‌ترین نقطه به گره پشت کار؛ طراحی کلاسیک و خوش‌دست برای میز دوخت.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "۱۱.۵ سانتی‌متر",
            "sara-material": "استیل ضدزنگ",
            "sara-pattern-color": "طلایی کهنه / نقره‌ای",
        },
        "variants": [
            {"sku": "SARA-SCI-STORK", "name": "طرح لک‌لک طلایی کهنه", "price": 465000, "stock": 11},
            {"sku": "SARA-SCI-FLORAL", "name": "طرح گل‌برجسته نقره‌ای", "price": 495000, "stock": 9},
        ],
    },
    {
        "slug": "heat-erasable-pen-and-clear-ruler",
        "name": "خودکار حرارتی انتقال طرح و خط‌کش شفاف دوخت",
        "productType": "tools-and-haberdashery",
        "category": "heat-erasable-pens-rulers",
        "collections": ["starter-kit"],
        "description": "جوهر خودکار حرارتی با یک حرکت ملایم سشوار یا اتو کاملاً محو می‌شود و هیچ اثری روی پارچه روشن باقی نمی‌گذارد. همراه با گزینه خط‌کش درجه‌بندی‌شده شفاف برای مرکزگذاری دقیق طرح.",
        "attrs": {
            "sara-brand": "Tulips",
            "sara-size-dimensions": "نوک ۰.۵ میلی‌متر / خط‌کش ۱۵ سانتی‌متر",
            "sara-material": "جوهر حرارتی / اکریلیک شفاف",
            "sara-pattern-color": "آبی، سفید (برای پارچه تیره)، مشکی",
        },
        "variants": [
            {"sku": "SARA-PEN-BLU", "name": "خودکار حرارتی آبی", "price": 110000, "stock": 30},
            {"sku": "SARA-PEN-WHT", "name": "خودکار حرارتی سفید (پارچه تیره)", "price": 125000, "stock": 18},
            {"sku": "SARA-RUL-15", "name": "خط‌کش شفاف مرکزگذار ۱۵ سانتی‌متر", "price": 145000, "stock": 15},
        ],
    },
    {
        "slug": "japanese-fancy-measuring-tape",
        "name": "متر پارچه‌ای جمع‌شو ژاپنی و فانتزی",
        "productType": "tools-and-haberdashery",
        "category": "japanese-fancy-tapes",
        "collections": ["new-arrivals"],
        "description": "متر دقیق ۱۵۰ سانتی‌متری با مکانیزم جمع‌شو دکمه‌ای و چاپ واضح اعداد، مناسب اندازه‌گیری برش پارچه هازان، لنین و قاب کارگاه.",
        "attrs": {
            "sara-brand": "Tulips",
            "sara-size-dimensions": "۱۵۰ سانتی‌متر",
            "sara-material": "پلی‌استر نرم با بدنه مات",
            "sara-pattern-color": "کرم گل‌دار / زیتونی ساده",
        },
        "variants": [
            {"sku": "SARA-TAPE-CRM", "name": "طرح کرم گل‌دار", "price": 185000, "stock": 16},
            {"sku": "SARA-TAPE-OLV", "name": "طرح زیتونی ساده", "price": 175000, "stock": 12},
        ],
    },

    # --- storage-and-collectibles (6 products) ---
    {
        "slug": "floral-cardboard-thread-bobbins",
        "name": "بسته بوبین گل‌دار نظم‌دهنده نخ (۵۰ عددی)",
        "productType": "tools-and-haberdashery",
        "category": "floral-bobbins",
        "collections": ["popular-items", "starter-kit"],
        "description": "بوبین‌های مقوایی ضخیم با چاپ لطیف گل‌دار و جای مشخص برای نوشتن شماره رنگ DMC یا Anchor، تا نخ‌های باقی‌مانده هیچ‌وقت گره نخورند.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "بسته ۵۰ عددی",
            "sara-material": "مقوای ضخیم لمینت مات",
            "sara-pattern-color": "گل‌های بهاری کرم و سبز",
        },
        "variants": [
            {"sku": "SARA-BOB-FL50", "name": "بسته ۵۰ عددی گل‌دار", "price": 165000, "stock": 34},
            {"sku": "SARA-BOB-RNG", "name": "بسته ۵۰ عددی + حلقه فلزی اتصال", "price": 210000, "stock": 20},
        ],
    },
    {
        "slug": "slide-metal-needle-tin",
        "name": "قوطی فلزی کشویی نگهداری سوزن",
        "productType": "tools-and-haberdashery",
        "category": "slide-needle-tins",
        "collections": ["popular-items"],
        "description": "قوطی فلزی تخت و جیبی با درب کشویی روان؛ اندازه دقیق آن مانع گم شدن سوزن‌ها داخل کیف ابزار می‌شود.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "۶×۳.۵ سانتی‌متر",
            "sara-material": "فلز لاکی مات",
            "sara-pattern-color": "زیتونی گیاهی / کرم کلاسیک",
        },
        "variants": [
            {"sku": "SARA-TIN-SL-OLV", "name": "طرح برگ زیتونی", "price": 148000, "stock": 18},
            {"sku": "SARA-TIN-SL-CRM", "name": "طرح گل‌های کرم", "price": 148000, "stock": 15},
        ],
    },
    {
        "slug": "round-pocket-storage-tin",
        "name": "قوطی گرد جیبی و فانتزی مخصوص دکمه و سوزن",
        "productType": "tools-and-haberdashery",
        "category": "round-pocket-tins",
        "collections": ["new-arrivals"],
        "description": "قوطی گرد کوچک با درب کیپ برای نگهداری دکمه‌های ریز، سنجاق، مهره‌ها یا چند سوزن دم‌دستی کنار مبل و سفر.",
        "attrs": {
            "sara-brand": "Anchor",
            "sara-size-dimensions": "قطر ۷ سانتی‌متر",
            "sara-material": "فلز چاپ‌دار",
            "sara-pattern-color": "چاپ گیاهی و کلاسیک",
        },
        "variants": [
            {"sku": "SARA-TIN-RD-BOT", "name": "طرح بوتانیکال سبز", "price": 175000, "stock": 14},
            {"sku": "SARA-TIN-RD-ROS", "name": "طرح رز کمرنگ", "price": 175000, "stock": 11},
        ],
    },
    {
        "slug": "pastel-thread-organizer-box",
        "name": "جعبه نظم‌دهنده پاستلی نخ و بوبین (۲۴ خانه)",
        "productType": "tools-and-haberdashery",
        "category": "pastel-organizer-boxes",
        "collections": ["popular-items"],
        "description": "جعبه سبک ۲۴ خانه با دیواره جداشونده که تا حدود ۱۲۰ بوبین نخ یا ترکیبی از قیچی، سوزن و متر را مرتب کنار هم نگه می‌دارد.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "۲۰×۱۳×۳.۵ سانتی‌متر (۲۴ خانه)",
            "sara-material": "پلی‌پروپیلن مات پاستلی",
            "sara-pattern-color": "سبز مریم‌گلی / کرم شیری",
        },
        "variants": [
            {"sku": "SARA-BOX-SGE", "name": "سبز مریم‌گلی", "price": 385000, "stock": 13},
            {"sku": "SARA-BOX-CRM", "name": "کرم شیری", "price": 385000, "stock": 10},
        ],
    },
    {
        "slug": "christmas-seasonal-collectible-tin",
        "name": "قوطی فلزی فصلی کریسمسی (نسخه محدود)",
        "productType": "tools-and-haberdashery",
        "category": "christmas-seasonal-tins",
        "collections": ["limited-collectibles", "new-arrivals"],
        "description": "قوطی‌های کلکسیونی فصلی با تصویرسازی‌های زمستانی و رنگ‌های گرم زرشکی و کاجی. مناسب نگهداری ابزارهای خاص یا هدیه دادن به یک دوست اهل دوخت.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "۱۲×۸ سانتی‌متر",
            "sara-material": "فلز برجسته لاکی",
            "sara-pattern-color": "قرمز کاجی / کرم برفی",
        },
        "variants": [
            {"sku": "SARA-TIN-XMAS-PINE", "name": "طرح کلبه کاجی", "price": 360000, "stock": 4},
            {"sku": "SARA-TIN-XMAS-SNOW", "name": "طرح برف و توت‌قرمز", "price": 360000, "stock": 6},
            {"sku": "SARA-TIN-XMAS-TREE", "name": "طرح کاج طلایی", "price": 360000, "stock": 3},
        ],
    },
    {
        "slug": "antique-porcelain-thimble-and-minder",
        "name": "انگشتدانه چینی آنتیک انگلیسی و مگنت سوزن",
        "productType": "handmade-accessory",
        "category": "antique-thimbles-needle-minders",
        "collections": ["limited-collectibles"],
        "description": "انگشتدانه‌های چینی کلکسیونی با نقش‌های کلاسیک گل و حاشیه طلایی همراه با گزینه مگنت سوزن با آهنربای قوی که سوزن را روی کارگاه نگه می‌دارد.",
        "attrs": {
            "sara-material": "چینی استخوانی / مگنت لعاب‌دار",
            "sara-size-dimensions": "ارتفاع ۲.۸ سانتی‌متر",
            "sara-thread-brand": "DMC",
            "sara-lead-time": "آماده ارسال",
            "sara-availability-mode": "تک‌نسخه",
        },
        "variants": [
            {"sku": "SARA-THM-ANT1", "name": "انگشتدانه چینی طرح رز آبی", "price": 680000, "stock": 2},
            {"sku": "SARA-THM-ANT2", "name": "انگشتدانه چینی طرح بنفشه", "price": 720000, "stock": 1},
            {"sku": "SARA-MND-LEAF", "name": "مگنت سوزن برگ زیتونی", "price": 295000, "stock": 3},
        ],
    },

    # --- fabrics-and-books (5 products) ---
    {
        "slug": "hazan-cross-stitch-fabric",
        "name": "پارچه هازان مخصوص شماره‌دوزی و گلدوزی (عرض ۱۵۰)",
        "productType": "fabric",
        "category": "hazan-fabric",
        "collections": ["popular-items", "starter-kit"],
        "description": "پارچه هازان با بافت منظم و خوش‌ایست، مناسب شماره‌دوزی‌های تمیز، دوخت رومیزی، کیف و دیوارکوب. در برش‌های نیم‌متری و یک‌متری ارسال می‌شود.",
        "attrs": {
            "sara-material": "هازان",
            "sara-color-family": "سفید و کرم",
            "sara-unit": "نیم متر",
        },
        "variants": [
            {"sku": "SARA-FAB-HZ-CRM-05", "name": "کرم طبیعی — نیم متر", "price": 240000, "stock": 25},
            {"sku": "SARA-FAB-HZ-CRM-10", "name": "کرم طبیعی — یک متر", "price": 460000, "stock": 18},
            {"sku": "SARA-FAB-HZ-SGE-05", "name": "سبز مریم‌گلی — نیم متر", "price": 250000, "stock": 14},
            {"sku": "SARA-FAB-HZ-OAT-05", "name": "جو‌دوسر روشن — نیم متر", "price": 250000, "stock": 16},
        ],
    },
    {
        "slug": "colored-wood-and-matte-buttons",
        "name": "مجموعه دکمه‌های رنگی چوبی و مات (بسته ۱۲ عددی)",
        "productType": "tools-and-haberdashery",
        "category": "colored-buttons",
        "collections": ["new-arrivals"],
        "description": "دکمه‌های کوچک و خوش‌رنگ با الهام از پالت‌های طبیعی، مناسب تزیین یقه‌های دست‌دوز، پیراهن‌های لنین و کاردستی‌های پارچه‌ای.",
        "attrs": {
            "sara-brand": "Anchor",
            "sara-size-dimensions": "قطر ۱۱ و ۱۵ میلی‌متر",
            "sara-material": "چوب طبیعی و رزین مات",
            "sara-pattern-color": "کرم، خردلی، زیتونی، گل‌بهی",
        },
        "variants": [
            {"sku": "SARA-BTN-NAT12", "name": "پک ۱۲ عددی رنگ‌های خاکی و کرم", "price": 135000, "stock": 20},
            {"sku": "SARA-BTN-PAS12", "name": "پک ۱۲ عددی پاستلی بهاره", "price": 145000, "stock": 16},
        ],
    },
    {
        "slug": "wooden-vintage-thread-spools",
        "name": "قرقره چوبی کلاسیک میز دوخت (بسته ۶ عددی)",
        "productType": "tools-and-haberdashery",
        "category": "wooden-spools",
        "collections": ["new-arrivals"],
        "description": "قرقره‌های چوبی تراش‌خورده با پرداخت مات برای پیچیدن نخ‌های خاص، روبان‌های باریک و چیدمان آرام میز کار.",
        "attrs": {
            "sara-brand": "Nurge",
            "sara-size-dimensions": "ارتفاع ۵ سانتی‌متر",
            "sara-material": "چوب طبیعی پرداخت‌شده",
            "sara-pattern-color": "چوبی طبیعی",
        },
        "variants": [
            {"sku": "SARA-SPL-6", "name": "بسته ۶ عددی طبیعی", "price": 240000, "stock": 15},
        ],
    },
    {
        "slug": "botanical-cross-stitch-pattern-book",
        "name": "کتاب آموزشی و الگوی شماره‌دوزی گیاهی",
        "productType": "kit-and-book",
        "category": "cross-stitch-books",
        "collections": ["popular-items", "starter-kit"],
        "description": "مجموعه‌ای از پترن‌های ظریف گل و برگ همراه با جدول رنگ‌بندی پیشنهادی DMC و راهنمای ساده شروع برای هنرجوهای مبتدی تا متوسط.",
        "attrs": {
            "sara-skill-level": "مبتدی",
            "sara-pack-contents": "الگوهای چاپی رنگی، جدول کد نخ DMC، راهنمای شروع",
        },
        "variants": [
            {"sku": "SARA-BOOK-BOT1", "name": "جلد اول — نقش‌های گیاهی و ساده", "price": 690000, "stock": 9},
        ],
    },
    {
        "slug": "studio-ceramic-desk-mug",
        "name": "ماگ سرامیکی میز کار (طرح آرام گیاهی)",
        "productType": "tools-and-haberdashery",
        "category": "desk-mugs-accessories",
        "collections": ["new-arrivals"],
        "description": "ماگ سبک با لعاب کرم مات و نقش خطی برگ، برای چای یا قهوه کنار کارگاه دوخت در عصرهای آرام.",
        "attrs": {
            "sara-brand": "DMC",
            "sara-size-dimensions": "گنجایش ۳۲۰ میلی‌لیتر",
            "sara-material": "سرامیک لعاب‌دار",
            "sara-pattern-color": "کرم مات با نقش زیتونی",
        },
        "variants": [
            {"sku": "SARA-MUG-01", "name": "کرم مات با نقش برگ", "price": 390000, "stock": 12},
        ],
    },

    # --- studio-handmade (4 products) ---
    {
        "slug": "sunflower-embroidered-linen-shirt",
        "name": "پیراهن لنین گلدوزی‌شده طرح آفتابگردان",
        "productType": "handmade-apparel",
        "category": "linen-shirts",
        "collections": ["handmade-studio", "popular-items"],
        "description": "پیراهن آزاد دوخته‌شده از لنین طبیعی خنک با گلدوزی دستی طرح آفتابگردان و برگ‌های زیتونی با نخ DMC روی جیب و سرآستین. هر پیراهن با دقت در استودیو سارا باقری دوخته می‌شود و زمان آماده‌سازی سفارش‌های سایز ناموجود ۱۰ تا ۱۴ روز کاری است.",
        "attrs": {
            "sara-size": "38",
            "sara-fabric-type": "لنین",
            "sara-thread-brand": "DMC",
            "sara-lead-time": "آماده ارسال / سفارشی ۱۰ تا ۱۴ روز کاری",
            "sara-order-mode": "آماده ارسال",
        },
        # Intentionally include 2 out-of-stock sizes (36 & 46) as requested!
        "variants": [
            {"sku": "SARA-SHRT-SF-36", "name": "سایز ۳۶ (ناموجود — قابل سفارش)", "price": 2850000, "stock": 0},
            {"sku": "SARA-SHRT-SF-38", "name": "سایز ۳۸", "price": 2850000, "stock": 2},
            {"sku": "SARA-SHRT-SF-40", "name": "سایز ۴۰", "price": 2850000, "stock": 3},
            {"sku": "SARA-SHRT-SF-42", "name": "سایز ۴۲", "price": 2850000, "stock": 2},
            {"sku": "SARA-SHRT-SF-44", "name": "سایز ۴۴", "price": 2850000, "stock": 1},
            {"sku": "SARA-SHRT-SF-46", "name": "سایز ۴۶ (ناموجود — قابل سفارش)", "price": 2850000, "stock": 0},
        ],
    },
    {
        "slug": "handmade-embroidered-collar",
        "name": "یقه جداشونده دست‌دوز طرح گل‌های وحشی",
        "productType": "handmade-apparel",
        "category": "handmade-collars",
        "collections": ["handmade-studio", "new-arrivals"],
        "description": "یقه لنین دست‌دوز با بندهای پنبه‌ای ظریف و گلدوزی دستی با نخ Anchor و DMC؛ به‌راحتی روی شومیز، پلیور یا پیراهن ساده می‌نشیند.",
        "attrs": {
            "sara-size": "فری‌سایز",
            "sara-fabric-type": "لنین",
            "sara-thread-brand": "Anchor",
            "sara-lead-time": "۷ روز کاری برای سفارش اختصاصی",
            "sara-order-mode": "سفارشی",
        },
        "variants": [
            {"sku": "SARA-COL-WILD-CRM", "name": "کرم طبیعی — فری‌سایز", "price": 1280000, "stock": 3},
            {"sku": "SARA-COL-WILD-OLV", "name": "نوار سبز زیتونی — فری‌سایز", "price": 1280000, "stock": 2},
        ],
    },
    {
        "slug": "winter-cross-stitch-wall-hoop",
        "name": "تابلو دیوارکوب شماره‌دوزی طرح کلبه زمستانی",
        "productType": "handmade-accessory",
        "category": "cross-stitch-embroidery-hoops",
        "collections": ["handmade-studio", "limited-collectibles"],
        "description": "دیوارکوب تک‌نسخه دوخته‌شده روی پارچه هازان کرم با نخ DMC و قاب طرح چوب Nurge. پشت کار کاملاً آسترکشی و آماده آویختن است.",
        "attrs": {
            "sara-material": "پارچه هازان و قاب طرح چوب Nurge",
            "sara-size-dimensions": "قطر ۱۹ سانتی‌متر",
            "sara-thread-brand": "DMC",
            "sara-lead-time": "آماده ارسال (تک‌نسخه)",
            "sara-availability-mode": "تک‌نسخه",
        },
        # Intentionally stock=1 (one-of-a-kind!)
        "variants": [
            {"sku": "SARA-HOOP-WIN1", "name": "تک‌نسخه آماده ارسال", "price": 2450000, "stock": 1},
        ],
    },
    {
        "slug": "embroidered-eyeglass-cord",
        "name": "بند عینک گلدوزی‌شده دست‌دوز",
        "productType": "handmade-accessory",
        "category": "embroidered-eyeglass-cords",
        "collections": ["handmade-studio", "popular-items"],
        "description": "بند عینک سبک از نوار لنین با گلدوزی ریز دستی و حلقه‌های سیلیکونی قابل‌تنظیم؛ هدیه‌ای کاربردی و متفاوت برای استفاده روزمره.",
        "attrs": {
            "sara-material": "لنین طبیعی و قفل فلزی سبک",
            "sara-size-dimensions": "طول ۷۰ سانتی‌متر",
            "sara-thread-brand": "DMC",
            "sara-lead-time": "۳ تا ۵ روز کاری",
            "sara-availability-mode": "قابل سفارش",
        },
        "variants": [
            {"sku": "SARA-CORD-FL1", "name": "زمینه کرم با گل‌های زرد و سبز", "price": 540000, "stock": 5},
            {"sku": "SARA-CORD-FL2", "name": "زمینه سبز مریم‌گلی با شکوفه سفید", "price": 540000, "stock": 4},
        ],
    },

    # --- start-here (1 starter kit product — total 29 products!) ---
    {
        "slug": "sara-beginner-embroidery-starter-kit",
        "name": "پک شروع گلدوزی سارا استادیو (مناسب مبتدی)",
        "productType": "kit-and-book",
        "category": "starter-packs",
        "collections": ["starter-kit", "popular-items"],
        "description": "اگر نمی‌دانید از کجا شروع کنید، این پک تمام وسایل ضروری را یک‌جا کنار هم آورده است: کارگاه مربع Nurge شماره ۲، پارچه هازان کرم، ۵ کلاف نخ DMC منتخب، سوزن تخصصی DMC، سوزن‌نخ‌کن، خودکار حرارتی و راهنمای کوتاه گام‌به‌گام.",
        "attrs": {
            "sara-skill-level": "مبتدی",
            "sara-pack-contents": "کارگاه Nurge، پارچه هازان، ۵ کلاف DMC، سوزن DMC، سوزن‌نخ‌کن، خودکار حرارتی و راهنما",
        },
        "variants": [
            {"sku": "SARA-KIT-BEG-SGE", "name": "پک بهاره (طیف سبز و گل‌بهی)", "price": 1390000, "stock": 14},
            {"sku": "SARA-KIT-BEG-SUN", "name": "پک گرم (طیف خردلی و زیتونی)", "price": 1390000, "stock": 11},
        ],
    },
]

# 3 Editorial Articles for Strapi/ar-cms (published)
ARTICLES: List[Dict[str, Any]] = [
    {
        "slug": "choosing-first-hoop-and-needle",
        "title": "برای شروع گلدوزی دقیقاً چه کارگاه و سوزنی بخریم؟",
        "isFeatured": True,
        "views": 184,
        "content": (
            "وقتی برای اولین‌بار سراغ ابزار گلدوزی می‌رویم، تنوع سایزها و مدل‌ها ممکن است انتخاب را سخت کند. "
            "در واقع برای شروع تنها به سه انتخاب درست نیاز دارید: یک کارگاه خوش‌دست که پارچه را شل نکند، "
            "سوزنی متناسب با بافت پارچه و چند کلاف نخ که موقع دوخت گره نخورند.\n\n"
            "کارگاه مربع Nurge شماره ۲ یکی از راحت‌ترین شروع‌هاست؛ چون کشش پارچه را روی هر چهار ضلع یکنواخت نگه می‌دارد "
            "و گوشه‌های طرح را نمی‌بندد. اگر قصد دارید کار نهایی را روی دیوار نصب کنید، کارگاه طرح چوب Nurge یا "
            "کارگاه ژله‌ای دیوارکوب انتخاب تمیزتری برای قاب‌گرفتن است.\n\n"
            "برای سوزن، همیشه به نوع دوخت دقت کنید: در گلدوزی روی لنین و پارچه‌های بسته از سوزن نوک‌تیز DMC "
            "سایز ۳ تا ۹ استفاده می‌شود، اما در شماره‌دوزی روی پارچه هازان بهتر است سوزن نوک‌گرد تاپستری "
            "(شماره ۲۴ یا ۲۶) بردارید تا تار و پود پارچه آسیب نبیند."
        ),
    },
    {
        "slug": "organizing-threads-bobbins-tins",
        "title": "بوبین و جعبه فلزی؛ چطور نخ‌ها گره نخورن و سوزن گم نشه؟",
        "isFeatured": True,
        "views": 142,
        "content": (
            "هیچ چیز به‌اندازه باز کردن گره نخ‌های نصفه‌کاره یا گشتن دنبال سوزن لا‌به‌لای پارچه‌ها ذوق دوخت را کم نمی‌کند. "
            "نظم دادن به میز کار نیاز به ابزار پیچیده ندارد؛ یک روش ساده برای همیشه خیالتان را راحت می‌کند.\n\n"
            "بلافاصله بعد از باز کردن هر کلاف DMC یا Anchor، آن را دور بوبین گل‌دار بپیچید و کد رنگ روی بسته را "
            "در بخش بالای بوبین یادداشت کنید. این کار باعث می‌شود وقتی ماه‌ها بعد به همان رنگ نیاز داشتید، "
            "بدون حدس زدن دقیقاً همان شماره را دوباره سفارش دهید.\n\n"
            "برای سوزن‌ها هم از یک قوطی فلزی کشویی یا مگنت سوزن روی کارگاه استفاده کنید. جعبه‌های ۲۴ خانه پاستلی "
            "گزینه خوبی برای دسته‌بندی بوبین‌ها بر اساس طیف رنگی هستند تا موقع انتخاب پالت طرح بعدی همه رنگ‌ها جلوی چشمتان باشد."
        ),
    },
    {
        "slug": "dmc-vs-anchor-and-linen-care",
        "title": "تفاوت نخ DMC و Anchor و روش نگهداری از لباس لنین دست‌دوز",
        "isFeatured": False,
        "views": 119,
        "content": (
            "هر دو برند DMC و Anchor از نخ‌های پنبه‌ای ۶ لای باکیفیت و شناخته‌شده هستند. DMC درخشش ابریشمی ملایم‌تری دارد "
            "و در اکثر پترن‌های بین‌المللی کد رنگ پایه با شماره DMC نوشته می‌شود. Anchor هم بافت لطیف، رنگ‌دهی نرم و "
            "ایستایی خوبی روی پارچه دارد و در بسیاری از طرح‌های گیاهی و کلاسیک انتخابی بسیار دلنشین است.\n\n"
            "اگر پیراهن لنین یا یقه دست‌دوز دارید، برای حفظ لطافت پارچه و زیبایی دوخت دستی آن، لباس را پشت‌ورو با "
            "آب سرد و شوینده ملایم به‌صورت دستی بشویید. از چلاندن محکم و آفتاب مستقیم هنگام خشک شدن پرهیز کنید "
            "و در مرحله اتوکشی، یک پارچه نخی نازک روی قسمت گلدوزی قرار دهید تا برجستگی دوخت‌ها دست‌نخورده بماند."
        ),
    },
]


# ==============================================================================
# Helpers
# ==============================================================================

def editorjs_json(text: str) -> str:
    blocks = []
    for para in [p.strip() for p in text.split("\n\n") if p.strip()]:
        blocks.append({"type": "paragraph", "data": {"text": para}})
    return json.dumps(
        {"time": int(time.time() * 1000), "blocks": blocks, "version": "2.29.0"},
        ensure_ascii=False,
    )


def http_json(
    url: str,
    method: str = "GET",
    body: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    timeout: int = 30,
) -> Tuple[int, Any]:
    req_headers = {"Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def is_junk_entry(entry: Dict[str, Any]) -> bool:
    """Detect obvious leftover test / Artemify entries (never touches Sara slugs)."""
    sara_slugs = {c["slug"] for c in CATEGORIES} | {a["slug"] for a in ARTICLES} | {p["slug"] for p in PRODUCTS} | {"home"}
    slug = str(entry.get("slug") or "").lower().strip()
    if slug in sara_slugs:
        return False
    text = " ".join([
        str(entry.get("title") or ""),
        str(entry.get("name") or ""),
        slug,
        str(entry.get("description") or ""),
    ]).lower()
    markers = ["artemify", "آرتمیفای", "qweda", "ghjh", "gbh", "test-"]
    if slug in {"test", "demo"}:
        return True
    return any(m in text for m in markers)


def make_prod_refs(slugs: List[str], product_ids: Dict[str, str]) -> List[Dict[str, str]]:
    refs: List[Dict[str, str]] = []
    for s in slugs:
        gid = product_ids.get(s)
        if not gid:
            continue
        # Include BOTH productId (CMS schema) and saleor_id (layout.service.js)
        refs.append({"productId": gid, "saleor_id": gid})
    return refs


# ==============================================================================
# Saleor Seeder
# ==============================================================================

class SaleorClient:
    def __init__(self, url: str, token: Optional[str] = None, email: Optional[str] = None, password: Optional[str] = None, channel: Optional[str] = None, warehouse_id: Optional[str] = None):
        self.url = url
        self.token = token
        self.email = email
        self.password = password
        self.channel_slug = channel
        self.channel_id: Optional[str] = None
        self.warehouse_id = warehouse_id

    def gql(self, query: str, variables: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        headers = {"Content-Type": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        payload: Dict[str, Any] = {"query": query}
        if variables:
            payload["variables"] = variables
        status, data = http_json(self.url, "POST", payload, headers=headers, timeout=40)
        if status >= 400:
            raise RuntimeError(f"Saleor HTTP {status}: {data}")
        if data.get("errors"):
            raise RuntimeError(f"Saleor GraphQL errors: {json.dumps(data['errors'], ensure_ascii=False)}")
        return data.get("data") or {}

    def ensure_auth(self) -> None:
        if not self.token:
            if not (self.email and self.password):
                raise RuntimeError("Missing SALEOR_TOKEN or SALEOR_EMAIL + SALEOR_PASSWORD")
            res = self.gql(
                "mutation($email: String!, $password: String!) { tokenCreate(email: $email, password: $password) { token errors { field message code } } }",
                {"email": self.email, "password": self.password},
            )
            tc = res["tokenCreate"]
            if tc.get("errors") or not tc.get("token"):
                raise RuntimeError(f"Saleor tokenCreate failed: {tc.get('errors')}")
            self.token = tc["token"]

    def detect_channel_and_warehouse(self) -> Tuple[str, str, Optional[str]]:
        ch_data = self.gql("{ channels { id slug name isActive } }")
        channels = ch_data.get("channels") or []
        if not channels:
            raise RuntimeError("No Saleor channels found")
        chosen = None
        if self.channel_slug:
            chosen = next((c for c in channels if c["slug"] == self.channel_slug), None)
        if not chosen:
            chosen = next((c for c in channels if c["slug"] == "default-channel" and c.get("isActive")), None)
        if not chosen:
            chosen = next((c for c in channels if c.get("isActive")), channels[0])
        self.channel_id = chosen["id"]
        self.channel_slug = chosen["slug"]

        if not self.warehouse_id:
            wh_data = self.gql("{ warehouses(first: 20) { edges { node { id name slug } } } }")
            edges = (wh_data.get("warehouses") or {}).get("edges") or []
            if edges:
                self.warehouse_id = edges[0]["node"]["id"]
        return self.channel_id, self.channel_slug, self.warehouse_id


def check_mutation_errors(label: str, payload: Dict[str, Any]) -> None:
    errs = payload.get("errors") or []
    if errs:
        raise RuntimeError(f"{label} errors: {json.dumps(errs, ensure_ascii=False)}")


def seed_saleor(client: SaleorClient) -> Dict[str, str]:
    """Seed Saleor catalog idempotently; returns {product_slug: product_gid}."""
    client.ensure_auth()
    ch_id, ch_slug, wh_id = client.detect_channel_and_warehouse()
    print(f"[Saleor] Connected: channel={ch_slug} ({ch_id}), warehouse={wh_id or 'NONE'}")

    # 1. Attributes
    existing_attrs_data = client.gql(
        "{ attributes(first: 100) { edges { node { id slug inputType } } } }"
    )
    attr_ids: Dict[str, str] = {}
    attr_input_types: Dict[str, str] = {}
    for e in (existing_attrs_data.get("attributes") or {}).get("edges") or []:
        node = e["node"]
        attr_ids[node["slug"]] = node["id"]
        attr_input_types[node["slug"]] = node.get("inputType") or "DROPDOWN"

    for adef in ATTRIBUTE_DEFS:
        slug = adef["slug"]
        if slug in attr_ids:
            continue
        inp: Dict[str, Any] = {
            "name": adef["name"],
            "slug": slug,
            "type": "PRODUCT_TYPE",
            "inputType": adef["inputType"],
            "visibleInStorefront": True,
            "filterableInStorefront": adef["inputType"] == "DROPDOWN",
        }
        if adef["inputType"] == "DROPDOWN" and adef["values"]:
            inp["values"] = [{"name": v} for v in adef["values"]]
        res = client.gql(
            "mutation($input: AttributeCreateInput!) { attributeCreate(input: $input) { attribute { id slug inputType } errors { field message code } } }",
            {"input": inp},
        )
        check_mutation_errors(f"attributeCreate({slug})", res["attributeCreate"])
        node = res["attributeCreate"]["attribute"]
        attr_ids[slug] = node["id"]
        attr_input_types[slug] = node.get("inputType") or adef["inputType"]
        print(f"  + Attribute: {slug}")

    # 2. Product Types
    existing_pts = client.gql("{ productTypes(first: 100) { edges { node { id slug } } } }")
    pt_ids: Dict[str, str] = {
        e["node"]["slug"]: e["node"]["id"]
        for e in ((existing_pts.get("productTypes") or {}).get("edges") or [])
    }
    for pt in PRODUCT_TYPES:
        slug = pt["slug"]
        if slug in pt_ids:
            continue
        inp = {
            "name": pt["name"],
            "slug": slug,
            "kind": "NORMAL",
            "hasVariants": pt["hasVariants"],
            "isShippingRequired": True,
            "isDigital": False,
            "productAttributes": [attr_ids[a] for a in pt["productAttributes"] if a in attr_ids],
            "variantAttributes": [attr_ids[a] for a in pt["variantAttributes"] if a in attr_ids],
        }
        res = client.gql(
            "mutation($input: ProductTypeInput!) { productTypeCreate(input: $input) { productType { id slug } errors { field message code } } }",
            {"input": inp},
        )
        check_mutation_errors(f"productTypeCreate({slug})", res["productTypeCreate"])
        pt_ids[slug] = res["productTypeCreate"]["productType"]["id"]
        print(f"  + ProductType: {slug}")

    # 3. Categories + Subcategories
    existing_cats = client.gql("{ categories(first: 100) { edges { node { id slug } } } }")
    cat_ids: Dict[str, str] = {
        e["node"]["slug"]: e["node"]["id"]
        for e in ((existing_cats.get("categories") or {}).get("edges") or [])
    }
    for cat in CATEGORIES:
        slug = cat["slug"]
        if slug not in cat_ids:
            res = client.gql(
                "mutation($input: CategoryInput!) { categoryCreate(input: $input) { category { id slug } errors { field message code } } }",
                {
                    "input": {
                        "name": cat["name"],
                        "slug": slug,
                        "description": editorjs_json(cat["description"]),
                    }
                },
            )
            check_mutation_errors(f"categoryCreate({slug})", res["categoryCreate"])
            cat_ids[slug] = res["categoryCreate"]["category"]["id"]
            print(f"  + Category: {slug}")
        parent_id = cat_ids[slug]
        for child in cat["children"]:
            cslug = child["slug"]
            if cslug in cat_ids:
                continue
            res = client.gql(
                "mutation($input: CategoryInput!, $parent: ID) { categoryCreate(input: $input, parent: $parent) { category { id slug } errors { field message code } } }",
                {"input": {"name": child["name"], "slug": cslug}, "parent": parent_id},
            )
            check_mutation_errors(f"categoryCreate({cslug})", res["categoryCreate"])
            cat_ids[cslug] = res["categoryCreate"]["category"]["id"]
            print(f"    + Subcategory: {cslug}")

    # 4. Collections + Channel Listings
    existing_cols = client.gql("{ collections(first: 100) { edges { node { id slug } } } }")
    col_ids: Dict[str, str] = {
        e["node"]["slug"]: e["node"]["id"]
        for e in ((existing_cols.get("collections") or {}).get("edges") or [])
    }
    for col in COLLECTIONS:
        slug = col["slug"]
        if slug not in col_ids:
            res = client.gql(
                "mutation($input: CollectionCreateInput!) { collectionCreate(input: $input) { collection { id slug } errors { field message code } } }",
                {
                    "input": {
                        "name": col["name"],
                        "slug": slug,
                        "description": editorjs_json(col["description"]),
                        "isPublished": True,
                    }
                },
            )
            check_mutation_errors(f"collectionCreate({slug})", res["collectionCreate"])
            col_ids[slug] = res["collectionCreate"]["collection"]["id"]
            print(f"  + Collection: {slug}")
        # Ensure published on channel
        try:
            client.gql(
                "mutation($id: ID!, $input: CollectionChannelListingUpdateInput!) { collectionChannelListingUpdate(id: $id, input: $input) { collection { id } errors { field message code } } }",
                {"id": col_ids[slug], "input": {"addChannels": [{"channelId": ch_id, "isPublished": True}]}},
            )
        except Exception as exc:
            print(f"  ! Warning collectionChannelListingUpdate({slug}): {exc}")

    # 5. Products + Variants + Channel Listings + Stocks + Collection Links
    existing_prods = client.gql(
        "{ products(first: 100) { edges { node { id slug variants { id sku } } } } }"
    )
    prod_ids: Dict[str, str] = {}
    variant_ids_by_sku: Dict[str, str] = {}
    for e in (existing_prods.get("products") or {}).get("edges") or []:
        n = e["node"]
        prod_ids[n["slug"]] = n["id"]
        for v in n.get("variants") or []:
            if v.get("sku"):
                variant_ids_by_sku[v["sku"]] = v["id"]

    collection_members: Dict[str, List[str]] = {c["slug"]: [] for c in COLLECTIONS}

    for p in PRODUCTS:
        slug = p["slug"]
        if slug not in prod_ids:
            res = client.gql(
                "mutation($input: ProductCreateInput!) { productCreate(input: $input) { product { id slug } errors { field message code } } }",
                {
                    "input": {
                        "name": p["name"],
                        "slug": slug,
                        "productType": pt_ids[p["productType"]],
                        "category": cat_ids[p["category"]],
                    }
                },
            )
            check_mutation_errors(f"productCreate({slug})", res["productCreate"])
            prod_ids[slug] = res["productCreate"]["product"]["id"]
            print(f"  + Product: {slug}")
        pid = prod_ids[slug]

        # Build attribute values matching product_crud.rs expectations
        attr_payload = []
        for aslug, aval in (p.get("attrs") or {}).items():
            if aslug not in attr_ids:
                continue
            itype = attr_input_types.get(aslug, "DROPDOWN")
            if itype == "PLAIN_TEXT":
                attr_payload.append({"id": attr_ids[aslug], "plainText": str(aval)})
            else:
                attr_payload.append({"id": attr_ids[aslug], "dropdown": {"value": str(aval)}})

        # productUpdate persists description, seo, collections, and attributes reliably
        update_input: Dict[str, Any] = {
            "name": p["name"],
            "category": cat_ids[p["category"]],
            "description": editorjs_json(p["description"]),
            "seo": {"title": p["name"], "description": p["description"][:155]},
            "collections": [col_ids[c] for c in p["collections"] if c in col_ids],
        }
        if attr_payload:
            update_input["attributes"] = attr_payload
        try:
            ures = client.gql(
                "mutation($id: ID!, $input: ProductInput!) { productUpdate(id: $id, input: $input) { product { id } errors { field message code } } }",
                {"id": pid, "input": update_input},
            )
            if ures["productUpdate"].get("errors"):
                print(f"  ! Warning productUpdate({slug}) with attrs failed, retrying without attrs: {ures['productUpdate']['errors']}")
                update_input.pop("attributes", None)
                ures2 = client.gql(
                    "mutation($id: ID!, $input: ProductInput!) { productUpdate(id: $id, input: $input) { product { id } errors { field message code } } }",
                    {"id": pid, "input": update_input},
                )
                check_mutation_errors(f"productUpdate({slug})", ures2["productUpdate"])
        except Exception as exc:
            print(f"  ! Warning productUpdate({slug}): {exc}")

        # Publish product on channel
        cres = client.gql(
            "mutation($id: ID!, $input: ProductChannelListingUpdateInput!) { productChannelListingUpdate(id: $id, input: $input) { product { id } errors { field message code } } }",
            {
                "id": pid,
                "input": {
                    "updateChannels": [
                        {
                            "channelId": ch_id,
                            "isPublished": True,
                            "visibleInListings": True,
                            "isAvailableForPurchase": True,
                        }
                    ]
                },
            },
        )
        check_mutation_errors(f"productChannelListingUpdate({slug})", cres["productChannelListingUpdate"])

        # Collect membership for explicit collectionAddProducts pass
        for cslug in p["collections"]:
            if cslug in collection_members:
                collection_members[cslug].append(pid)

        # Variants + prices + stock
        for v in p["variants"]:
            sku = v["sku"]
            if sku not in variant_ids_by_sku:
                vinp: Dict[str, Any] = {
                    "product": pid,
                    "sku": sku,
                    "name": v["name"],
                    "trackInventory": True,
                    "attributes": [],
                }
                if wh_id:
                    vinp["stocks"] = [{"warehouse": wh_id, "quantity": v["stock"]}]
                vres = client.gql(
                    "mutation($input: ProductVariantCreateInput!) { productVariantCreate(input: $input) { productVariant { id } errors { field message code } } }",
                    {"input": vinp},
                )
                check_mutation_errors(f"productVariantCreate({sku})", vres["productVariantCreate"])
                variant_ids_by_sku[sku] = vres["productVariantCreate"]["productVariant"]["id"]
                print(f"    + Variant: {sku} ({v['price']:,} IRT, stock={v['stock']})")
            vid = variant_ids_by_sku[sku]

            # Update channel price idempotently
            pres = client.gql(
                "mutation($id: ID!, $input: [ProductVariantChannelListingAddInput!]!) { productVariantChannelListingUpdate(id: $id, input: $input) { variant { id } errors { field message code } } }",
                {
                    "id": vid,
                    "input": [{"channelId": ch_id, "price": str(v["price"])}],
                },
            )
            check_mutation_errors(f"productVariantChannelListingUpdate({sku})", pres["productVariantChannelListingUpdate"])

            # Ensure stock is synced idempotently
            if wh_id:
                sres = client.gql(
                    "mutation($variantId: ID, $stocks: [StockInput!]!) { productVariantStocksUpdate(variantId: $variantId, stocks: $stocks) { productVariant { id } errors { field message code } } }",
                    {"variantId": vid, "stocks": [{"warehouse": wh_id, "quantity": v["stock"]}]},
                )
                check_mutation_errors(f"productVariantStocksUpdate({sku})", sres["productVariantStocksUpdate"])

    # Explicitly sync collection memberships
    for cslug, pids in collection_members.items():
        if not pids or cslug not in col_ids:
            continue
        try:
            client.gql(
                "mutation($collectionId: ID!, $products: [ID!]!) { collectionAddProducts(collectionId: $collectionId, products: $products) { errors { field message code } } }",
                {"collectionId": col_ids[cslug], "products": pids},
            )
        except Exception as exc:
            print(f"  ! Warning collectionAddProducts({cslug}): {exc}")

    print(f"[Saleor] Done: {len(PRODUCT_TYPES)} product types, {len(CATEGORIES)} categories, {len(COLLECTIONS)} collections, {len(prod_ids)} products.")
    return prod_ids


# ==============================================================================
# Strapi / ar-cms Content Builders
# ==============================================================================

def build_home_blocks(product_ids: Dict[str, str]) -> List[Dict[str, Any]]:
    """Exact 11-block layout using ONLY valid page.json / ComponentMap.tsx components."""
    return [
        # 1. Hero Carousel
        {
            "__component": "blocks.hero-carousel",
            "heroslider": [
                {
                    "title": "خرازی تخصصی و استودیو دست‌دوز سارا",
                    "subtitle": "نخ‌های اصیل DMC و Anchor، کارگاه‌های Nurge و Tulips و آثار دست‌دوز ارسال‌شده از اصفهان به سراسر ایران.",
                    "link": "/threads-and-needles",
                },
                {
                    "title": "نقطه شروع آرام برای اولین گلدوزی",
                    "subtitle": "اگر تازه‌کار هستید، پک‌های انتخاب‌شده و راهنماهای ساده ما مسیر شروع را برایتان روشن می‌کند.",
                    "link": "/start-here",
                },
                {
                    "title": "پیراهن‌های لنین، یقه‌ها و دیوارکوب‌های تک‌نسخه",
                    "subtitle": "دوخته‌شده با دست و حوصله در studio_sarabagheri با امکان ثبت سفارش اختصاصی.",
                    "link": "/studio-handmade",
                },
            ],
        },
        # 2. Subtle Service Marquee (no emoji spam, no hype slogans)
        {
            "__component": "blocks.marquee",
            "tags": [
                {"title": "ارسال سراسری از اصفهان به تمام شهرها", "link": "/start-here"},
                {"title": "نخ‌ها و ابزارهای اصیل DMC، Anchor، Nurge و Tulips", "link": "/threads-and-needles"},
                {"title": "سفارش اختصاصی پوشاک لنین و دیوارکوب دست‌دوز", "link": "/studio-handmade"},
                {"title": "کانال اطلاع‌رسانی در بله: ble.ir/sinkharaziesf", "link": "https://ble.ir/sinkharaziesf"},
            ],
        },
        # 3. 6 Main Category Shortcuts
        {
            "__component": "blocks.icon-grid",
            "title": "دسته‌بندی‌های فروشگاه سارا",
            "IconItem": [
                {"label": cat["name"], "link": f"/{cat['slug']}"}
                for cat in CATEGORIES
            ],
        },
        # 4. Visual Category Showcase (4 key worlds)
        {
            "__component": "blocks.category-showcase",
            "categories": [
                {"title": "نخ و سوزن تخصصی", "link": "/threads-and-needles"},
                {"title": "کارگاه و ابزار دوخت", "link": "/hoops-and-tools"},
                {"title": "قوطی، بوبین و نظم‌دهنده", "link": "/storage-and-collectibles"},
                {"title": "آثار دست‌دوز استودیو", "link": "/studio-handmade"},
            ],
        },
        # 5. Brand Slider (4 REAL brands ONLY)
        {
            "__component": "blocks.brand-slider",
            "title": "چهار برند تخصصی فروشگاه",
            "BrandLogo": [
                {"name": "DMC", "link": "/threads-and-needles"},
                {"name": "Anchor", "link": "/threads-and-needles"},
                {"name": "Nurge", "link": "/hoops-and-tools"},
                {"name": "Tulips", "link": "/hoops-and-tools"},
            ],
        },
        # 6. Featured / Popular Products
        {
            "__component": "blocks.featured-products",
            "title": "محبوب‌ترین‌های میز دوخت",
            "subtitle": "انتخاب‌های همیشگی همراهان sara.craftshop",
            "prod_id": make_prod_refs([
                "dmc-mouline-thread-6-strand",
                "nurge-square-embroidery-hoop",
                "vintage-embroidery-scissors",
                "floral-cardboard-thread-bobbins",
                "hazan-cross-stitch-fabric",
                "sara-beginner-embroidery-starter-kit",
            ], product_ids),
        },
        # 7. Promotional Banner -> /start-here
        {
            "__component": "blocks.promotional-banner",
            "title": "برای شروع گلدوزی سردرگم هستید؟",
            "subtitle": "فهرست پیشنهادی ابزارهای پایه و پک شروع آماده را ببینید تا بدون خرید اضافی اولین دوختتان را آغاز کنید.",
            "button_text": "دیدن راهنما و پک شروع",
            "button_link": "/start-here",
        },
        # 8. New Arrivals
        {
            "__component": "blocks.new-products",
            "title": "تازه‌رسیده‌ها و کالکشن‌های فصلی",
            "products": make_prod_refs([
                "tulips-embroidery-hoop",
                "jelly-wall-frame-hoop",
                "japanese-fancy-measuring-tape",
                "round-pocket-storage-tin",
                "handmade-embroidered-collar",
                "studio-ceramic-desk-mug",
            ], product_ids),
        },
        # 9. Limited / One-of-a-Kind Collectibles
        {
            "__component": "blocks.daily-deal",
            "title": "تک‌نسخه‌ها و آثار با موجودی محدود",
            "end_date": "",
            "product": make_prod_refs([
                "winter-cross-stitch-wall-hoop",
                "antique-porcelain-thimble-and-minder",
                "christmas-seasonal-collectible-tin",
            ], product_ids),
        },
        # 10. Editorial Card Showcase (studio handmade + organizers + articles)
        {
            "__component": "blocks.card-showcase",
            "Card": [
                {
                    "title": "آثار دست‌دوز studio_sarabagheri",
                    "link": "/studio-handmade",
                    "buttonText": "مشاهده مجموعه",
                    "backgroundColor": "#FBF9CA",
                },
                {
                    "title": "نظم‌دهی نخ‌ها با بوبین و قوطی فلزی",
                    "link": "/storage-and-collectibles",
                    "buttonText": "مشاهده نظم‌دهنده‌ها",
                    "backgroundColor": "#EEF2E6",
                },
                {
                    "title": "یادداشت‌های آموزشی گلدوزی و نگهداری لباس",
                    "link": "/blog",
                    "buttonText": "خواندن یادداشت‌ها",
                    "backgroundColor": "#F2F098",
                },
            ],
        },
        # 11. Image Features (4 sincere studio promises)
        {
            "__component": "mock-blocks.image-features",
            "items": [
                {
                    "title": "اصالت چهار برند تخصصی",
                    "description": "تمامی نخ‌ها و کارگاه‌ها به‌صورت گزینش‌شده از برندهای DMC، Anchor، Nurge و Tulips تهیه می‌شوند.",
                },
                {
                    "title": "ارسال سراسری از اصفهان",
                    "description": "بسته‌بندی ایمن ابزارهای ظریف و چینی و ارسال منظم به سراسر ایران.",
                },
                {
                    "title": "همراهی در انتخاب ابزار",
                    "description": "پیش از ثبت سفارش می‌توانید برای انتخاب سایز کارگاه یا شماره سوزن راهنمایی بگیرید.",
                },
                {
                    "title": "دوخت دست و سفارش اختصاصی",
                    "description": "پیراهن‌های لنین، یقه‌ها و دیوارکوب‌ها با دقت در استودیو سارا باقری آماده می‌شوند.",
                },
            ],
        },
    ]


def build_subpages(product_ids: Dict[str, str]) -> List[Dict[str, Any]]:
    """6 subpages matching the exact 6 Saleor & CMS category slugs using valid mapped blocks."""
    return [
        {
            "slug": "threads-and-needles",
            "title": "نخ و سوزن",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "نخ و سوزن تخصصی گلدوزی و شماره‌دوزی",
                        "subtitle": "کلاف‌های اصیل DMC و Anchor، کارت رنگ و پالت‌های چیده‌شده، سوزن‌های نوک‌تیز و تاپستری و سوزن‌نخ‌کن.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "blocks.icon-grid",
                    "title": "زیردسته‌های نخ و سوزن",
                    "IconItem": [
                        {"label": c["name"], "link": f"/products?category={c['slug']}"}
                        for c in CATEGORIES[0]["children"]
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "محصولات برگزیده نخ و سوزن",
                    "subtitle": "مناسب گلدوزی روی لباس، دیوارکوب و شماره‌دوزی دقیق",
                    "prod_id": make_prod_refs([
                        "dmc-mouline-thread-6-strand",
                        "anchor-stranded-cotton-thread",
                        "dmc-printed-color-card-and-spring-palette",
                        "dmc-embroidery-tapestry-needles",
                        "minimal-metal-needle-threader",
                    ], product_ids),
                },
                {
                    "__component": "blocks.brand-slider",
                    "title": "برندهای نخ و سوزن فروشگاه",
                    "BrandLogo": [
                        {"name": "DMC", "link": "/products?brand=DMC"},
                        {"name": "Anchor", "link": "/products?brand=Anchor"},
                    ],
                },
            ],
        },
        {
            "slug": "hoops-and-tools",
            "title": "کارگاه و ابزار دوخت",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "کارگاه و ابزار دقیق میز دوخت",
                        "subtitle": "کارگاه‌های مربع و طرح چوب Nurge، کارگاه‌های Tulips، کارگاه ژله‌ای دیوارکوب، قیچی وینتیج و خودکار حرارتی.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "blocks.icon-grid",
                    "title": "زیردسته‌های کارگاه و ابزار",
                    "IconItem": [
                        {"label": c["name"], "link": f"/products?category={c['slug']}"}
                        for c in CATEGORIES[1]["children"]
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "کارگاه‌ها و ابزارهای محبوب",
                    "subtitle": "انتخاب‌شده برای کشش یکنواخت پارچه و برش تمیز",
                    "prod_id": make_prod_refs([
                        "nurge-square-embroidery-hoop",
                        "nurge-wood-effect-display-hoop",
                        "tulips-embroidery-hoop",
                        "jelly-wall-frame-hoop",
                        "plastic-mini-hoop-set",
                        "vintage-embroidery-scissors",
                        "heat-erasable-pen-and-clear-ruler",
                        "japanese-fancy-measuring-tape",
                    ], product_ids),
                },
                {
                    "__component": "blocks.brand-slider",
                    "title": "برندهای کارگاه و ابزار",
                    "BrandLogo": [
                        {"name": "Nurge", "link": "/products?brand=Nurge"},
                        {"name": "Tulips", "link": "/products?brand=Tulips"},
                    ],
                },
            ],
        },
        {
            "slug": "storage-and-collectibles",
            "title": "قوطی، بوبین و نظم‌دهنده",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "قوطی، بوبین و نظم‌دهنده‌های میز دوخت",
                        "subtitle": "همه چیز منظم کنار دست شما؛ از بوبین‌های گل‌دار و قوطی‌های کشویی سوزن تا انگشتدانه‌های آنتیک انگلیسی.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "blocks.icon-grid",
                    "title": "زیردسته‌های نظم‌دهی و کلکسیونی",
                    "IconItem": [
                        {"label": c["name"], "link": f"/products?category={c['slug']}"}
                        for c in CATEGORIES[2]["children"]
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "بوبین‌ها، جعبه‌ها و قوطی‌های فصلی",
                    "subtitle": "برخی مدل‌های فصلی و آنتیک با موجودی بسیار محدود عرضه می‌شوند",
                    "prod_id": make_prod_refs([
                        "floral-cardboard-thread-bobbins",
                        "slide-metal-needle-tin",
                        "round-pocket-storage-tin",
                        "pastel-thread-organizer-box",
                        "christmas-seasonal-collectible-tin",
                        "antique-porcelain-thimble-and-minder",
                    ], product_ids),
                },
                {
                    "__component": "blocks.promotional-banner",
                    "title": "راهنمای نظم‌دهی نخ‌ها با بوبین",
                    "subtitle": "چطور کد رنگ‌های DMC و Anchor را بدون گره خوردن و گم شدن سوزن نگه داریم؟",
                    "button_text": "خواندن یادداشت",
                    "button_link": "/blog/organizing-threads-bobbins-tins",
                },
            ],
        },
        {
            "slug": "fabrics-and-books",
            "title": "پارچه، دکمه و کتاب",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "پارچه هازان، دکمه‌های رنگی و کتاب‌های شماره‌دوزی",
                        "subtitle": "ملزومات پایه و الهام‌بخش برای تکمیل پروژه‌های دوخت و چیدمان آرام میز کار.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "blocks.icon-grid",
                    "title": "زیردسته‌ها",
                    "IconItem": [
                        {"label": c["name"], "link": f"/products?category={c['slug']}"}
                        for c in CATEGORIES[3]["children"]
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "پارچه‌ها، کتاب‌ها و اکسسوری‌های میز کار",
                    "subtitle": "ارسال پارچه هازان در برش‌های نیم‌متری و یک‌متری",
                    "prod_id": make_prod_refs([
                        "hazan-cross-stitch-fabric",
                        "colored-wood-and-matte-buttons",
                        "wooden-vintage-thread-spools",
                        "botanical-cross-stitch-pattern-book",
                        "studio-ceramic-desk-mug",
                    ], product_ids),
                },
            ],
        },
        {
            "slug": "studio-handmade",
            "title": "آثار دست‌دوز و سفارش اختصاصی",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "آثار دست‌دوز studio_sarabagheri",
                        "subtitle": "پیراهن‌های لنین، یقه‌های دست‌دوز، دیوارکوب‌های شماره‌دوزی و بند عینک‌های دوخته‌شده با دست و نخ DMC و Anchor.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "blocks.icon-grid",
                    "title": "بخش‌های استودیو دست‌دوز",
                    "IconItem": [
                        {"label": c["name"], "link": f"/products?category={c['slug']}"}
                        for c in CATEGORIES[4]["children"]
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "کارهای آماده ارسال و قابل سفارش",
                    "subtitle": "زمان آماده‌سازی سفارش‌های اختصاصی روی صفحه هر اثر درج شده است",
                    "prod_id": make_prod_refs([
                        "sunflower-embroidered-linen-shirt",
                        "handmade-embroidered-collar",
                        "winter-cross-stitch-wall-hoop",
                        "embroidered-eyeglass-cord",
                    ], product_ids),
                },
                {
                    "__component": "mock-blocks.image-features",
                    "items": [
                        {
                            "title": "سایزبندی و دوخت سفارشی",
                            "description": "در پیراهن‌های لنین، سایزهای ناموجود با زمان آماده‌سازی ۱۰ تا ۱۴ روز کاری قابل سفارش هستند.",
                        },
                        {
                            "title": "مراقبت از لباس لنین دست‌دوز",
                            "description": "شست‌وشوی دستی با آب سرد، خشک شدن دور از آفتاب مستقیم و اتوکشی از روی پارچه نازک.",
                        },
                    ],
                },
            ],
        },
        {
            "slug": "start-here",
            "title": "نقطه شروع و کیت مبتدی",
            "blocks": [
                {
                    "__component": "blocks.hero-carousel",
                    "heroslider": [{
                        "title": "نقطه شروع گلدوزی و شماره‌دوزی",
                        "subtitle": "اگر تازه‌کار هستید، این صفحه کوتاه‌ترین راه برای انتخاب درست اولین ابزارها بدون خرید اضافی است.",
                        "link": "/products",
                    }],
                },
                {
                    "__component": "mock-blocks.image-features",
                    "items": [
                        {
                            "title": "۱. یک کارگاه خوش‌دست انتخاب کنید",
                            "description": "کارگاه مربع Nurge شماره ۲ برای شروع بهترین کشش و کنترل پارچه را می‌دهد.",
                        },
                        {
                            "title": "۲. سوزن متناسب با پارچه بردارید",
                            "description": "نوک‌تیز DMC برای گلدوزی روی لنین و نوک‌گرد تاپستری ۲۴ یا ۲۶ برای شماره‌دوزی روی هازان.",
                        },
                        {
                            "title": "۳. با ۵ کلاف و یک پارچه هازان شروع کنید",
                            "description": "نیازی نیست روز اول تمام رنگ‌ها را بخرید؛ با یک پالت کوچک یا پک شروع جلو بروید.",
                        },
                    ],
                },
                {
                    "__component": "blocks.featured-products",
                    "title": "فهرست پیشنهادی شروع",
                    "subtitle": "همه اقلام ضروری برای اولین دوخت تمیز",
                    "prod_id": make_prod_refs([
                        "sara-beginner-embroidery-starter-kit",
                        "nurge-square-embroidery-hoop",
                        "dmc-embroidery-tapestry-needles",
                        "dmc-mouline-thread-6-strand",
                        "hazan-cross-stitch-fabric",
                        "heat-erasable-pen-and-clear-ruler",
                        "botanical-cross-stitch-pattern-book",
                    ], product_ids),
                },
                {
                    "__component": "blocks.promotional-banner",
                    "title": "راهنمای کامل انتخاب اولین کارگاه و سوزن",
                    "subtitle": "یادداشت کوتاه آموزشی را پیش از ثبت سفارش بخوانید.",
                    "button_text": "خواندن راهنما",
                    "button_link": "/blog/choosing-first-hoop-and-needle",
                },
            ],
        },
    ]


# ==============================================================================
# Strapi / ar-cms Seeder
# ==============================================================================

class CmsClient:
    def __init__(self, base_url: str, token: Optional[str] = None, email: Optional[str] = None, password: Optional[str] = None):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.email = email
        self.password = password

    def ensure_auth(self) -> None:
        if self.token:
            return
        if not (self.email and self.password):
            raise RuntimeError("Missing CMS_TOKEN or CMS_EMAIL + CMS_PASSWORD")
        status, data = http_json(
            f"{self.base_url}/admin/login",
            "POST",
            {"email": self.email, "password": self.password},
            timeout=30,
        )
        token = ((data.get("data") or {}).get("token")) or data.get("token")
        if status >= 400 or not token:
            raise RuntimeError(f"CMS /admin/login failed ({status}): {data}")
        self.token = token

    def headers(self) -> Dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    def list_entries(self, uid: str) -> List[Dict[str, Any]]:
        seen: Dict[str, Dict[str, Any]] = {}
        for st in ("draft", "published"):
            q = urllib.parse.urlencode({"pagination[pageSize]": 100, "status": st})
            status, data = http_json(
                f"{self.base_url}/content-manager/collection-types/{uid}?{q}",
                "GET",
                headers=self.headers(),
                timeout=30,
            )
            if status == 404:
                continue
            if status >= 400:
                raise RuntimeError(f"CMS list {uid} ({st}) failed ({status}): {data}")
            rows = data.get("results") or data.get("data") or []
            if isinstance(rows, list):
                for row in rows:
                    doc_id = row.get("documentId") or str(row.get("id"))
                    seen[doc_id] = row
        return list(seen.values())

    def upsert_and_publish(self, uid: str, match_key: str, match_val: str, payload: Dict[str, Any], existing: List[Dict[str, Any]]) -> str:
        found = next((r for r in existing if str(r.get(match_key) or "") == match_val), None)
        if found:
            doc_id = found.get("documentId") or str(found.get("id"))
            status, data = http_json(
                f"{self.base_url}/content-manager/collection-types/{uid}/{urllib.parse.quote(doc_id)}",
                "PUT",
                payload,
                headers=self.headers(),
                timeout=30,
            )
            if status >= 400:
                raise RuntimeError(f"CMS PUT {uid}/{doc_id} failed ({status}): {data}")
            action = "~ Updated"
        else:
            status, data = http_json(
                f"{self.base_url}/content-manager/collection-types/{uid}",
                "POST",
                payload,
                headers=self.headers(),
                timeout=30,
            )
            if status >= 400:
                raise RuntimeError(f"CMS POST {uid} failed ({status}): {data}")
            doc_id = (data.get("data") or data).get("documentId") or str((data.get("data") or data).get("id"))
            action = "+ Created"

        pstatus, pdata = http_json(
            f"{self.base_url}/content-manager/collection-types/{uid}/{urllib.parse.quote(doc_id)}/actions/publish",
            "POST",
            {},
            headers=self.headers(),
            timeout=30,
        )
        if pstatus >= 400:
            raise RuntimeError(f"CMS PUBLISH {uid}/{doc_id} failed ({pstatus}): {pdata}")
        print(f"  {action} & published {uid}: {match_val} ({doc_id})")
        return doc_id

    def delete_entry(self, uid: str, doc_id: str, label: str) -> None:
        status, data = http_json(
            f"{self.base_url}/content-manager/collection-types/{uid}/{urllib.parse.quote(doc_id)}",
            "DELETE",
            headers=self.headers(),
            timeout=30,
        )
        if status >= 400 and status != 404:
            print(f"  ! Warning delete {uid}/{doc_id} ({label}) failed ({status}): {data}")
        else:
            print(f"  - Removed leftover {uid}: {label} ({doc_id})")


def seed_cms(client: CmsClient, product_ids: Dict[str, str], skip_cleanup: bool = False) -> None:
    client.ensure_auth()
    print(f"[CMS] Connected: {client.base_url}")

    # 1. Optional cleanup of leftover Test / Artemify entries
    if not skip_cleanup:
        for uid in ("api::test.test", "api::category.category", "api::product.product", "api::article.article"):
            try:
                rows = client.list_entries(uid)
            except Exception as exc:
                print(f"  ! Skipping cleanup for {uid}: {exc}")
                continue
            for row in rows:
                if uid == "api::test.test" or is_junk_entry(row):
                    doc_id = row.get("documentId") or str(row.get("id"))
                    label = str(row.get("slug") or row.get("title") or row.get("name") or doc_id)
                    client.delete_entry(uid, doc_id, label)

    # 2. Categories (EXACT same 6 slugs & names as Saleor!)
    existing_cats = client.list_entries("api::category.category")
    for cat in CATEGORIES:
        payload = {
            "name": cat["name"],
            "slug": cat["slug"],
            "description": cat["description"],
            "icon": cat["icon"],
        }
        client.upsert_and_publish("api::category.category", "slug", cat["slug"], payload, existing_cats)

    # 3. Product Showcase (8 featured real Sara Studio items)
    featured_slugs = [
        ("dmc-mouline-thread-6-strand", "محبوب‌ترین"),
        ("nurge-square-embroidery-hoop", "پرفروش"),
        ("vintage-embroidery-scissors", "تازه‌رسیده"),
        ("floral-cardboard-thread-bobbins", "پیشنهاد میز دوخت"),
        ("christmas-seasonal-collectible-tin", "محدود"),
        ("antique-porcelain-thimble-and-minder", "تک‌نسخه"),
        ("sunflower-embroidered-linen-shirt", "دست‌دوز"),
        ("sara-beginner-embroidery-starter-kit", "شروع گلدوزی"),
    ]
    prod_by_slug = {p["slug"]: p for p in PRODUCTS}
    existing_showcase = client.list_entries("api::product.product")
    for slug, badge in featured_slugs:
        p = prod_by_slug[slug]
        min_price = min(v["price"] for v in p["variants"])
        payload = {
            "name": p["name"],
            "price": float(min_price),
            "rating": 5.0,
            "imageUrl": "",
            "badge": badge,
        }
        client.upsert_and_publish("api::product.product", "name", p["name"], payload, existing_showcase)

    # 4. 3 Published Editorial Articles
    existing_articles = client.list_entries("api::article.article")
    for art in ARTICLES:
        client.upsert_and_publish("api::article.article", "slug", art["slug"], art, existing_articles)

    # 5. Home page (exact 11 blocks) + 6 Category/Landing subpages
    existing_pages = client.list_entries("api::page.page")
    home_payload = {
        "title": "صفحه اصلی سارا استادیو",
        "slug": "home",
        "blocks": build_home_blocks(product_ids),
        "seo": {
            "metaTitle": "سارا استادیو | خرازی تخصصی گلدوزی، شماره‌دوزی و آثار دست‌دوز",
            "metaDescription": "نخ‌های اصیل DMC و Anchor، کارگاه‌های Nurge و Tulips، قوطی و بوبین و آثار دست‌دوز ارسال‌شده از اصفهان به سراسر ایران.",
        },
    }
    client.upsert_and_publish("api::page.page", "slug", "home", home_payload, existing_pages)

    for sp in build_subpages(product_ids):
        cat_desc = next((c["description"] for c in CATEGORIES if c["slug"] == sp["slug"]), "")
        payload = {
            "title": sp["title"],
            "slug": sp["slug"],
            "blocks": sp["blocks"],
            "seo": {
                "metaTitle": f"{sp['title']} | سارا استادیو",
                "metaDescription": cat_desc[:155],
            },
        }
        client.upsert_and_publish("api::page.page", "slug", sp["slug"], payload, existing_pages)

    print(f"[CMS] Done: {len(CATEGORIES)} categories, {len(featured_slugs)} showcase items, {len(ARTICLES)} articles, 1 home + 6 subpages.")


# ==============================================================================
# Markdown Checklist Generator (NO generated/downloaded images!)
# ==============================================================================

def generate_checklist(saleor_url: str, cms_url: str, dry_run: bool) -> str:
    lines: List[str] = []
    lines.append("# چک‌لیست نهایی دمو سارا استادیو (بازبینی قیمت + آپلود دستی تصاویر)")
    lines.append("")
    if dry_run:
        lines.append("> این خروجی در حالت `--dry-run` تولید شده و هنوز تغییری روی سرور زنده اعمال نشده است.")
        lines.append("")
    lines.append("## ۱. آدرس‌ها و اسلاگ‌های مشترک (Saleor + CMS)")
    lines.append("")
    lines.append("| بخش | اسلاگ | مسیر فروشگاه | توضیح |")
    lines.append("|---|---|---|---|")
    lines.append("| صفحه اصلی CMS | `home` | `/` | چیدمان دقیق ۱۱ بلوک با ۴ برند واقعی |")
    for c in CATEGORIES:
        lines.append(f"| دسته‌بندی + صفحه CMS | `{c['slug']}` | `/{c['slug']}` | {c['name']} ({len(c['children'])} زیردسته در Saleor) |")
    lines.append("")
    lines.append("### کالکشن‌های Saleor")
    for col in COLLECTIONS:
        lines.append(f"- `{col['slug']}` — {col['name']}")
    lines.append("")
    lines.append("### یادداشت‌های CMS (`api::article.article`)")
    for a in ARTICLES:
        lines.append(f"- `{a['slug']}` — {a['title']} (منتشرشده)")
    lines.append("")
    lines.append("> نکته فنی درباره `blocks.blog-section`: این بلوک در `ComponentMap.tsx` رندر می‌شود ولی هنوز در لیست `blocks` فایل `platform/apps/cms/server/schemas/page.json` اضافه نشده است. پس فعلاً لینک یادداشت‌ها داخل بلوک `blocks.card-showcase` و بنر `storage-and-collectibles` / `start-here` قرار داده شده؛ در صورت تمایل می‌توانیم `blocks.blog-section` را به `page.json` هم اضافه کنیم.")
    lines.append("")
    lines.append("## ۲. قیمت‌های پیشنهادی موقت (تومان / IRT) برای بازبینی با سارا")
    lines.append("")
    lines.append("| محصول | اسلاگ | واریانت / SKU | قیمت موقت (IRT) | موجودی |")
    lines.append("|---|---|---|---|---|")
    for p in PRODUCTS:
        for v in p["variants"]:
            stock_note = f"{v['stock']}" if v["stock"] > 0 else "**0 (ناموجود / قابل سفارش)**"
            lines.append(f"| {p['name']} | `{p['slug']}` | {v['name']} (`{v['sku']}`) | {v['price']:,} | {stock_note} |")
    lines.append("")
    lines.append("## ۳. اسلات‌های تصویر برای آپلود دستی")
    lines.append("")
    lines.append("### الف) تصاویر محصولات در Saleor Dashboard")
    for p in PRODUCTS:
        lines.append(f"- [ ] `{p['slug']}` — **{p['name']}** (حداقل ۱ تصویر کاور + تصویر رنگ/سایز در صورت وجود)")
    lines.append("")
    lines.append("### ب) تصاویر بلوک‌های CMS (`home` و ۶ صفحه دسته‌بندی)")
    lines.append("- [ ] `home` → `blocks.hero-carousel` (۳ اسلاید عریض افقی)")
    lines.append("- [ ] `home` → `blocks.icon-grid` (۶ آیکون/تصویر مربعی برای ۶ دسته‌بندی)")
    lines.append("- [ ] `home` → `blocks.category-showcase` (۴ تصویر کارت دسته‌بندی)")
    lines.append("- [ ] `home` → `blocks.brand-slider` (۴ لوگو: `DMC`, `Anchor`, `Nurge`, `Tulips`)")
    lines.append("- [ ] `home` → `blocks.promotional-banner` (۱ تصویر پس‌زمینه بنر `/start-here`)")
    lines.append("- [ ] `home` → `blocks.card-showcase` (۳ تصویر کارت: آثار دست‌دوز، نظم‌دهنده‌ها، یادداشت‌ها)")
    lines.append("- [ ] `home` → `mock-blocks.image-features` (`main_image` + اختیاری ۴ آیکون)")
    for c in CATEGORIES:
        lines.append(f"- [ ] `{c['slug']}` → تصویر `blocks.hero-carousel` (۱ اسلاید) + بنر/لوگو در صورت وجود")
    lines.append("")
    lines.append("### ج) تصاویر `Product Showcase` در CMS")
    lines.append("- [ ] پس از آپلود تصاویر اصلی در Saleor، لینک `imageUrl` را برای ۸ آیتم `api::product.product` پر کنید (یا از همان Saleor بخوانید).")
    lines.append("")
    lines.append(f"سرورهای هدف: Saleor=`{saleor_url}` | CMS=`{cms_url}`")
    return "\n".join(lines) + "\n"


# ==============================================================================
# CLI Entry Point
# ==============================================================================

def main() -> int:
    parser = argparse.ArgumentParser(description="Idempotent Sara Studio demo catalog & CMS seeder")
    parser.add_argument("--dry-run", action="store_true", help="Validate payload & print checklist without calling live APIs")
    parser.add_argument("--saleor-only", action="store_true", help="Seed only Saleor catalog")
    parser.add_argument("--cms-only", action="store_true", help="Seed only Strapi/ar-cms content")
    parser.add_argument("--skip-cleanup", action="store_true", help="Do not delete leftover Test/Artemify entries from CMS")
    parser.add_argument("--checklist-out", default="", help="Optional path to write Markdown upload/review checklist")
    args = parser.parse_args()

    if args.saleor_only and args.cms_only:
        parser.error("Choose at most one of --saleor-only or --cms-only")

    saleor_url = os.environ.get("SALEOR_API_URL", DEFAULT_SALEOR_URL)
    cms_url = os.environ.get("CMS_API_URL", DEFAULT_CMS_URL)

    # Sanity checks on schema & brand rules
    assert len(PRODUCT_TYPES) == 6, "Expected 6 product types"
    assert len(CATEGORIES) == 6, "Expected 6 categories"
    assert len(COLLECTIONS) == 5, "Expected 5 collections"
    assert len(ARTICLES) == 3, "Expected 3 articles"
    sub_count = sum(len(c["children"]) for c in CATEGORIES)
    variant_count = sum(len(p["variants"]) for p in PRODUCTS)

    page_schema_path = os.path.join(os.path.dirname(__file__), "..", "platform", "apps", "cms", "server", "schemas", "page.json")
    allowed_blocks: Optional[set] = None
    if os.path.exists(page_schema_path):
        with open(page_schema_path, "r", encoding="utf-8") as f:
            schema = json.load(f)
        allowed_blocks = set(schema["attributes"]["blocks"]["components"])

    fake_product_ids = {p["slug"]: f"DRYRUN:{p['slug']}" for p in PRODUCTS}
    home_blocks = build_home_blocks(fake_product_ids)
    subpages = build_subpages(fake_product_ids)

    assert len(home_blocks) == 11, f"Expected 11 home blocks, got {len(home_blocks)}"
    assert len(subpages) == 6, f"Expected 6 subpages, got {len(subpages)}"
    cat_slugs = {c["slug"] for c in CATEGORIES}
    assert {sp["slug"] for sp in subpages} == cat_slugs, "Subpage slugs must exactly match category slugs"

    # Validate brand names strictly
    brand_block = next(b for b in home_blocks if b["__component"] == "blocks.brand-slider")
    assert [x["name"] for x in brand_block["BrandLogo"]] == REAL_BRANDS, "Only real brands allowed"
    for p in PRODUCTS:
        b = (p.get("attrs") or {}).get("sara-brand")
        if b:
            assert b in REAL_BRANDS, f"Unexpected brand {b} on {p['slug']}"
        tb = (p.get("attrs") or {}).get("sara-thread-brand")
        if tb:
            assert tb in {"DMC", "Anchor"}, f"Unexpected thread brand {tb} on {p['slug']}"

    # Validate every CMS block against page.json allowed dynamiczone components
    if allowed_blocks is not None:
        for b in home_blocks:
            comp = b["__component"]
            assert comp in allowed_blocks, f"Home block {comp} is NOT in page.json!"
        for sp in subpages:
            for b in sp["blocks"]:
                comp = b["__component"]
                assert comp in allowed_blocks, f"Subpage {sp['slug']} block {comp} is NOT in page.json!"

    # Validate category references in products
    all_cat_slugs = set(cat_slugs) | {ch["slug"] for c in CATEGORIES for ch in c["children"]}
    all_col_slugs = {c["slug"] for c in COLLECTIONS}
    all_pt_slugs = {pt["slug"] for pt in PRODUCT_TYPES}
    seen_skus = set()
    seen_prod_slugs = set()
    for p in PRODUCTS:
        assert p["slug"] not in seen_prod_slugs, f"Duplicate product slug: {p['slug']}"
        seen_prod_slugs.add(p["slug"])
        assert p["productType"] in all_pt_slugs, f"Unknown productType {p['productType']}"
        assert p["category"] in all_cat_slugs, f"Unknown category {p['category']}"
        for cslug in p["collections"]:
            assert cslug in all_col_slugs, f"Unknown collection {cslug}"
        for v in p["variants"]:
            assert v["sku"] not in seen_skus, f"Duplicate SKU: {v['sku']}"
            seen_skus.add(v["sku"])

    print(
        f"[Validated] {len(PRODUCT_TYPES)} ProductTypes, {len(CATEGORIES)} Categories "
        f"(+{sub_count} subcategories), {len(COLLECTIONS)} Collections, "
        f"{len(PRODUCTS)} Products ({variant_count} variants), "
        f"{len(ARTICLES)} Articles, 11 home blocks, 6 subpages."
    )
    if allowed_blocks is not None:
        print("[Validated] Every CMS block key matches platform/apps/cms/server/schemas/page.json.")

    product_ids: Dict[str, str] = {}
    if args.dry_run:
        print("[DRY-RUN] Skipping all live HTTP writes.")
    else:
        if not args.cms_only:
            saleor = SaleorClient(
                url=saleor_url,
                token=os.environ.get("SALEOR_TOKEN"),
                email=os.environ.get("SALEOR_EMAIL"),
                password=os.environ.get("SALEOR_PASSWORD"),
                channel=os.environ.get("SALEOR_CHANNEL"),
                warehouse_id=os.environ.get("SALEOR_WAREHOUSE_ID"),
            )
            product_ids = seed_saleor(saleor)
        else:
            # Best-effort read of existing Saleor product IDs for CMS block links
            try:
                saleor_ro = SaleorClient(url=saleor_url, token=os.environ.get("SALEOR_TOKEN"))
                d = saleor_ro.gql("{ products(first: 100) { edges { node { id slug } } } }")
                product_ids = {
                    e["node"]["slug"]: e["node"]["id"]
                    for e in ((d.get("products") or {}).get("edges") or [])
                }
                print(f"[Saleor RO] Loaded {len(product_ids)} product IDs for CMS references.")
            except Exception as exc:
                print(f"[Saleor RO] Could not preload product IDs ({exc}); CMS product refs will be empty.")

        if not args.saleor_only:
            cms = CmsClient(
                base_url=cms_url,
                token=os.environ.get("CMS_TOKEN"),
                email=os.environ.get("CMS_EMAIL"),
                password=os.environ.get("CMS_PASSWORD"),
            )
            seed_cms(cms, product_ids, skip_cleanup=args.skip_cleanup)

    checklist = generate_checklist(saleor_url, cms_url, args.dry_run)
    if args.checklist_out:
        with open(args.checklist_out, "w", encoding="utf-8") as f:
            f.write(checklist)
        print(f"[Checklist] Written to {args.checklist_out}")
    else:
        print("\n" + checklist)
    return 0


if __name__ == "__main__":
    sys.exit(main())
