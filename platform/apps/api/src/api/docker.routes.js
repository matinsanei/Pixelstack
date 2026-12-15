import express from 'express';
import { spawn } from 'child_process';

const router = express.Router();

// Mock data for when Docker is not available
const mockContainers = [
  {
    "ID": "abc123",
    "Image": "nginx:alpine",
    "Command": "nginx -g 'daemon off;'",
    "CreatedAt": "2025-10-03 13:00:00 +0000 UTC",
    "RunningFor": "13 minutes ago",
    "Ports": "0.0.0.0:80->80/tcp",
    "Status": "Up 13 minutes",
    "Size": "0B (virtual 41.3MB)",
    "Names": "pixelstack_nginx",
    "Labels": "",
    "Mounts": "",
    "Networks": "pixelstack-network"
  },
  {
    "ID": "def456", 
    "Image": "mongo:6.0",
    "Command": "docker-entrypoint.sh mongod",
    "CreatedAt": "2025-10-03 13:00:00 +0000 UTC",
    "RunningFor": "13 minutes ago",
    "Ports": "27017/tcp",
    "Status": "Up 13 minutes (healthy)",
    "Size": "0B (virtual 695MB)",
    "Names": "pixelstack_mongodb",
    "Labels": "",
    "Mounts": "",
    "Networks": "pixelstack-network"
  }
];

const mockStats = [
  {
    "Container": "pixelstack_nginx",
    "Name": "pixelstack_nginx", 
    "ID": "abc123",
    "CPUPerc": "0.25%",
    "MemUsage": "32.5MiB / 7.8GiB",
    "MemPerc": "0.41%",
    "NetIO": "1.2kB / 2.3kB",
    "BlockIO": "0B / 8.19kB",
    "PIDs": "12"
  },
  {
    "Container": "pixelstack_mongodb",
    "Name": "pixelstack_mongodb",
    "ID": "def456", 
    "CPUPerc": "1.5%",
    "MemUsage": "125MiB / 7.8GiB", 
    "MemPerc": "1.56%",
    "NetIO": "5.2kB / 3.1kB",
    "BlockIO": "12.3MB / 4.1MB",
    "PIDs": "28"
  }
];

// Check if Docker is available
let dockerAvailable = false;
const checkDocker = () => {
  try {
    const testProcess = spawn('docker', ['--version']);
    testProcess.on('close', (code) => {
      dockerAvailable = (code === 0);
    });
    testProcess.on('error', () => {
      dockerAvailable = false;
    });
  } catch (error) {
    dockerAvailable = false;
  }
};

// Check Docker availability on startup
checkDocker();

// Simple test endpoint
router.get('/test', (req, res) => {
  res.json({ message: 'Docker API is working', timestamp: new Date().toISOString() });
});

// Get all container status using docker ps
router.get('/status', async (req, res) => {
  try {
    const ps = spawn('docker', ['ps', '--format', '{{json .}}']);
    const lines = [];
    let hadError = false;
    let responded = false;
    let stderr = '';

    ps.on('error', (err) => {
      console.warn('docker ps spawn failed, falling back to mock:', err.message);
      if (responded || res.headersSent) return;
      responded = true;
      return res.json(mockContainers);
    });
    ps.stdout.on('data', (data) => {
      const chunk = data.toString();
      chunk.split('\n').forEach((line) => {
        if (line.trim()) lines.push(line.trim());
      });
    });
    ps.stderr.on('data', (data) => {
      hadError = true;
      stderr += data.toString();
    });
    ps.on('close', (code) => {
      if (responded || res.headersSent) return;
      responded = true;
      if (code !== 0 || hadError) {
        console.warn('docker ps failed, code=', code, 'stderr=', stderr, '- falling back to mock');
        return res.json(mockContainers);
      }
      try {
        const list = lines.map((l) => JSON.parse(l));
        // Normalize a minimal set of fields for frontend convenience
        const normalized = list.map((c) => ({
          ID: c.ID,
          Image: c.Image,
          Command: c.Command,
          CreatedAt: c.CreatedAt,
          RunningFor: c.RunningFor,
          Ports: c.Ports,
          Status: c.Status,
          Size: c.Size,
          Names: c.Names,
          Labels: c.Labels,
          Mounts: c.Mounts,
          Networks: c.Networks,
        }));
        console.log(`Successfully fetched ${normalized.length} real containers`);
        return res.json(normalized);
      } catch (e) {
        console.error('Failed parsing docker ps output, fallback to mock:', e);
        return res.json(mockContainers);
      }
    });
  } catch (error) {
    console.error('Error fetching container status:', error);
    // Fallback to mock data
    res.json(mockContainers);
  }
});

