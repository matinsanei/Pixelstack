# IgniteStack CLI - Changelog

## Version 2.1.0 - Fast Boot Update (October 23, 2025)

### ✨ New Features

#### 1. **Start with Cache (Fast Mode)**
Added new cached start options that skip image rebuilding and downloading:

**Main Menu Changes:**
- **Option 1:** Start All Services (Full rebuild)
- **Option 2:** 🆕 Start All Services (with Cache - Fast) ⚡
  - No rebuild (`--build` flag removed)
  - Uses existing Docker images
  - 3-5x faster startup time
  - Perfect for development/testing

**Database Menu Changes:**
- **Option 1:** Start Database Infrastructure (Full)
- **Option 2:** 🆕 Start Database (with Cache - Fast) ⚡
  - Direct `docker compose up -d` 
  - No image pull or rebuild
  - Fast initialization

### 🎯 Use Cases

**Use Full Start (Option 1) when:**
- First time setup
- After code changes
- After Dockerfile modifications
- When you need latest images

**Use Cached Start (Option 2) when:**
- Restarting stopped containers
- Daily development work
- Quick testing
- No code changes made

### 📊 Performance Comparison

| Mode | Startup Time | Use Case |
|------|--------------|----------|
| Full Start | 2-5 minutes | Initial setup, after changes |
| Cached Start | 15-45 seconds | Daily restarts, testing |

### 🔧 Technical Details

**Cached Mode Implementation:**
```bash
# Main services
sudo docker compose up -d  # No --build flag

# Database infrastructure  
docker compose -f docker-compose.db.yml up -d  # No pull or build
```

**Benefits:**
- ✅ Faster iteration during development
- ✅ Less bandwidth usage
- ✅ Reduced CPU load
- ✅ Better developer experience
- ✅ Preserves existing containers if possible

### 📝 Menu Structure Updates

**Main Menu:** Now 14 options (was 13)
**Database Menu:** Now 11 options (was 10)

All option numbers shifted by +1 to accommodate new cached start options.

### 🚀 Quick Start

```bash
# Fast boot for daily work
./ignite-cli.sh
# Select option 2 for cached start

# Or via database menu
./ignite-cli.sh
# Select 7 (Database Operations)
# Select 2 (Start with Cache)
```

---
**Note:** If cached mode fails (e.g., images don't exist), the CLI will suggest using the full start option instead.
