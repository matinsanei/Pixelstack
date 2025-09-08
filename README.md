# 🔥 IgniteStack

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE.md)
[![Status: Active](https://img.shields.io/badge/Status-Active-success.svg)]()
[![Dockerized](https://img.shields.io/badge/Dockerized-Yes-blue.svg?logo=docker)]()

**IgniteStack is a production-ready, containerized platform accelerator for building powerful headless e-commerce solutions. It seamlessly integrates Strapi, Saleor, and a custom Node.js orchestrator with a high-performance Next.js frontend.**

This boilerplate is designed to save developers and agencies hundreds of hours in setup, configuration, and debugging, allowing them to focus on building unique features from day one.

---

## 🏛️ Core Philosophy

The modern e-commerce landscape requires a complex interplay of services: a headless CMS for content, a robust e-commerce engine for transactions, and a custom backend for unique business logic. Setting up this infrastructure is a significant, time-consuming, and error-prone challenge.

**IgniteStack solves this problem.** It provides a stable, pre-configured, and fully containerized foundation, allowing you to launch sophisticated projects with confidence and speed.

## ✨ Key Features

-   **Monorepo Architecture:** Managed with `pnpm workspaces` for clean, centralized dependency management.
-   **Integrated Core Services:**
    -   **Strapi v5:** For flexible, headless content management.
    -   **Saleor:** A GraphQL-first, enterprise-ready e-commerce engine.
-   **Custom Orchestrator API:** A powerful Node.js (Express.js) backend that acts as the central engine, connecting services and implementing custom business logic.
-   **High-Performance Frontend:** A modern, server-side rendered frontend built with **Next.js** and React.
-   **Fully Containerized:** The entire platform (13+ services) is managed by **Docker Compose** for consistent environments and easy deployment.
-   **Production-Ready:** Includes an **Nginx** reverse proxy for routing, security, and serving all applications under a single domain.

## 🏗️ Architecture Diagram

This diagram illustrates the high-level architecture and data flow within IgniteStack:

```mermaid
graph TD
    subgraph "User's Browser"
        A[User]
    end

    subgraph "Server (VM)"
        B[Nginx Reverse Proxy]

        subgraph "Docker Network"
            C[Next.js Frontend]
            D[React Admin Panel]
            E[Custom API / Orchestrator]
            F[Strapi CMS]
            G[Saleor API]
            H[MongoDB]
            I[PostgreSQL]
            J[Redis]
            K[...]
        end
    end

    A --> B
    B -- / --> C
    B -- /admin/ --> D
    B -- /strapi/ --> F
    B -- /api/ --> E

    C --> E
    D --> E

    E --> F
    E --> G
    E --> H

    F --> I
    G --> I
    G --> J
```

## 🛠️ Tech Stack

-   **Frontend:** Next.js, React, Tailwind CSS
-   **Backend (Orchestrator):** Node.js, Express.js
-   **CMS:** Strapi v5
-   **E-commerce:** Saleor
-   **Databases:** PostgreSQL, MongoDB, SQLite, Redis
-   **DevOps:** Docker, Docker Compose, Nginx
-   **Package Manager:** pnpm

## 🚀 Getting Started

### Prerequisites

-   Docker
-   Docker Compose
-   Node.js (for local development)
-   `pnpm`

### Installation & Configuration

1.  **Clone the repository:**
    ```bash
    git clone [your-repo-url]
    cd IgniteStack
    ```
2.  **Configure Environment Variables:**
    Create a `.env` file at the root of the project by copying the `.env.example` file. Fill in the required variables.
    ```bash
    cp .env.example .env
    ```
3.  **Build the Docker images:**
    This may take a while on the first run.
    ```bash
    docker compose build
    ```
4.  **Run the platform:**
    ```bash
    docker compose up -d
    ```

## 🌐 Available Services

Once the platform is running, the services will be available at the following paths (proxied through Nginx):

| Service             | URL                                   |
| ------------------- | ------------------------------------- |
| Web Frontend        | `http://[your-server-ip]/`            |
| Custom Admin Panel  | `http://[your-server-ip]/admin/`        |
| Strapi Admin Panel  | `http://[your-server-ip]/strapi/admin/` |
| Saleor Dashboard    | `http://[your-server-ip]/dashboard/`    |
| Custom API          | `http://[your-server-ip]/api/`          |

---

## 📄 License

This is a proprietary software. Please see the [LICENSE.md](LICENSE.md) file for more details.
