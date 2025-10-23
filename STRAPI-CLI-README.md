# 🚀 Strapi CLI - Complete Management Tool

## 📋 Overview
A comprehensive command-line interface for managing Strapi CMS in both development and production environments.

## 🎯 Features

### Development Mode
- ✅ **Local Development** - Run Strapi directly with hot-reload
- ✅ **Docker Development** - Containerized dev environment
- ✅ **Instant Changes** - See updates without rebuilding
- ✅ **Fast Startup** - 5-15 seconds with cache

### Production Mode
- ✅ **Local Production** - Optimized build and start
- ✅ **Docker Production** - Production-ready container
- ✅ **Nginx Integration** - Automatic reverse proxy
- ✅ **Performance Optimized** - Full build with caching

### Management Features
- 📊 **Real-time Logs** - View container/process logs
- 🛑 **Smart Stop** - Stop all instances at once
- 🔨 **Build Tools** - Build, rebuild, clean install
- 🗄️ **Database Tools** - Backup, reset, view location
- 📦 **Dependencies** - Install, update, check for updates
- 🔄 **Upgrade** - Update Strapi to latest version
- 🔧 **Console Access** - Direct Strapi console

## 🚀 Quick Start

### Method 1: Direct Launch
```bash
./strapi-cli.sh
```

### Method 2: Quick Shortcut
```bash
./strapi.sh
```

### Method 3: Via Main CLI
```bash
./ignite-cli.sh
# Choose option 9 (Strapi CMS Management)
# Then choose option 1 (Launch Strapi CLI)
```

## 📖 Menu Structure

### Main Menu (12 Options)

```
🚀 Strapi CMS Manager
════════════════════════════════════════════════════════

 1. 🔧 Start Development Mode (Local)
 2. 🐳 Start Development Mode (Docker)
 3. 🏭 Start Production Mode (Local)
 4. 🐳 Start Production Mode (Docker)

 5. 🔨 Build Strapi
 6. 🔄 Rebuild Docker Images

 7. 📊 View Logs
 8. 🛑 Stop All Instances

 9. 🔧 Open Strapi Console
10. 🗄️  Database Management
11. 📦 Dependency Management
12. 🔄 Upgrade Strapi

13. 🔙 Back to Main CLI
 0. 🚪 Exit
```

## 🔧 Usage Examples

### Start Development (Local)
```bash
./strapi-cli.sh
# Choose: 1
# Strapi will start with hot-reload on http://localhost:1337
```

### Start Development (Docker)
```bash
./strapi-cli.sh
# Choose: 2
# Access: http://localhost:1337/admin
```

### Start Production (Docker)
```bash
./strapi-cli.sh
# Choose: 4
# Access: http://your-server/strapi/admin
```

### View Logs
```bash
./strapi-cli.sh
# Choose: 7
# Then select log source (Production/Development/Real-time)
```

### Backup Database
```bash
./strapi-cli.sh
# Choose: 10 (Database Management)
# Choose: 1 (Backup database)
```

### Update Dependencies
```bash
./strapi-cli.sh
# Choose: 11 (Dependency Management)
# Choose: 2 (Update all dependencies)
```

### Upgrade Strapi
```bash
./strapi-cli.sh
# Choose: 12 (Upgrade Strapi)
# Choose: 1 (Check for updates - dry run)
# Then choose: 2 (Upgrade to latest)
```

## 🗄️ Database Management

### Backup Options
- **Full Backup** - Includes database + uploads
- **Timestamped** - `strapi-backup-YYYYMMDD-HHMMSS.tar.gz`
- **Location** - Root directory

### Database Reset
⚠️ **Warning**: Deletes all data!
- Type `DELETE` to confirm
- Removes `.tmp/data.db`
- Fresh start for development

## 📦 Dependency Management

### Available Operations
1. **Install** - `npm install`
2. **Update All** - `npm update`
3. **Clean Install** - Remove `node_modules` + fresh install
4. **Check Updates** - `npm outdated`

## 🔄 Upgrade System

