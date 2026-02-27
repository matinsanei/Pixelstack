import React from "react";
import { BrowserRouter, Routes as RouterRoutes, Route } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
// Add your imports here
import ExecutiveOverviewDashboard from "pages/executive-overview-dashboard";
import SalesAnalyticsDashboard from "pages/sales-analytics-dashboard";
import FinancialPerformanceDashboard from "pages/financial-performance-dashboard";
import OperationsCommandCenter from "pages/operations-command-center";
import CustomerIntelligenceHub from "pages/customer-intelligence-hub";
import ProductCatalogManagement from "pages/product-catalog-management";
import ApiTest from "pages/ApiTest";

// The component for creating and editing products
import ProductCreationManagement from "pages/product-creation-management";

// Comment Management
import CommentManagement from "pages/comment-management";

// Ticket Management
import TicketManagement from "pages/ticket-management";

import NotFound from "pages/NotFound";
import Login from "pages/Login";
import AdminSettings from "pages/admin-settings";

const Routes = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('pixelstack_admin_token') : null;
  return (
    <BrowserRouter
      basename="/admin-panel"
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          <Route path="/login" element={<Login />} />
          {!token ? (
            <Route path="*" element={<Login />} />
          ) : (
            <>
              <Route path="/" element={<ExecutiveOverviewDashboard />} />
              <Route path="/executive-overview-dashboard" element={<ExecutiveOverviewDashboard />} />
              <Route path="/sales-analytics-dashboard" element={<SalesAnalyticsDashboard />} />
              <Route path="/financial-performance-dashboard" element={<FinancialPerformanceDashboard />} />
              <Route path="/operations-command-center" element={<OperationsCommandCenter />} />
              <Route path="/customer-intelligence-hub" element={<CustomerIntelligenceHub />} />
              <Route path="/product-catalog-management" element={<ProductCatalogManagement />} />
              <Route path="/api-test" element={<ApiTest />} />
              <Route path="/admin-settings" element={<AdminSettings />} />
              <Route path="/comment-management" element={<CommentManagement />} />
              <Route path="/ticket-management" element={<TicketManagement />} />

              {/* --- New and Updated Routes for Product Management --- */}
              <Route path="/dashboard/products/add" element={<ProductCreationManagement />} />
              {/* <Route path="/dashboard/products/:productId" element={<ProductCreationManagement />} /> */}
              <Route path="/dashboard/products/:productId/edit" element={<ProductCreationManagement />} />
              {/* --- End of Changes --- */}

              <Route path="*" element={<NotFound />} />
            </>
          )}
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;