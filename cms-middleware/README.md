# 🎨 Artemis

<div align="center">

![Artemis Logo](https://img.shields.io/badge/Artemis-Visual%20Development%20Platform-blueviolet?style=for-the-badge&logo=electron)

**پلتفرم توسعه بصری نسل بعد برای طراحی و توسعه رابط‌های کاربری**  
*Next-Generation Visual Development Platform for UI Design & Development*

[![License](https://img.shields.io/badge/license-Proprietary-red.svg?style=flat-square)](LICENSE)
[![Tests](https://img.shields.io/badge/Tests-83%20Passing-success?style=flat-square)](TESTING.md)
[![pnpm](https://img.shields.io/badge/maintained%20with-pnpm-cc00ff.svg?style=flat-square)](https://pnpm.io/)
[![Electron](https://img.shields.io/badge/Electron-39.1.1-47848F?style=flat-square&logo=electron)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18.2.0-61DAFB?style=flat-square&logo=react)](https://reactjs.org/)
[![Monaco](https://img.shields.io/badge/Monaco%20Editor-VS%20Code-0078D4?style=flat-square&logo=visualstudiocode)](https://microsoft.github.io/monaco-editor/)

[English](#english) | [فارسی](#فارسی)

</div>

---

## 🌟 فارسی

### 👋 درباره Artemis

**Artemis** یک IDE بصری پیشرفته برای طراحی و توسعه رابط‌های کاربری است که قدرت کدنویسی دستی را با سهولت ابزارهای بصری ترکیب می‌کند. این پلتفرم با معماری monorepo مدرن و Electron ساخته شده و تجربه‌ای یکپارچه از طراحی تا کد نهایی ارائه می‌دهد.

**مشخصات فنی:** 48K+ خط کد TypeScript، 99.8% تست coverage، معماری 6 پکیج مستقل.

### ✨ ویژگی‌های اصلی

#### � Visual Editor
- **Design Canvas** - محیط طراحی تعاملی با drag & drop
- **Component Library** - کتابخانه گسترده کامپوننت‌های آماده با preview
- **Property Panel** - ویرایش دقیق properties با UI/UX پیشرفته
- **Real-time Preview** - پیش‌نمایش زنده با scaling و responsive modes
- **Grid & Snap** - سیستم grid هوشمند و snap-to-grid
- **Multi-select & Grouping** - انتخاب چندگانه و گروه‌بندی المان‌ها
- **Undo/Redo** - سیستم کامل history management

#### 💻 Code Editor
- **Monaco Editor Integration** - همان ادیتور VS Code
- **IntelliSense** - Auto-completion و suggestions هوشمند
- **Syntax Highlighting** - رنگ‌بندی حرفه‌ای با تم artemis-dark
- **Error Detection** - تشخیص خطا در زمان واقعی
- **Multi-file Support** - مدیریت چندین فایل همزمان
- **File Tree** - درخت فایل با expand/collapse و icons

#### 📦 Project Management
- **Project Dashboard** - داشبورد زیبا برای مدیریت پروژه‌ها
- **Create Project Wizard** - ویزارد 3 مرحله‌ای ساخت پروژه
- **Template System** - 6 تمپلیت آماده (Landing، Dashboard، E-Commerce، Blog، Portfolio، Blank)
- **Project Stats** - آمار و اطلاعات کامل هر پروژه
- **Search & Filter** - جستجو و فیلتر پیشرفته پروژه‌ها
- **Grid/List View** - نمایش به صورت grid یا list

#### 🔧 Advanced Features
- **Node-based Logic Editor** - ویرایشگر منطق با رویکرد visual programming
- **File Management Interface** - مدیریت کامل فایل‌ها و assets
- **Project Structure Panel** - نمایش و مدیریت ساختار پروژه
- **Dark/Light Theme** - پشتیبانی کامل از تم تیره و روشن
- **Hot Reload** - بارگذاری مجدد فوری تغییرات
- **Custom Scrollbars** - اسکرول بار‌های سفارشی زیبا

### 🏗️ معماری پروژه

```
artemis-project/
├── apps/
│   └── artemis-electron/              # اپلیکیشن Electron اصلی
│       ├── electron/                   # فرآیند اصلی Electron
│       │   ├── main.js                # Main process
│       │   └── preload.js             # Preload script
│       ├── src/
│       │   ├── pages/                 # صفحات اصلی
│       │   │   ├── project-dashboard/        # داشبورد مدیریت پروژه
│       │   │   ├── component-playground/     # Playground با Props Panel (NEW! 🆕)
│       │   │   ├── main-visual-editor/       # ادیتور بصری اصلی
│       │   │   ├── code-editor/              # Monaco Code Editor
│       │   │   ├── component-library-panel/  # پنل کتابخانه کامپوننت
│       │   │   ├── node-logic-editor/        # ادیتور منطق Node-based
│       │   │   ├── preview-mode/             # حالت پیش‌نمایش
│       │   │   ├── file-management-interface/# مدیریت فایل
│       │   │   └── project-structure-panel/  # پنل ساختار پروژه
│       │   ├── components/            # کامپوننت‌های مشترک
│       │   │   ├── ui/               # UI Components
│       │   │   │   ├── CustomTitleBar.jsx
│       │   │   │   ├── Button.jsx
│       │   │   │   ├── Input.jsx
│       │   │   │   ├── Select.jsx
│       │   │   │   ├── Checkbox.jsx
│       │   │   │   └── SidebarToggleSystem.jsx
│       │   │   ├── AppIcon.jsx
│       │   │   └── ErrorBoundary.jsx
│       │   ├── hooks/                # Custom Hooks
│       │   │   └── useDarkMode.js
│       │   ├── styles/               # استایل‌های global
│       │   │   ├── index.css
│       │   │   └── tailwind.css
│       │   └── utils/                # توابع کمکی
│       │       └── cn.js
│       ├── public/                   # فایل‌های استاتیک
│       ├── package.json
│       └── vite.config.mjs          # تنظیمات Vite
├── packages/
│   ├── artemis-core/                # هسته اصلی Canvas
│   │   ├── src/
│   │   │   ├── ArtemisCanvas.jsx   # کامپوننت Canvas اصلی
│   │   │   └── index.js
│   │   ├── package.json
│   │   └── vite.config.mjs
│   └── artemis-editor/              # پکیج Monaco Editor
│       ├── src/
│       │   ├── MonacoEditor.jsx    # کامپوننت Monaco
│       │   └── index.js
│       ├── package.json
│       └── vite.config.mjs
├── TESTING.md                       # مستندات تست
├── CONTRIBUTING.md                  # راهنمای مشارکت
├── LICENSE                          # مجوز پروژه
├── package.json                     # تنظیمات workspace
└── pnpm-workspace.yaml             # تنظیمات pnpm workspace
```

### 🚀 شروع سریع

#### 📋 پیش‌نیازها

- **Node.js** >= 18.0.0
- **pnpm** >= 8.0.0 (کمتر تخلیه چپ، بیشتر سرعت 🚀)
- **Git** >= 2.37.0

#### نصب و اجرا

```bash
# کلون کردن ریپازیتوری
git clone https://github.com/matinsanei/Artemis.git
cd artemis-project

# نصب dependencies
pnpm install
```

#### اجرای برنامه

```bash
# اجرای اپلیکیشن Electron در حالت توسعه
pnpm --filter artemis electron:dev
```

#### تست‌ها

```bash
# اجرای همه تست‌ها
pnpm test:run

# Watch mode (اجرای خودکار با تغییرات)
pnpm test

# UI Dashboard
pnpm test:ui
# دسترسی: http://0.0.0.0:51204/__vitest__/

# Coverage Report
pnpm test:coverage

# E2E Tests
pnpm test:e2e
pnpm test:e2e:ui
```

📚 **[مستندات کامل تست‌ها →](TESTING.md)**

#### ساخت نسخه Production

```bash
# Build برای پلتفرم فعلی
pnpm --filter artemis build
```

### 🎨 صفحات و قابلیت‌ها

#### 1️⃣ Project Dashboard
- **مدیریت پروژه‌ها** - داشبورد زیبا با نمایش آمار
- **Create Project Wizard** - ویزارد 3 مرحله‌ای با 6 تمپلیت
- **Search & Filter** - جستجوی پیشرفته و فیلتر پروژه‌ها
- **Grid/List View** - نمایش انعطاف‌پذیر پروژه‌ها
- **Project Cards** - کارت‌های زیبا با اطلاعات کامل

#### 2️⃣ Main Visual Editor
- **Interactive Canvas** - طراحی با drag & drop
- **Component Library** - کتابخانه کامپوننت‌های آماده
- **Property Panel** - کنترل دقیق properties
- **File Explorer** - مدیریت فایل‌های پروژه با درخت تعاملی
- **Grid & Snap** - سیستم grid و snap-to-grid
- **Zoom & Pan** - کنترل کامل نمایش

#### 3️⃣ Code Editor
- **Monaco Editor** - ادیتور VS Code با تمام قابلیت‌ها
- **IntelliSense** - Auto-completion هوشمند
- **Syntax Highlighting** - رنگ‌بندی با تم artemis-dark
- **Multi-file Support** - کار با چندین فایل همزمان
- **Terminal Integration** - ترمینال داخلی
- **Status Bar** - نمایش اطلاعات فایل و cursor

#### 4️⃣ Component Playground 🆕 (Month 4 Week 3-4)
- **Live Preview** - پیش‌نمایش زنده با Hot Reload
- **Props Panel** - ویرایش Props تعاملی با Type-safe Inputs
- **Device Modes** - Desktop / Tablet / Mobile Preview
- **Code View** - نمایش کد تولید شده با Syntax Highlighting
- **Component Selector** - مرور و انتخاب کامپوننت‌ها
- **Export Code** - دانلود کد React/TypeScript با Tailwind

#### 5️⃣ Template Gallery 🆕 (Month 4 Week 4+)
- **Premium Templates** - تمپلیت‌های حرفه‌ای Awwwards-grade
  - 🚀 **Premium Landing** - Hero با انیمیشن، Features، CTA
  - 🎨 **Creative Portfolio** - Grid پروژه‌ها، Case Studies، About
  - 📊 **SaaS Dashboard** - Sidebar، Charts، Data Tables، Analytics
- **Quick Start** - صفحه شروع سریع با دسترسی به تمام ویژگی‌ها
- **Template Preview Modal** - پیش‌نمایش کامل با Device Modes
- **Category Filters** - فیلتر بر اساس دسته‌بندی (Landing، Portfolio، Dashboard)
- **Search System** - جستجوی پیشرفته در تمپلیت‌ها
- **Grid/List View** - نمایش انعطاف‌پذیر تمپلیت‌ها
- **Code Export** - دانلود یا کپی کد تمپلیت‌ها
- **One-Click Import** - وارد کردن تمپلیت به ادیتور با یک کلیک

#### 6️⃣ Component Library Panel
- **Categorized Components** - دسته‌بندی کامل
- **Search & Filter** - جستجوی سریع
- **Live Preview** - پیش‌نمایش زنده
- **Drag & Drop** - کشیدن به Canvas

#### 6️⃣ Node Logic Editor
- **Visual Programming** - برنامه‌نویسی بصری
- **Node System** - سیستم Node-based
- **Connections** - اتصالات هوشمند
- **Custom Nodes** - Node های سفارشی

#### 7️⃣ Preview Mode
- **Live Preview** - پیش‌نمایش لحظه‌ای
- **Responsive Controls** - کنترل اندازه صفحه
- **Device Modes** - حالت‌های مختلف دستگاه
- **Share & Feedback** - اشتراک‌گذاری

#### 8️⃣ File Management Interface
- **File Explorer** - مدیریت کامل فایل‌ها
- **Upload/Download** - آپلود و دانلود
- **Preview Panel** - پیش‌نمایش فایل‌ها
- **Storage Stats** - نمایش فضای استفاده شده

#### 9️⃣ Project Structure Panel
- **Tree View** - نمایش درختی ساختار
- **Logo Management** - مدیریت لوگو
- **Project Settings** - تنظیمات پروژه
- **Search** - جستجو در ساختار

### ⚙️ فناوری‌ها

| دسته | تکنولوژی |
|------|----------|
| **Framework** | React 18.2, Electron 39.1 |
| **Build Tool** | Vite 5.0 |
| **Styling** | Tailwind CSS 3.4, PostCSS |
| **Editor** | Monaco Editor (VS Code) |
| **Icons** | Lucide React |
| **Routing** | React Router v6 |
| **Package Manager** | pnpm (workspace) |
| **Language** | JavaScript (JSX) |
| **Testing** | Vitest, React Testing Library |
| **State Management** | React Hooks (useState, useEffect, etc.) |

### 🎯 Roadmap

#### Phase 1: Foundation (✅ Completed)
- [x] ساختار Monorepo و پروژه
- [x] Visual Editor اصلی با Canvas
- [x] Component Library Panel
- [x] Node Logic Editor
- [x] Preview Mode
- [x] File Management Interface
- [x] Project Structure Panel
- [x] Monaco Code Editor Integration
- [x] Project Dashboard
- [x] Dark/Light Theme Support
- [x] Custom UI Components

#### Phase 2: Enhancement (🚧 In Progress)
- [x] Component Playground با Live Preview 🆕
- [ ] Debugging Tools (Console، Network، Performance)
- [ ] Advanced Grid System
- [ ] Responsive Design Tools
- [ ] Asset Management System
- [ ] Export to Code (HTML/CSS/React)
- [ ] Template Marketplace
- [ ] Collaboration Tools

#### Phase 3: Advanced Features (📋 Planned)
- [ ] AI-Powered Design Suggestions
- [ ] Real-time Collaboration
- [ ] Plugin System
- [ ] Version Control Integration
- [ ] Cloud Sync
- [ ] Advanced Animation Tools
- [ ] Component Testing
- [ ] Performance Optimization Tools

### 🤝 مشارکت

مشارکت‌ها استقبال می‌شوند! لطفاً:

1. Fork کنید
2. برنچ feature ایجاد کنید (`git checkout -b feature/amazing-feature`)
3. تغییرات را commit کنید (`git commit -m 'feat: add amazing feature'`)
4. به برنچ Push کنید (`git push origin feature/amazing-feature`)
5. Pull Request ایجاد کنید

### 📝 License

این پروژه تحت لایسنس اختصاصی (Proprietary) محافظت می‌شود. هرگونه کپی، توزیع یا استفاده تجاری بدون مجوز کتبی ممنوع است.

برای کسب اطلاعات بیشتر، فایل [LICENSE](LICENSE) را مطالعه کنید.

### 👨‍💻 توسعه‌دهنده

**Matin Sanei**  
- GitHub: [@matinsanei](https://github.com/matinsanei)
- Email: saneimatin33@gmail.com

---

## 🌟 English

### About Artemis

**Artemis** is an advanced visual IDE for UI design and development that combines the power of hand-coding with the ease of visual tools. Built with modern monorepo architecture and Electron, it provides a seamless experience from design to final code.

### ✨ Key Features

#### � Visual Editor
- **Design Canvas** - Interactive design environment with drag & drop
- **Component Library** - Extensive library of ready-to-use components with preview
- **Property Panel** - Precise property editing with advanced UI/UX
- **Real-time Preview** - Live preview with scaling and responsive modes
- **Grid & Snap** - Smart grid system and snap-to-grid
- **Multi-select & Grouping** - Multiple selection and element grouping

#### 💻 Code Editor
- **Monaco Editor Integration** - Same editor as VS Code
- **IntelliSense** - Smart auto-completion and suggestions
- **Syntax Highlighting** - Professional coloring with artemis-dark theme
- **Error Detection** - Real-time error detection
- **Multi-file Support** - Manage multiple files simultaneously
- **File Tree** - File tree with expand/collapse and icons

#### 📦 Project Management
- **Project Dashboard** - Beautiful dashboard for project management
- **Create Project Wizard** - 3-step project creation wizard
- **Template System** - 6 ready templates (Landing, Dashboard, E-Commerce, Blog, Portfolio, Blank)
- **Project Stats** - Complete stats and information for each project
- **Search & Filter** - Advanced project search and filtering

#### 🔧 Advanced Features
- **Node-based Logic Editor** - Visual programming approach
- **File Management Interface** - Complete file and asset management
- **Project Structure Panel** - Project structure display and management
- **Dark/Light Theme** - Full dark and light theme support
- **Hot Reload** - Instant change reloading
- **Custom Scrollbars** - Beautiful custom scrollbars

### 🚀 Quick Start

#### Prerequisites

- **Node.js** >= 18.0.0
- **pnpm** >= 8.0.0

#### Installation & Run

```bash
# Clone the repository
git clone https://github.com/matinsanei/Artemis.git
cd artemis-project

# Install dependencies
pnpm install
```

#### Run the Application

```bash
# Run Electron app in development mode
pnpm --filter artemis electron:dev
```

#### Build for Production

```bash
# Build for current platform
pnpm --filter artemis build
```

### 🎨 Pages & Features

#### Pages & Features

All features are available in both Persian and English interfaces.

### ⚙️ Tech Stack

| Category | Technology |
|----------|------------|
| **Framework** | React 18.2, Electron 39.1 |
| **Build Tool** | Vite 5.0 |
| **Styling** | Tailwind CSS 3.4, PostCSS |
| **Editor** | Monaco Editor (VS Code) |
| **Icons** | Lucide React |
| **Routing** | React Router v6 |
| **Package Manager** | pnpm (workspace) |
| **Language** | JavaScript (JSX) |
| **Testing** | Vitest, React Testing Library |

### 🎯 Roadmap

#### Phase 1: Foundation (✅ Completed)
- [x] Monorepo structure and project setup
- [x] Main Visual Editor with Canvas
- [x] Component Library Panel
- [x] Node Logic Editor
- [x] Preview Mode
- [x] File Management Interface
- [x] Project Structure Panel
- [x] Monaco Code Editor Integration
- [x] Project Dashboard
- [x] Dark/Light Theme Support

#### Phase 2: Enhancement (🚧 In Progress)
- [ ] Component Playground with Live Preview
- [ ] Debugging Tools (Console, Network, Performance)
- [ ] Advanced Grid System
- [ ] Responsive Design Tools
- [ ] Asset Management System
- [ ] Export to Code (HTML/CSS/React)
--- something new is comming 
#### Phase 3: Advanced Features (📋 Planned)
- [ ] AI-Powered Design Suggestions
- [ ] Real-time Collaboration
- [ ] Plugin System
- [ ] Version Control Integration
- [ ] Cloud Sync

### 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Create a Pull Request

### 📝 License

This project is protected under a Proprietary License. Any copying, distribution, or commercial use without written permission is prohibited.

For more information, see the [LICENSE](LICENSE) file.

### 👨‍💻 Developer

**Matin Sanei**  
- GitHub: [@matinsanei](https://github.com/matinsanei)
- Email: saneimatin33@gmail.com

---

<div align="center">

**ساخته شده با ❤️ توسط Matin Sanei**  
*Made with ❤️ by Matin Sanei*

[![GitHub Stars](https://img.shields.io/github/stars/matinsanei/Artemis?style=social)](https://github.com/matinsanei/Artemis)
[![GitHub Forks](https://img.shields.io/github/forks/matinsanei/Artemis?style=social)](https://github.com/matinsanei/Artemis/fork)

</div>