### Dry Run (Safe)
```bash
Choose: 12 → 1
# Shows what will be updated
# No changes made
```

### Actual Upgrade
```bash
Choose: 12 → 2
# ⚠️ Make sure you have a backup!
# Upgrades to latest Strapi version
```

## 🐳 Docker vs Local

### When to Use Docker
- ✅ Production deployments
- ✅ Consistent environments
- ✅ Nginx reverse proxy needed
- ✅ Multiple services integration

### When to Use Local
- ✅ Quick development
- ✅ Testing changes
- ✅ Direct console access
- ✅ Faster iteration

## 🌐 Access URLs

### Local Development
- **Frontend**: `http://localhost:1337`
- **Admin**: `http://localhost:1337/admin`
- **API**: `http://localhost:1337/api`

### Docker Development
- **Frontend**: `http://localhost:1337`
- **Admin**: `http://localhost:1337/admin`
- **API**: `http://localhost:1337/api`

### Docker Production (with Nginx)
- **Frontend**: `http://your-server/strapi`
- **Admin**: `http://your-server/strapi/admin`
- **API**: `http://your-server/strapi/api`

## 📊 Status Monitoring

The CLI shows real-time status:
```
✅ Strapi (Production Mode) - Running
   🔹 Port: 1337/tcp | Status: Up 2 minutes

✅ Strapi (Development Mode) - Running
   🔹 Port: 1337/tcp | Status: Up 5 minutes

❌ Strapi is not running
```

## 🛠️ Troubleshooting

### Port Already in Use
```bash
# Stop all instances
./strapi-cli.sh → Choose: 8
```

### Database Issues
```bash
# Backup first
./strapi-cli.sh → 10 → 1

# Then reset
./strapi-cli.sh → 10 → 3
```

### Dependencies Not Working
```bash
# Clean install
./strapi-cli.sh → 11 → 3
```

### Container Not Starting
```bash
# Rebuild from scratch
./strapi-cli.sh → 6
```

## 📝 NPM Scripts Available

All standard Strapi scripts:
```json
{
  "build": "strapi build",
  "console": "strapi console",
  "deploy": "strapi deploy",
  "dev": "strapi develop",
  "develop": "strapi develop",
  "start": "strapi start",
  "strapi": "strapi",
  "upgrade": "npx @strapi/upgrade latest",
  "upgrade:dry": "npx @strapi/upgrade latest --dry"
}
```

## 🔗 Integration with Main CLI

The Strapi CLI is fully integrated:
```bash
./ignite-cli.sh
# Main Menu Option 9: Strapi CMS Management
# Sub-option 1: Launch Strapi CLI
```

## 🎯 Best Practices

### Development Workflow
1. Start dev mode (option 1 or 2)
2. Make changes
3. Test immediately (hot-reload)
4. Build when ready (option 5)

### Production Deployment
1. Backup current data (option 10 → 1)
2. Build fresh (option 5)
3. Start production (option 4)
4. Monitor logs (option 7)

### Maintenance
1. Regular backups (daily/weekly)
2. Check for updates (option 12 → 1)
3. Update dependencies (option 11 → 2)
4. Clean rebuild monthly (option 6)

## 🚀 Performance Tips

### Fast Development Cycle
- Use **option 2** (Docker Dev with Cache) - 5-15s startup
- Use **option 1** (Local Dev) for instant changes
- Avoid full rebuilds unless necessary

### Production Optimization
- Use **option 4** (Docker Production)
- Nginx caching enabled
- Build optimizations active
- Minimal image size

## 📚 Additional Resources

- [Strapi Documentation](https://docs.strapi.io)
- [Strapi CLI Reference](https://docs.strapi.io/dev-docs/cli)
- [Docker Documentation](https://docs.docker.com)

## 🆘 Support

For issues:
1. Check logs (option 7)
2. Review status (shows in menu)
3. Try clean rebuild (option 6)
4. Check database (option 10 → 2)

---

**Made with ❤️ for IgniteStack**
