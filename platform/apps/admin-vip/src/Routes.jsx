import React, { useState } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import AuthGate from "components/AuthGate";
import { MessageSquare, Ticket, Users, ShoppingCart, Settings, Activity, ShieldCheck, Package, Printer, Truck } from "lucide-react";

// -- Vital Pages (keep) --
import CommentManagement from "pages/comment-management";
import TicketManagement from "pages/ticket-management";
import Members from "pages/members";
import Carts from "pages/carts";
import ApiTest from "pages/ApiTest";
import AdminSettings from "pages/admin-settings";
import RoleManagement from "pages/role-management";
import OrdersManagement from "pages/orders-management";
import PrintAgent from "pages/print-agent";
import LogisticsManagement from "pages/logistics-management";
import Login from "pages/Login";
import FirstAdmin from "pages/FirstAdmin";
import NotFound from "pages/NotFound";

// ----------------------------------------------------------------------
// Admin Dashboard – Launcher for the real tools
// ----------------------------------------------------------------------
const AdminDashboard = () => {
  const DOMAIN = import.meta.env.VITE_DOMAIN_NAME || '';
  const [logoSrc, setLogoSrc] = useState(`https://artemis.${DOMAIN}/logo.png`);

  const handleLogoError = () => {
    setLogoSrc(`https://artemis.${DOMAIN}/logo.png`);
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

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
            Admin Console
          </h1>
        </div>

        <p className="text-neutral-500 text-sm mb-12 text-center">
          Operational command center for PixelStack Enterprise
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/comment-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <MessageSquare className="w-8 h-8 text-indigo-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Comments</h2>
            <p className="text-neutral-500 text-sm">Moderate & respond to customer reviews</p>
          </Link>

          <Link to="/ticket-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Ticket className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Tickets</h2>
            <p className="text-neutral-500 text-sm">Support requests & helpdesk queue</p>
          </Link>

          <Link to="/members"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Users className="w-8 h-8 text-blue-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Members</h2>
            <p className="text-neutral-500 text-sm">User accounts & administrator management</p>
          </Link>

          <Link to="/carts"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <ShoppingCart className="w-8 h-8 text-orange-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Carts</h2>
            <p className="text-neutral-500 text-sm">Active shopping carts & guest sessions</p>
          </Link>

          <Link to="/admin-settings"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Settings className="w-8 h-8 text-neutral-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Settings</h2>
            <p className="text-neutral-500 text-sm">Platform configuration & tokens</p>
          </Link>

          <Link to="/role-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <ShieldCheck className="w-8 h-8 text-violet-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Roles</h2>
            <p className="text-neutral-500 text-sm">Team roles & permission management</p>
          </Link>

          <Link to="/orders"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Package className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Orders</h2>
            <p className="text-neutral-500 text-sm">All purchases & transaction history</p>
          </Link>

          <Link to="/printers"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Printer className="w-8 h-8 text-cyan-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Printers</h2>
            <p className="text-neutral-500 text-sm">Local print agents & invoice printing</p>
          </Link>

          <Link to="/logistics"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Truck className="w-8 h-8 text-yellow-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Logistics</h2>
            <p className="text-neutral-500 text-sm">Shipping rules, couriers & post rates</p>
          </Link>
        </div>

        <div className="mt-8 text-center">
          <Link to="/api-test"
            className="inline-flex items-center gap-2 text-xs text-neutral-600 hover:text-neutral-400 transition-colors"
          >
            <Activity className="w-3 h-3" /> API Diagnostics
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
          <Route path="/ticket-management" element={<AuthGate><TicketManagement /></AuthGate>} />
          <Route path="/members" element={<AuthGate><Members /></AuthGate>} />
          <Route path="/carts" element={<AuthGate><Carts /></AuthGate>} />

          <Route path="/admin-settings" element={<AuthGate><AdminSettings /></AuthGate>} />
          <Route path="/role-management" element={<AuthGate><RoleManagement /></AuthGate>} />
          <Route path="/orders" element={<AuthGate><OrdersManagement /></AuthGate>} />
          <Route path="/printers" element={<AuthGate><PrintAgent /></AuthGate>} />
          <Route path="/api-test" element={<AuthGate><ApiTest /></AuthGate>} />
          <Route path="/logistics" element={<AuthGate><LogisticsManagement /></AuthGate>} />

          {/* Catch-all */}
          <Route path="*" element={<AuthGate><NotFound /></AuthGate>} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