// Get container stats
router.get('/stats', async (req, res) => {
  try {
    const stats = spawn('docker', ['stats', '--no-stream', '--format', '{{json .}}']);
    const lines = [];
    let hadError = false;
    let responded = false;
    let stderr = '';

    stats.on('error', (err) => {
      console.warn('docker stats spawn failed, falling back to mock:', err.message);
      if (responded || res.headersSent) return;
      responded = true;
      return res.json(mockStats);
    });
    stats.stdout.on('data', (data) => {
      const chunk = data.toString();
      chunk.split('\n').forEach((line) => {
        if (line.trim()) lines.push(line.trim());
      });
    });
    stats.stderr.on('data', (data) => {
      hadError = true;
      stderr += data.toString();
    });
    stats.on('close', (code) => {
      if (responded || res.headersSent) return;
      responded = true;
      if (code !== 0 || hadError) {
        console.warn('docker stats failed or stderr present, falling back to mock. code=', code, 'stderr=', stderr);
        return res.json(mockStats);
      }
      try {
        const list = lines.map((l) => JSON.parse(l));
        return res.json(list);
      } catch (e) {
        console.error('Failed parsing docker stats output, fallback to mock:', e);
        return res.json(mockStats);
      }
    });
  } catch (error) {
    console.error('Error fetching container stats:', error);
    // Fallback to mock data
    res.json(mockStats);
  }
});

