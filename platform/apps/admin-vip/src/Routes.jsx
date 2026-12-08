import React, { useState } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import AuthGate from "components/AuthGate";
import LanguageSwitcher from "components/LanguageSwitcher";
import { MessageSquare, Ticket, Users, ShoppingCart, Settings, Activity, ShieldCheck, Package, Printer, Truck, Warehouse, Palette, LayoutGrid, ImageIcon, ShieldAlert } from "lucide-react";

// -- Vital Pages (keep) --
import CommentManagement from "pages/comment-management";
import SocialModeration from "pages/social-moderation";
import TicketManagement from "pages/ticket-management";
import Members from "pages/members";
import Carts from "pages/carts";
import ApiTest from "pages/ApiTest";
import AdminSettings from "pages/admin-settings";
import WhiteLabel from "pages/white-label";
import CmsTemplates from "pages/cms-templates";
import CatalogManagement from "pages/catalog-management";
import MediaLibrary from "pages/media-library";
import RoleManagement from "pages/role-management";
import OrdersManagement from "pages/orders-management";
import PrintAgent from "pages/print-agent";
import LogisticsManagement from "pages/logistics-management";
import InventoryMonitor from "pages/inventory-monitor";
import Login from "pages/Login";
import FirstAdmin from "pages/FirstAdmin";
import NotFound from "pages/NotFound";

// ----------------------------------------------------------------------
// Admin Dashboard – Launcher for the real tools
// ----------------------------------------------------------------------
const AdminDashboard = () => {
  const { t } = useTranslation();
  const DOMAIN = import.meta.env.VITE_DOMAIN_NAME || '';
  const [logoSrc, setLogoSrc] = useState(`https://artemis.${DOMAIN}/logo.png`);

  const handleLogoError = () => {
    setLogoSrc(`https://artemis.${DOMAIN}/logo.png`);
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

      <div className="absolute top-4 right-4 z-20">
        <LanguageSwitcher compact />
      </div>

      <div className="relative z-10 w-full max-w-4xl">
        {/* ── Title with Logo ── */}
        <div className="flex items-center justify-center gap-4 mb-2">
          <img
            src={logoSrc}
            alt="PixelStack"
            className="h-18 w-18 object-contain rounded-xl"
            onError={handleLogoError}
          />
          <h1 className="text-3xl font-semibold text-white tracking-tight">
            {t('launcher:adminConsole')}
          </h1>
        </div>

        <p className="text-neutral-500 text-sm mb-12 text-center">
          {t('launcher:subtitle')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/comment-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <MessageSquare className="w-8 h-8 text-indigo-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:comments')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:commentsDesc')}</p>
          </Link>

          <Link to="/social-moderation"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-red-500/30 transition-all"
          >
            <ShieldAlert className="w-8 h-8 text-red-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:moderation')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:moderationDesc')}</p>
          </Link>

          <Link to="/ticket-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Ticket className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:tickets')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:ticketsDesc')}</p>
          </Link>

          <Link to="/members"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Users className="w-8 h-8 text-blue-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:members')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:membersDesc')}</p>
          </Link>

          <Link to="/carts"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <ShoppingCart className="w-8 h-8 text-orange-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:carts')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:cartsDesc')}</p>
          </Link>

          <Link to="/admin-settings"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Settings className="w-8 h-8 text-neutral-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:settings')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:settingsDesc')}</p>
          </Link>

          <Link to="/white-label"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Palette className="w-8 h-8 text-pink-400 mb-4" />
            <h2 className="text-white font-medium mb-1">White-label</h2>
            <p className="text-neutral-500 text-sm">Per-shop branding, mode & secrets</p>
          </Link>

          <Link to="/cms-templates"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <LayoutGrid className="w-8 h-8 text-amber-400 mb-4" />
            <h2 className="text-white font-medium mb-1">CMS templates</h2>
            <p className="text-neutral-500 text-sm">Starter homepage for new shops</p>
          </Link>

          <Link to="/catalog"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <LayoutGrid className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Catalog items</h2>
            <p className="text-neutral-500 text-sm">Showcase content for catalog-mode shops</p>
          </Link>

          <Link to="/media"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <ImageIcon className="w-8 h-8 text-sky-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Media library</h2>
            <p className="text-neutral-500 text-sm">Per-shop uploads, no Strapi needed</p>
          </Link>

          <Link to="/role-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <ShieldCheck className="w-8 h-8 text-violet-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:roles')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:rolesDesc')}</p>
          </Link>

          <Link to="/orders"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Package className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:orders')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:ordersDesc')}</p>
          </Link>

          <Link to="/printers"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Printer className="w-8 h-8 text-cyan-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:printers')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:printersDesc')}</p>
          </Link>

          <Link to="/logistics"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Truck className="w-8 h-8 text-yellow-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:logistics')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:logisticsDesc')}</p>
          </Link>

          <Link to="/inventory"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-red-500/30 transition-all"
          >
            <Warehouse className="w-8 h-8 text-red-400 mb-4" />
            <h2 className="text-white font-medium mb-1">{t('launcher:inventory', 'Inventory Monitor')}</h2>
            <p className="text-neutral-500 text-sm">{t('launcher:inventoryDesc', 'Saleor price & stock — stale prioritized')}</p>
          </Link>
        </div>

        <div className="mt-8 text-center">
          <Link to="/api-test"
            className="inline-flex items-center gap-2 text-xs text-neutral-600 hover:text-neutral-400 transition-colors"
          >
            <Activity className="w-3 h-3" /> {t('launcher:apiDiagnostics')}
          </Link>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// Routes Configuration
// ----------------------------------------------------------------------
const Routes = () => {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          {/* Public routes (no auth required) */}
          <Route path="/login" element={<Login />} />
          <Route path="/first-admin" element={<FirstAdmin />} />

          {/* Protected routes (AuthGate checks setup status + token + /me) */}
          <Route path="/" element={<AuthGate><AdminDashboard /></AuthGate>} />

          <Route path="/comment-management" element={<AuthGate><CommentManagement /></AuthGate>} />
          <Route path="/social-moderation" element={<AuthGate><SocialModeration /></AuthGate>} />
          <Route path="/ticket-management" element={<AuthGate><TicketManagement /></AuthGate>} />
          <Route path="/members" element={<AuthGate><Members /></AuthGate>} />
          <Route path="/carts" element={<AuthGate><Carts /></AuthGate>} />

          <Route path="/admin-settings" element={<AuthGate><AdminSettings /></AuthGate>} />
          <Route path="/white-label" element={<AuthGate><WhiteLabel /></AuthGate>} />
          <Route path="/cms-templates" element={<AuthGate><CmsTemplates /></AuthGate>} />
          <Route path="/catalog" element={<AuthGate><CatalogManagement /></AuthGate>} />
          <Route path="/media" element={<AuthGate><MediaLibrary /></AuthGate>} />
          <Route path="/role-management" element={<AuthGate><RoleManagement /></AuthGate>} />
          <Route path="/orders" element={<AuthGate><OrdersManagement /></AuthGate>} />
          <Route path="/printers" element={<AuthGate><PrintAgent /></AuthGate>} />
          <Route path="/api-test" element={<AuthGate><ApiTest /></AuthGate>} />
          <Route path="/logistics" element={<AuthGate><LogisticsManagement /></AuthGate>} />
          <Route path="/inventory" element={<AuthGate><InventoryMonitor /></AuthGate>} />

          {/* Catch-all */}
          <Route path="*" element={<AuthGate><NotFound /></AuthGate>} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
