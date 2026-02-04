# ✅ Phase 26 Implementation Checklist

## Installation Steps

- [ ] **1. Install Frontend Dependencies**
  ```bash
  cd cms-middleware/apps/artemis-electron
  pnpm add socket.io-client
  ```

- [ ] **2. Verify Backend Dependencies (should already exist)**
  ```bash
  cd cms-middleware/apps/artemis-api
  # Check package.json has: ts-morph, chokidar, multer
  pnpm install
  ```

- [ ] **3. Create Environment File**
  ```bash
  cd cms-middleware/apps/artemis-electron
  # Create .env with:
  # VITE_API_URL=http://localhost:3100
  # VITE_WEBSOCKET_URL=http://localhost:3100
  ```

- [ ] **4. Start Docker Services**
  ```bash
  # From project root
  docker-compose up -d
  
  # Verify services running:
  docker ps | grep artemis-api
  docker ps | grep redis
  ```

- [ ] **5. Start Frontend**
  ```bash
  cd cms-middleware/apps/artemis-electron
  pnpm dev
  # Should open http://localhost:5173
  ```

---

## Verification Steps

### Backend Verification

- [ ] **API Health Check**
  ```bash
  curl http://localhost:3100/health
  # Expected: { "status": "healthy" }
  ```

- [ ] **Plugin Registry Endpoint**
  ```bash
  curl http://localhost:3100/api/plugins/live-registry
  # Expected: { "success": true, "plugins": [...] }
  ```

- [ ] **Watcher Status**
  ```bash
  curl http://localhost:3100/api/plugins/watcher/status
  # Expected: { "watching": true, "directory": "/app/plugins" }
  ```

- [ ] **Docker Volume**
  ```bash
  docker volume ls | grep plugins-shared
  # Expected: plugins-shared volume exists
  ```

- [ ] **WebSocket Endpoint**
  ```bash
  curl http://localhost:3100/socket.io/?EIO=4&transport=polling
  # Expected: JSON response (socket.io handshake)
  ```

### Frontend Verification

- [ ] **Page Loads**
  - Open `http://localhost:5173/plugins`
  - Page renders without errors

- [ ] **WebSocket Connects**
  - Open Browser DevTools → Console
  - Look for: `✅ WebSocket connected: <socket-id>`
  - "Live" badge shows in header

- [ ] **Files Exist**
  - [ ] `src/hooks/usePluginWebSocket.js`
  - [ ] `src/components/ComponentUpload.jsx`
  - [ ] `src/pages/plugin-dashboard/index.jsx` (updated)
  - [ ] `src/services/api.js` (extended)

---

## Functional Testing

### Test 1: Component Upload

- [ ] **Create Test Component**
  ```jsx
  // TestButton.jsx
  import React from 'react';
  
  /**
   * A test button component
   * @category buttons
   */
  const TestButton = ({ label = 'Click Me', onClick }) => {
    return (
      <button onClick={onClick} className="px-4 py-2 bg-blue-500 text-white rounded">
        {label}
      </button>
    );
  };
  
  export default TestButton;
  ```

- [ ] **Upload via UI**
  - Click "Upload Component" button
  - Drag & drop TestButton.jsx
  - Wait for success message
  - Verify plugin metadata shown (props, category, version)

- [ ] **Verify Backend Storage**
  ```bash
  docker exec -it artemis-api ls /app/plugins/TestButton
  # Expected: index.jsx, manifest.json
  ```

### Test 2: Real-time Updates

- [ ] **Watch WebSocket Events**
  - Open Browser DevTools → Console
  - Upload component
  - See: `🔌 Plugin event received: { type: 'PLUGIN_ADDED', plugin: {...} }`

- [ ] **Verify Event Banner**
  - Blue banner appears: "⚡ PLUGIN_ADDED: TestButton"
  - Disappears after a few seconds

- [ ] **Plugin Card Appears**
  - New plugin card shows in grid
  - No page refresh needed
  - Plugin count incremented

### Test 3: Redis Cache

- [ ] **Check Redis**
  ```bash
  docker exec -it redis redis-cli
  > KEYS plugin:*
  > GET plugin:TestButton
  # Expected: JSON manifest
  ```

### Test 4: Hot-Watcher

- [ ] **Manual File Add**
  ```bash
  # Add a file directly to Docker volume
  docker exec -it artemis-api sh -c "echo 'test' > /app/plugins/test.txt"
  ```
  - Watch frontend for event
  - Watcher should detect file

### Test 5: Error Handling

- [ ] **Upload Invalid File**
  - Try uploading .png or .txt file
  - Error message shown: "Invalid file type"