// Stream logs for a specific container
router.get('/logs/:containerName/stream', async (req, res) => {
  const { containerName } = req.params;
  
  console.log(`[LOG-STREAM] Starting stream for ${containerName}`);
  
  try {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control, Content-Type',
      'Access-Control-Allow-Methods': 'GET',
      'X-Accel-Buffering': 'no',
      'Transfer-Encoding': 'chunked'
    });

    let connectionActive = true;
    let logProcess = null;

    // Send keep-alive comments periodically
    const keepAliveInterval = setInterval(() => {
      if (connectionActive) {
        res.write(': keep-alive\n\n');
      }
    }, 15000);

    // Send initial connecting message
    const connectingLine = {
      containerName,
      timestamp: new Date().toISOString(),
      message: `🔗 Connected to ${containerName} logs`,
      type: 'info'
    };
    res.write(`data: ${JSON.stringify(connectingLine)}\n\n`);
    console.log(`[LOG-STREAM] Sent connection message for ${containerName}`);

    // Start docker logs process
    console.log(`[LOG-STREAM] Spawning: docker logs --tail 20 --timestamps ${containerName}`);
    logProcess = spawn('docker', ['logs', '--tail', '20', '--timestamps', containerName], {
      stdio: ['ignore', 'pipe', 'pipe']
    });
    console.log(`[LOG-STREAM] Started docker logs process for ${containerName}, PID: ${logProcess.pid}`);
    
    let hasLogs = false;
    let logTimer = null;

    // Timer to check if container has any logs after 5 seconds
    logTimer = setTimeout(() => {
      if (!hasLogs && connectionActive) {
        console.log(`[LOG-STREAM] No logs received for ${containerName}, sending no-logs message`);
        const noLogsLine = {
          containerName,
          timestamp: new Date().toISOString(),
          message: `ℹ️ No recent logs for ${containerName}. Container might have no output or be silent.`,
          type: 'info'
        };
        res.write(`data: ${JSON.stringify(noLogsLine)}\n\n`);
      }
    }, 5000);

    logProcess.stdout.on('data', (data) => {
      hasLogs = true;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      
      console.log(`[LOG-STREAM] Received stdout data for ${containerName}: ${data.toString().length} chars`);
      
      const lines = data.toString().split('\n').filter(line => line.trim());
      
      lines.forEach(line => {
        if (connectionActive) {
          const logLine = {
            containerName,
            timestamp: new Date().toISOString(),
            message: line,
            type: 'stdout'
          };
          
          res.write(`data: ${JSON.stringify(logLine)}\n\n`);
        }
      });
    });

    logProcess.stderr.on('data', (data) => {
      hasLogs = true;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      
      console.log(`[LOG-STREAM] Received stderr data for ${containerName}: ${data.toString().length} chars`);
      
      const lines = data.toString().split('\n').filter(line => line.trim());
      
      lines.forEach(line => {
        if (connectionActive) {
          const logLine = {
            containerName,
            timestamp: new Date().toISOString(),
            message: line,
            type: 'stderr'
          };
          
          res.write(`data: ${JSON.stringify(logLine)}\n\n`);
        }
      });
    });

    logProcess.on('error', (error) => {
      console.error(`[LOG-STREAM] Log process error for ${containerName}:`, error);
      connectionActive = false;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
      }
      
      const errorLine = {
        containerName,
        timestamp: new Date().toISOString(),
        message: `❌ Error accessing ${containerName} logs: ${error.message}`,
        type: 'error'
      };
      
      res.write(`data: ${JSON.stringify(errorLine)}\n\n`);
    });

    logProcess.on('close', (code) => {
      console.log(`[LOG-STREAM] Log process for ${containerName} closed with code ${code}`);
      connectionActive = false;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
      }
      
      if (connectionActive) {
        const closeMessage = code === 0 ? 
          `✅ Log stream for ${containerName} ended normally` :
          `⚠️ Log stream for ${containerName} ended with code ${code}`;
          
        const closeLine = {
          containerName,
          timestamp: new Date().toISOString(),
          message: closeMessage,
          type: code === 0 ? 'info' : 'warning'
        };
        
        res.write(`data: ${JSON.stringify(closeLine)}\n\n`);
      }
    });

    req.on('close', () => {
      console.log(`[LOG-STREAM] Client disconnected for ${containerName}`);
      connectionActive = false;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
      }
      if (logProcess) {
        logProcess.kill('SIGTERM');
      }
    });

    req.on('error', (error) => {
      console.error(`[LOG-STREAM] Request error for ${containerName}:`, error);
      connectionActive = false;
      if (logTimer) {
        clearTimeout(logTimer);
        logTimer = null;
      }
      if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
      }
      if (logProcess) {
        logProcess.kill('SIGTERM');
      }
    });

  } catch (error) {
    console.error(`Error streaming logs for ${containerName}:`, error);
    res.status(500).json({ error: 'Failed to stream container logs' });
  }
});

// Control container (start/stop/restart)
router.post('/container/:containerName/:action', async (req, res) => {
  const { containerName, action } = req.params;
  
  if (!['start', 'stop', 'restart'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }
  
  try {
    const child = spawn('docker', [action, containerName]);
    let responded = false;
    
    child.on('close', (code) => {
      if (responded || res.headersSent) return;
      responded = true;
      if (code === 0) {
        res.json({ success: true, message: `Container ${action}ed successfully` });
      } else {
        res.status(500).json({ error: `Failed to ${action} container` });
      }
    });
    
    child.on('error', (error) => {
      console.error(`Error ${action}ing container ${containerName}:`, error);
      if (responded || res.headersSent) return;
      responded = true;
      res.status(500).json({ error: `Failed to ${action} container` });
    });
    
  } catch (error) {
    console.error(`Error ${action}ing container ${containerName}:`, error);
    res.status(500).json({ error: `Failed to ${action} container` });
  }
});

export default router;
