// ===============================================
// PM2 Ecosystem Configuration
// Advanced Process Management for Production
// ===============================================
// Features:
// - Cluster mode for multi-core CPU utilization
// - Auto-restart on crash
// - Log management
// - Memory limit enforcement
// - Zero-downtime deployment
// - Health monitoring
// ===============================================

module.exports = {
  apps: [
    {
      // ==========================================
      // Main API Application (Cluster Mode)
      // ==========================================
      name: 'ignitestack-api',
      script: './dist/index.js',
      
      // Cluster mode: spawn multiple instances
      instances: process.env.PM2_INSTANCES || 'max', // 'max' = number of CPU cores
      exec_mode: 'cluster',
      
      // Environment variables
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      
      // Auto-restart configuration
      autorestart: true,
      watch: false, // Disable in production
      max_memory_restart: '1G', // Restart if memory exceeds 1GB
      
      // Restart delay
      min_uptime: '10s', // Consider app stable after 10s
      max_restarts: 10, // Max 10 restarts within 1 minute
      restart_delay: 4000, // Wait 4s before restart
      
      // Logging
      error_file: './logs/api-error.log',
      out_file: './logs/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Advanced options
      kill_timeout: 5000, // Wait 5s for graceful shutdown
      listen_timeout: 10000, // Wait 10s for app to listen
      
      // Cron restart (optional)
      cron_restart: '0 3 * * *', // Restart daily at 3 AM
      
      // Source map support
      source_map_support: true,
      
      // Instance variables
      instance_var: 'INSTANCE_ID',
      
      // Post-deployment commands
      post_update: ['npm install', 'npm run build'],
      
      // Graceful shutdown
      shutdown_with_message: true,
      
      // Wait for ready signal
      wait_ready: true,
      
      // Health check
      health_check: {
        enable: true,
        interval: 30000, // Check every 30s
        timeout: 10000, // Timeout after 10s
        path: '/api/health',
        port: 3000,
      },
    },
    
    // ==========================================
    // Background Workers (Fork Mode)
    // ==========================================
    {
      name: 'ignitestack-worker',
      script: './dist/workers/index.js',
      instances: 2, // Run 2 worker instances
      exec_mode: 'fork', // Fork mode for workers
      
      env: {
        NODE_ENV: 'development',
        WORKER_TYPE: 'background',
      },
      env_production: {
        NODE_ENV: 'production',
        WORKER_TYPE: 'background',
      },
      
      autorestart: true,
      max_memory_restart: '512M',
      
      error_file: './logs/worker-error.log',
      out_file: './logs/worker-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      cron_restart: '0 4 * * *', // Restart at 4 AM
    },
    
    // ==========================================
    // Cache Warmer (Scheduled Task)
    // ==========================================
    {
      name: 'cache-warmer',
      script: './dist/scripts/cache-warmer.js',
      instances: 1,
      exec_mode: 'fork',
      
      cron_restart: '*/30 * * * *', // Run every 30 minutes
      autorestart: false, // Don't auto-restart (cron will handle)
      
      env: {
        NODE_ENV: 'production',
      },
      
      error_file: './logs/cache-warmer-error.log',
      out_file: './logs/cache-warmer-out.log',
    },
  ],

  // ==========================================
  // Deployment Configuration
  // ==========================================
  deploy: {
    production: {
      user: 'deploy',
      host: ['api-1.example.com', 'api-2.example.com'],
      ref: 'origin/main',
      repo: 'git@github.com:matinsanei/IgniteStack-Enterprise.git',
      path: '/var/www/ignitestack-api',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production',
      'pre-setup': 'apt-get update && apt-get install -y git nodejs npm',
      ssh_options: 'StrictHostKeyChecking=no',
    },
    
    staging: {
      user: 'deploy',
      host: 'staging.example.com',
      ref: 'origin/develop',
      repo: 'git@github.com:matinsanei/IgniteStack-Enterprise.git',
      path: '/var/www/ignitestack-api-staging',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env staging',
    },
  },
};
