# 🎯 CLI Updated!

## ✨ Applied Changes

### Database Operations Menu Completely Rewritten

**The new menu includes:**

#### 🔥 Enterprise Database Stack (New)
1. **Start Database Infrastructure** - Launch the full infrastructure  
2. **Database Health Check** - Check the health of all services  
3. **PostgreSQL Cluster Shell** - Access Primary / Replicas / PgBouncer  
4. **Redis Cluster Shell** - Access Master / Replicas / Sentinel  
5. **ClickHouse Shell** - Access Shard 1 & 2  
6. **Create Full Backup** - Automatic backup of all databases  
7. **Show Monitoring Dashboards** - Access Grafana, Prometheus, etc.

#### 📦 Legacy Databases
8. MongoDB Shell (Legacy)  
9. PostgreSQL Shell (Saleor)  
10. View Database Logs

---

## 🚀 How to Use

```bash
# Run the CLI
cd /home/matin/PixelStack
./ignite-cli.sh

# From the menu select option 7: Database Operations
# Then try any of the new options
```

---

## 🎮 New CLI Functions

### 1️⃣ start_db_infrastructure()
- Checks whether `.env` exists  
- Runs the `start.sh` script  
- Shows a list of all access URLs  

### 2️⃣ run_db_health_check()
- Runs `health-check.sh`  
- Displays the status of all services  
- Reports the success rate  

### 3️⃣ postgresql_cluster_shell()
- Choose between Primary, Replica 1, Replica 2, PgBouncer  
- Connects directly to `psql`  

### 4️⃣ redis_cluster_shell()
- Choose between Master, Replica 1, Replica 2, Sentinel  
- Connects directly to `redis-cli`  

### 5️⃣ clickhouse_shell()
- Choose between Shard 1 & Shard 2  
- Connects to `clickhouse-client`  

### 6️⃣ create_full_backup()
- Runs `backup.sh`  
- Shows a progress bar  
- Displays the backup file path  

### 7️⃣ show_monitoring_dashboards()
- Full list of URLs  
- Username & Password  
- Automatically opens Grafana in the browser  

---

## 🎨 Visual Features

- ✅ Professional color scheme  
- ✅ Descriptive emojis  
- ✅ Progress bars  
- ✅ Clear Success/Error messages  
- ✅ Simple navigation  

---

## 📝 Usage Example

```bash
# Run the CLI
./ignite-cli.sh

# Select option 7 (Database Operations)
Choose option [0-13]: 7

# Select option 1 (Start Database Infrastructure)
Choose option [0-10]: 1

# The CLI automatically:
# ✅ Checks the .env file
# ✅ Starts the database infrastructure
# ✅ Shows all URLs
```

---

**🎉 The CLI is ready to use!**