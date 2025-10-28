# 🔥 IgniteStack Scripts

Beautiful and user-friendly scripts to manage your IgniteStack platform with colorful output, emojis, and real-time monitoring.

## 🚀 Available Scripts

### 1. Main Control Script - `ignite.sh`
Master script to control the entire platform with beautiful UI:

```bash
./ignite.sh up           # Start all services with build
./ignite.sh start        # Start all services (alias for up)
./ignite.sh down         # Stop all services gracefully
./ignite.sh stop         # Stop all services (alias for down)
./ignite.sh restart      # Restart all services with status check
./ignite.sh logs         # Show all service logs in real-time
./ignite.sh logs custom-api  # Show specific service logs
```

### 2. Status Checker - `scripts/status.sh`
Comprehensive status display with health monitoring:

```bash
./scripts/status.sh      # Show detailed status of all 14 services
```

**Features:**
- ✅ Real-time container status (Running/Stopped/Unhealthy)
- 🏥 Health check monitoring for databases and services
- 🌐 Quick access URLs for all web interfaces
- 📊 Service count summary
- 🎨 Beautiful colored output with Unicode symbols

## ⚡ Quick Access Aliases

Add these to your shell for instant access (automatically added to ~/.bashrc):

```bash
# Main control commands
ignite up            # Start platform with beautiful startup sequence
ignite down          # Stop platform gracefully  
ignite restart       # Restart with automatic status check
ignite logs          # View all service logs
ignite logs strapi   # View specific service logs

# Status monitoring
ignite-status        # Quick status check with health indicators
```

## 🎨 Features

- ✨ **Beautiful UI**: Colored output with Unicode symbols and emojis
- 🎯 **Smart Monitoring**: Real-time health checks for all 14 services
- 🔗 **Quick URLs**: Direct links to all web interfaces
- 📊 **Status Summary**: Running/total service counts
- � **One-Command Deploy**: Build and start everything with one command
- 📝 **Advanced Logging**: Service-specific and combined log viewing
- 🏥 **Health Checks**: Monitor database and service health states
- ⚡ **Fast Access**: Convenient aliases for daily operations

## 🏗️ Monitored Services

The status checker monitors all 14 platform services:

### 🚀 Frontend Services
- **Nginx Proxy** - Main reverse proxy and load balancer
- **Web Frontend** - Main customer-facing website  
- **Admin Frontend** - Administrative dashboard
- **Server Frontend** - Development control panel
- **Saleor Dashboard** - E-commerce management interface

### ⚙️ Backend Services  
- **Custom API** - Your main application API
- **Saleor API** - E-commerce backend API
- **Strapi CMS** - Content management system

### 🗄️ Database & Cache Services
- **MongoDB** - Primary database with health monitoring
- **Saleor Database** (PostgreSQL) - E-commerce data
- **Custom Redis** - Application caching
- **Saleor Redis** - E-commerce caching

### 🔧 Infrastructure Services
- **Jaeger Tracing** - Distributed tracing and monitoring
- **Mailpit** - Email testing and debugging

## 🌐 Service URLs & Access Points

When all services are running, access your platform through:

### 🎯 Main Interfaces
- 🌍 **Web Frontend**: http://localhost - Main customer website
- 👥 **Admin Panel**: http://localhost/admin - Administrative interface  
- ⚙️ **Server Control**: http://localhost/server - Development dashboard

### 📝 Content & E-commerce
- 📝 **Strapi CMS**: http://localhost:1337 - Content management
- 🛒 **Saleor GraphQL**: http://localhost/api/saleor - E-commerce API

### 🔧 Development Tools
- 📧 **Mailpit**: http://localhost:8025 - Email testing interface
- 🔍 **Jaeger**: http://localhost:16686 - Distributed tracing UI

## 🔧 Usage Examples

### Basic Operations
```bash
# Start the entire platform
./ignite.sh up
# Output: Beautiful startup sequence with service status

# Quick status check
./scripts/status.sh
# Output: Colored status of all 14 services with health indicators

# Stop everything gracefully  
./ignite.sh down
```

### Advanced Usage
```bash
# Monitor specific service logs
./ignite.sh logs custom-api
./ignite.sh logs mongodb

# Restart with automatic status verification
./ignite.sh restart

# Check if databases are healthy
./scripts/status.sh | grep "Database"
```

### Daily Workflow
```bash
# Morning startup
ignite up

# Check everything is working
ignite-status  

# Monitor API during development
ignite logs custom-api

# End of day shutdown
ignite down
```

## 🚨 Status Indicators

The status checker shows different states:

- ✅ **Running** - Service is up and healthy
- ⏳ **Starting** - Service is initializing  
- ⏳ **Unhealthy** - Service running but health check failing
- ❌ **Stopped** - Service is not running
- ❌ **Not Found** - Container doesn't exist

## 🎯 Health Monitoring

Services with health checks:
- **MongoDB**: Connection and ping test
- **Custom Redis**: Authentication and ping
- **Saleor Database**: PostgreSQL ready check  
- **Saleor Redis**: Basic ping test

---

**Made with ❤️ for IgniteStack Platform**  
*Beautiful, reliable, and developer-friendly container management*
