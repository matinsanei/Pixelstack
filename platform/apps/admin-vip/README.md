# Admin VIP Dashboard

The **Admin VIP Dashboard** (`platform/apps/admin-vip`) is a React single-page application (SPA) powered by **Vite**, **Tailwind CSS**, and modern React hooks. It serves as the primary operational and merchant intelligence console for PixelStack Enterprise and Artemify.

## Architecture

- **Framework:** React 18 + Vite SPA
- **Styling:** Tailwind CSS + custom enterprise dashboard theme
- **BFF Integration:** Connects to the Custom API Gateway (`platform/apps/api`) via Axios and custom query hooks (`useAdminApi.js`)
- **Routing:** React Router v6

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm 9+

### Environment Configuration

Create or update `.env` in `platform/apps/admin-vip/`:

```bash
# API Gateway Target
VITE_API_URL=https://api.artemify.cloud
VITE_ADMIN_API_URL=https://api.artemify.cloud/api/admin
```

For local development against the local Docker network:
```bash
VITE_API_URL=http://localhost:3000
VITE_ADMIN_API_URL=http://localhost:3000/api/admin
VITE_OPERATIONS_API_URL=http://localhost:10101
```

### Local Development

```bash
# Install dependencies
pnpm install

# Start Vite dev server (default port: 5173)
pnpm dev

# Build for production
pnpm build

# Preview production build locally
pnpm preview
```

### Docker Ports
- **Local Dev Container:** Mapped to host port `:5174` (forwarded from container `:5173`)
- **Production Nginx:** Served via edge reverse proxy (Traefik) at `admin.artemify.cloud`

## Key Directory Structure

```text
src/
├── components/       # Shared UI components (tables, modals, stat cards)
├── hooks/            # Data-fetching hooks (useAdminApi, useDashboardData)
├── pages/            # Feature views (Executive Overview, Sales, Orders, Catalog)
├── services/         # API client configurations and error handling
└── utils/            # Formatting helpers, token storage, and currency formatters
```
