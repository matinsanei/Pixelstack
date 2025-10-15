# 🔥 IgniteStack Ultra CLI

The ultimate developer experience for managing your IgniteStack platform! A powerful, beautiful, and feature-rich command-line interface that makes container orchestration a breeze.

## ✨ Features

### 🚀 **Core Operations**
- **Start/Stop/Restart** all services with beautiful animations
- **Real-time status dashboard** with health monitoring
- **Live log streaming** with service-specific filtering
- **Quick actions** for rapid development workflows

### 🛠️ **Service Management**
- Individual service control (start, stop, restart)
- Service health checks and diagnostics
- Container inspection and resource monitoring
- Service rebuilding with cache invalidation

### 🗄️ **Database Operations**
- MongoDB and PostgreSQL shell access
- Database backup and restore functionality
- Database health monitoring
- Connection status verification

### 🧹 **Cleanup & Maintenance**
- Docker cache cleaning
- Unused image/volume/network removal
- Full system cleanup with warnings
- Disk usage analysis
- Docker optimization

### 📊 **Monitoring & Diagnostics**
- Comprehensive system information
- Resource usage monitoring
- Log export functionality
- Service inspection tools

### ⚡ **Quick Actions**
- Fast boot (core services only)
- Quick restart of essential services
- Quick cleanup and optimization
- One-click URL opening
- Quick backup functionality

## 🎮 Usage

### Interactive Mode
```bash
./ignite-cli.sh
```
Launch the beautiful interactive menu system with full navigation.

### Command Line Mode
```bash
./ignite-cli.sh start          # Start all services
./ignite-cli.sh stop           # Stop all services
./ignite-cli.sh restart        # Restart all services
./ignite-cli.sh status         # Show status dashboard
./ignite-cli.sh logs           # Show all logs
./ignite-cli.sh logs nginx     # Show specific service logs
./ignite-cli.sh cleanup        # Full system cleanup
./ignite-cli.sh info           # Show system information
```

## 🎨 Interface Features

### Beautiful UI Elements
- **Colorful headers** with Unicode art
- **Status indicators** with emojis and colors
- **Progress animations** for long-running operations
- **Confirmations** for destructive operations
- **Contextual help** and guidance

### Smart Interactions
- **Intelligent defaults** for common operations
- **Safety confirmations** for risky actions
- **Graceful error handling** with helpful messages
- **Breadcrumb navigation** in complex menus

## 🔧 System Requirements

- **Docker** and **Docker Compose** installed
- **Bash** shell (Linux/macOS)
- **Root/sudo access** for Docker operations
- **Terminal** with color support

## 📋 Menu Structure

```
🔥 IgniteStack Ultra CLI
├── 🚀 Start All Services
├── 🛑 Stop All Services  
├── ⚙️ Restart All Services
├── 📊 Show Status Dashboard
├── 🔍 View Logs Menu
│   ├── Live logs (all services)
│   ├── Individual service logs
│   └── Log export functionality
├── 🔧 Service Management
│   ├── Start/Stop/Restart individual services
│   ├── Service health checks
│   ├── Service inspection
│   ├── Scale services
│   └── Rebuild services
├── 🗄️ Database Operations
│   ├── MongoDB shell
│   ├── PostgreSQL shell
│   ├── Create backups
│   ├── Restore backups
│   ├── Database status
│   └── Database logs
├── 🧹 Cleanup & Maintenance
│   ├── Clean Docker cache
│   ├── Remove unused images
│   ├── Remove unused volumes
│   ├── Full system cleanup
│   ├── Show disk usage
│   └── Optimize Docker
├── 📦 Build & Deploy (Coming Soon)
├── 🛠️ Development Tools (Coming Soon)
├── 💾 Backup & Restore (Coming Soon)
├── 🪄 Quick Actions
│   ├── Quick start (fast boot)
│   ├── Quick restart
│   ├── Quick status
│   ├── Quick logs
│   ├── Quick cleanup
│   ├── Open all URLs
│   ├── Quick backup
│   └── Health check all
└── 🤖 System Information
```

## 🌐 Access Points

After starting services, you can access:

- **Main Website**: http://localhost
- **Admin Panel**: http://localhost/admin
- **Saleor API**: http://localhost/saleor/graphql/
- **Strapi CMS**: http://localhost/strapi
- **Server Control**: http://localhost/control
- **Jaeger Tracing**: http://localhost:16686
- **Mail Testing**: http://localhost:8025

## 🎯 Quick Start

1. **Make executable**:
   ```bash
   chmod +x ignite-cli.sh
   ```

2. **Launch interactive mode**:
   ```bash
   ./ignite-cli.sh
   ```

3. **Choose option 1** to start all services

4. **Choose option 4** to see status dashboard

5. **Choose option 12** for quick actions

## 🚨 Safety Features

- **Confirmation prompts** for destructive operations
- **Graceful service shutdown** procedures
- **Backup creation** before major operations
- **Error handling** with rollback capabilities
- **Resource monitoring** to prevent system overload

## 🎨 Customization

The CLI uses a rich color scheme and Unicode symbols:
- 🔥 Fire: Main branding
- 🚀 Rocket: Start operations
- 🛑 Stop: Stop operations
- ⚙️ Gear: Configuration/settings
- 📊 Chart: Status/monitoring
- 🔍 Search: Logs/inspection
- 🧹 Broom: Cleanup operations

## 🤝 Contributing

This CLI is part of the IgniteStack platform. To contribute:

1. Test new features thoroughly
2. Maintain the existing UI/UX standards
3. Add appropriate error handling
4. Update this documentation

## 📝 Version History

- **v2.0.0** - Ultra CLI with full interactive interface
- **v1.0.0** - Basic script functionality

## 💡 Tips & Tricks

- Use **Tab completion** where available
- **Ctrl+C** safely exits from log viewing
- **Quick actions menu** (option 12) for common tasks
- **Status dashboard** auto-refreshes on service changes
- **Log export** saves to timestamped directories

---

🔥 **Happy coding with IgniteStack!** 🔥

*May your containers always be healthy and your deployments always succeed!*