- [ ] **Disconnect WebSocket**
  - Stop artemis-api container
  - "Live" badge changes to "Offline"
  - Error banner shown

- [ ] **Reconnect WebSocket**
  - Start artemis-api container
  - "Live" badge returns
  - No manual refresh needed

---

## UI/UX Testing

- [ ] **Search Functionality**
  - Type in search box
  - Plugins filtered in real-time

- [ ] **Status Filter**
  - Change filter dropdown
  - Plugins filtered correctly

- [ ] **Drag & Drop**
  - Drag file over upload zone
  - Border turns blue
  - Background changes

- [ ] **Modal Close**
  - Click "Cancel" → modal closes
  - Click "Done" → modal closes
  - Click X button → modal closes

- [ ] **Refresh Button**
  - Click "Refresh"
  - Plugins reload from backend

- [ ] **Responsive Design**
  - Test on desktop (1920x1080)
  - Test on tablet (768x1024)
  - Test on mobile (375x667)

---

## Performance Testing

- [ ] **Upload Speed**
  - Time from file drop to success: < 2 seconds
  - AST parsing: < 1 second

- [ ] **WebSocket Latency**
  - Time from upload to event received: < 500ms

- [ ] **Plugin Registry Load**
  - Time to load all plugins: < 1 second

- [ ] **File Watch Detection**
  - Time from file added to event: < 500ms

---

## Documentation Review

- [ ] **Read Phase 26 Docs**
  - [ ] PHASE-26-COMPLETE.md
  - [ ] PHASE-26-QUICK-START.md
  - [ ] PHASE-26-FRONTEND-COMPLETE.md
  - [ ] PHASE-26-UI-GUIDE.md
  - [ ] PHASE-26-FINAL-SUMMARY.md

- [ ] **Understand Architecture**
  - [ ] Reverse-plugin flow
  - [ ] Hot-watcher mechanism
  - [ ] WebSocket events
  - [ ] Docker volume strategy

---

## Deployment Checklist

- [ ] **Environment Variables**
  - [ ] VITE_API_URL set correctly
  - [ ] VITE_WEBSOCKET_URL set correctly

- [ ] **Docker Configuration**
  - [ ] plugins-shared volume exists
  - [ ] Correct mount paths in docker-compose.yml

- [ ] **Security**
  - [ ] File upload size limit configured (multer)
  - [ ] File type validation enabled
  - [ ] CORS configured correctly

- [ ] **Monitoring**
  - [ ] Hot-watcher logs accessible
  - [ ] Redis logs accessible
  - [ ] WebSocket connection logs

---

## Troubleshooting

### Issue: WebSocket Not Connecting

**Check:**
- [ ] Artemis API running: `docker ps | grep artemis-api`
- [ ] Port 3100 accessible: `curl http://localhost:3100/health`
- [ ] VITE_WEBSOCKET_URL correct in .env
- [ ] Browser console for errors

**Solution:**
```bash
docker-compose restart artemis-api
```

### Issue: Plugins Not Appearing

**Check:**
- [ ] Hot-watcher status: `curl http://localhost:3100/api/plugins/watcher/status`
- [ ] Redis running: `docker ps | grep redis`
- [ ] Docker volume mounted: `docker inspect artemis-api | grep plugins-shared`

**Solution:**
```bash
curl -X POST http://localhost:3100/api/plugins/refresh-registry
```

### Issue: Upload Failing

**Check:**
- [ ] File extension (.jsx, .tsx, .js, .ts)
- [ ] Backend logs: `docker logs artemis-api`
- [ ] Multer configuration in plugin.routes.ts

**Solution:**
- Verify file is valid React component
- Check backend logs for detailed error

---

## Sign-Off

**Phase 26 Implementation Complete** ✅

- [ ] All backend services implemented
- [ ] All frontend components created
- [ ] All tests passed
- [ ] Documentation complete
- [ ] Ready for production

**Signed**: _______________ **Date**: _______________

---

## Quick Commands Reference

```bash
# Start everything
docker-compose up -d && cd cms-middleware/apps/artemis-electron && pnpm dev

# Stop everything
docker-compose down && pkill -f vite

# Check logs
docker logs artemis-api
docker logs redis

# Test API
curl http://localhost:3100/health
curl http://localhost:3100/api/plugins/live-registry
curl http://localhost:3100/api/plugins/watcher/status

# Check Redis
docker exec -it redis redis-cli
> KEYS plugin:*
> GET plugin:TestButton

# Check Docker volume
docker volume inspect plugins-shared
docker exec -it artemis-api ls /app/plugins

# Run installation script
./install-phase-26-frontend.sh
```

---

**Happy Testing! 🚀**
