## 🔍 Debugging Guide - Phase 12

### Issue: Page shows empty or 404

#### Step 1: Check Browser Console
Open Developer Tools (F12) and check Console tab for errors.

Common errors:
- `Cannot find module` → Import path issue
- `Unexpected token` → Syntax error
- Component crash → Check error stack trace

#### Step 2: Verify Server Status

Both servers must be running:
```bash
# Backend should show:
✅ Artemis API Server
Server: http://localhost:3100

# Frontend should show:
VITE v5.0.0 ready
Local: http://localhost:5173/
```

#### Step 3: Test Routes

Try accessing:
1. `http://localhost:5173/` → Should show Quick Start
2. `http://localhost:5173/visual-editor` → Should show Live Browser
3. `http://localhost:5173/main-visual-editor` → Should also show Live Browser

If you see 404, the route is not registered correctly.

#### Step 4: Check Network Tab

In DevTools Network tab:
1. Look for failed requests (red)
2. Check if `/visual-editor` loads
3. Check if JavaScript bundles load

#### Step 5: Verify File Exists

```bash
# Check if component files exist:
ls -la apps/artemis-electron/src/components/CanvasBrowser.tsx
ls -la apps/artemis-electron/src/components/DOMTreeViewer.tsx
ls -la apps/artemis-electron/src/components/ElementGizmo.tsx
ls -la apps/artemis-electron/src/pages/visual-editor-live/index.tsx
```

#### Step 6: Force Reload

1. Stop servers (Ctrl+C)
2. Clear Vite cache: `rm -rf apps/artemis-electron/node_modules/.vite`
3. Restart: `pnpm run dev:full`
4. Hard refresh browser: Ctrl+Shift+R

#### Step 7: Check Console Logs

You should see in browser console:
```
🔌 Artemis Live Editor: CONNECTED
Phase 12 Integration Active - Browser-in-Browser Ready
```

If not, component didn't mount.

---

### Quick Fix Commands

```bash
# Kill all node processes
killall node

# Clear ports
lsof -ti:3100 | xargs kill -9
lsof -ti:5173 | xargs kill -9

# Reinstall dependencies
cd apps/artemis-electron && pnpm install
cd apps/artemis-api && pnpm install

# Restart fresh
cd ../.. && pnpm run dev:full
```

---

### Expected Behavior

When you navigate to `/visual-editor`, you should see:

**Top Bar:**
- Title: "🎯 Artemis Live Browser"
- Buttons: Save, Preview, Export Code, DOM Tree

**Center:**
- URL input bar with:
  - Back/Forward buttons
  - Refresh button
  - URL text input
  - "Go" button
  - Open in new tab button

**Right Sidebar (if enabled):**
- "DOM Tree" panel
- "No page loaded" message initially

**Status Bar:**
- Element count
- "● Live" indicator

---

### If Still Not Working

Send screenshots of:
1. Browser console (F12 → Console tab)
2. Terminal output (both backend and frontend logs)
3. Network tab showing failed requests

Also check:
- Is React Router working? (try other routes like `/quick-start`)
- Is Vite building correctly? (check terminal for build errors)
- Are there TypeScript errors? Run `npx tsc --noEmit` in artemis-electron folder
