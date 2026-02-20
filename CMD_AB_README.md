# Project IgniteStack: Artemis A/B Integration Strategy

**Document Version:** 1.0
**Last Updated:** 20 feb 2026

## 1. Executive Summary

This document provides a comprehensive technical overview and strategic roadmap for integrating the **Artemis Plugin Engine** into the existing IgniteStack e-commerce platform. The primary objective is to evolve our current architecture into a dynamic, **Content-Driven Frontend** capable of rapid personalization and A/B testing, thereby increasing development velocity and business agility.

We will adopt a **Strangler Fig Pattern** for this integration, ensuring minimal disruption to the live production environment while incrementally delivering value. This document outlines the current state of the architecture, the chosen integration strategy, and a detailed, phased roadmap for achieving the Minimum Viable Product (MVP).

---

## 2. Current State Architecture

Our current platform consists of two powerful but entirely **decoupled and isolated systems**.

### 2.1. The Core E-commerce Rendering Pipeline

This is the live, stable system responsible for rendering the e-commerce storefront.

**Data Flow:**

```mermaid
graph TD
    A[Strapi CMS] --> B{Main Backend: layout.service};
    B --> C[Saleor E-commerce];
    C --> B;
    B --> D[Next.js Frontend];
```

1.  **Layout Fetch:** The `layout.service` in our main backend (`platform/apps/api`) fetches the page structure (component blocks, order) from our Headless CMS, **Strapi**.
2.  **Data Enrichment:** It then extracts required product IDs from the layout and enriches them with real-time commerce data (e.g., pricing, stock) from our e-commerce platform, **Saleor**.
3.  **Final Payload:** Finally, it merges the two data sources into a single, comprehensive JSON payload and sends it to the frontend.
4.  **Frontend Rendering:** The Next.js frontend (`platform/apps/web`) utilizes a `DynamicPageClient` component, which is already capable of dynamically rendering a page based on this incoming JSON structure.

**Status:** This pipeline is **live, stable, and functional**. The frontend is architecturally prepared for dynamic rendering.

### 2.2. The Artemis Plugin Engine

This is a sophisticated, standalone plugin engine developed as a separate monorepo (`cms-middleware/apps/artemis-api`).

**Core Capabilities:**

*   **Plugin Registry:** A system for registering and managing React components as versioned, reusable plugins.
*   **Plugin Installer:** An API to "install" an instance of a plugin into a specific "project" (e.g., a webpage like `homepage`), complete with its own configuration (`props`).
*   **Comprehensive API:** A rich set of endpoints to manage the entire lifecycle of plugins, from registration to installation and versioning.

**Status:** Artemis is a **powerful, feature-complete, but isolated island**. It currently has no role in the core rendering pipeline.

---

## 3. The Integration Strategy: A Phased, Low-Risk Approach

After careful consideration of multiple architectural patterns, we have selected the **Strangler Fig Pattern** as the optimal strategy for this integration. Instead of a high-risk "big bang" replacement, we will introduce Artemis as a complementary service that gradually takes over parts of the page rendering logic.

**Why this strategy?**

*   **Minimal Risk:** The core e-commerce functionality remains untouched and stable. A failure in Artemis will not bring down the entire site.
*   **Rapid Time-to-Value:** This approach allows us to implement and validate the first A/B test on a small, controlled part of the site in the shortest possible time.
*   **Incremental Migration:** It provides a safe and proven path to progressively migrate more UI components to be managed by Artemis, eventually leading to a fully dynamic architecture if desired.

**Target Data Flow with Artemis:**

```mermaid
graph TD
    subgraph Core Backend
        A[Strapi CMS] --> B{layout.service};
        B --> C{Artemis API Call};
        C --> D[Merge Responses];
        D --> E[Next.js Frontend];
    end
    subgraph Artemis Service
        F[Artemis API] --> G[Plugin DB];
        C --> F;
    end
```

1.  The `layout.service` fetches the main layout from Strapi.
2.  It identifies a special block type, `ArtemisBlock`, which contains a `project_id`.
3.  It makes a non-blocking API call to the Artemis API (`GET /api/plugins/instances/:projectId`) to fetch the dynamic components for that block.
4.  Artemis API contains the A/B testing logic, returning the correct component variant for the user.
5.  The `layout.service` injects the response from Artemis into the final JSON payload sent to the frontend.

---

## 4. The MVP Roadmap

To achieve a functional MVP, the following phases must be executed in sequence.

### Phase 1: Strapi Content Modeling

*   [ ] **Define `ArtemisBlock` Component:** In Strapi, create a new reusable component named `ArtemisBlock`.
*   [ ] **Add `project_id` Field:** This component will contain a single `String` or `UID` field: `project_id`.
*   [ ] **Update Dynamic Zone:** Allow the `ArtemisBlock` to be used within the Dynamic Zone of your page content types.

### Phase 2: Artemis API Hardening & Optimization

*   [ ] **Validate Endpoint:** Ensure the `GET /api/plugins/instances/:projectId` endpoint returns a clean, standardized, and predictable JSON structure.
*   [ ] **Implement Caching:** Introduce a caching layer (e.g., Redis) for this endpoint to prevent database overload from frequent frontend requests. Set a reasonable TTL (e.g., 5-10 minutes).

### Phase 3: Core Backend Enhancement (`layout.service`)

*   [ ] **Identify Artemis Blocks:** Modify the `layout.service` to iterate through the layout from Strapi and identify any blocks of type `ArtemisBlock`.
*   [ ] **Parallel, Fault-Tolerant Fetching:** For each `ArtemisBlock` found, make an asynchronous API call to the Artemis API. These calls should be executed in parallel (e.g., using `Promise.allSettled`).
*   [ ] **Implement Circuit Breaker/Timeout:** Each request to Artemis must have a short timeout (e.g., 500ms). If the request fails or times out, the service should log the error but not fail the entire page render. It should inject an empty array or a fallback state for that block.
*   [ ] **Inject Payload:** Merge the successful responses from Artemis into the final JSON payload.

### Phase 4: A/B Testing Logic Implementation (in Artemis)

*   [ ] **Extend Plugin Installation:** Add a `variant` field (e.g., 'A', 'B') to the plugin installation process. This allows installing two different configurations of the same plugin for the same project.
*   [ ] **Implement Variant Selection Logic:** The `GET /instances/:projectId` service in Artemis must be updated. It should accept a `userId` or `sessionId` as a query parameter. Based on a simple hashing of this ID, it will decide whether to return the 'A' or 'B' variant plugins.

### Phase 5: Frontend Integration (`DynamicPageClient`)

*   [ ] **Adapt Data Source:** In the main Next.js page (`/app/(main)/page.tsx`), modify the data fetching function to call the core backend API, which now returns the composite JSON.
*   [ ] **Enhance Renderer:** Update the `DynamicPageClient` to recursively render the components returned from Artemis. It needs a mapping from `component_name` to the actual React component implementation.

---

## 5. MVP Success Criteria

The MVP will be considered complete and successful when the following capabilities are demonstrated:

*   [ ] **Dynamic Placement:** An administrator can add an `ArtemisBlock` to a page via Strapi, and the corresponding dynamic components from Artemis are rendered correctly on the frontend.
*   [ ] **A/B Test Execution:** We can configure two different variants of a component in Artemis and confirm that different users are served different versions.
*   [ ] **Resilience:** The main website remains fully functional even if the Artemis API is unavailable.
*   [ ] **End-to-End Flow:** The entire data pipeline, from Strapi to the final render in the browser, is functional and verifiable.

---

## 6. Current Project Status (Summary)

| Component | Estimated Progress |
| :--- | :--- |
| **Backend Plugin Engine** | **~90%** |
| **Backend A/B Test Logic** | **~5%** |
| **Admin UI for Configuration** | **~20%** |
| **Frontend Dynamic Renderer** | **~95%** |
| **Final Integration Layer** | **~0%** |
| **Overall MVP Progress** | **~45%** |
