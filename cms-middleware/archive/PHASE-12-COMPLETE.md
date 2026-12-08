# Phase 12: Universal Canvas & DOM Interceptor 🎯

## ✅ Complete Implementation

A fully functional **Browser-in-Browser** system that can load any external website (even protected ones like Google) and enable real-time DOM manipulation.

---

## 🚀 How to Run

### 1. Install Dependencies
```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/cms-middleware
pnpm install
```

### 2. Start Backend + Frontend
```bash
pnpm run dev:full
```

This will start:
- **Backend API** on `http://localhost:3100`
- **Frontend** on `http://localhost:5173`

### 3. Navigate to Visual Editor
Open your browser and go to:
- `http://localhost:5173/visual-editor` ✅ (Live Version - Phase 12)
- `http://localhost:5173/main-visual-editor` ✅ (Also points to Live Version now)

---

## 🎮 How to Use

### Step 1: Enter a URL
- Type any website URL in the address bar (e.g., `google.com`, `github.com`)
- Click **Go** or press Enter

### Step 2: Browse & Interact
- The website will load inside the iframe via our proxy
- **Hover** over any element → See green highlight
- **Click** any element → See blue selection box with resize handles

### Step 3: View DOM Tree
- Right sidebar shows the **live DOM structure**
- Click any node in the tree → Element highlights on page
- Hover over tree nodes → Elements preview highlight

### Step 4: Resize Elements
- Click on an element to select it
- Drag the **resize handles** (corners and edges)
- Element size updates in **real-time** inside the iframe

### Step 5: Inspect Properties
- Selected element info appears in the **status bar**
- Tag name, classes, and dimensions displayed

---

## 🏗️ Architecture

### Backend Components

#### 1. Proxy Controller (`apps/artemis-api/src/controllers/proxy.controller.ts`)
- Fetches external URLs
- Strips security headers (`X-Frame-Options`, `CSP`)
- Injects interceptor script

#### 2. Proxy Routes (`apps/artemis-api/src/routes/proxy.routes.ts`)
- `GET /api/proxy?url=TARGET_URL` - Proxies target website
- `GET /api/proxy/interceptor.js` - Serves interceptor script

#### 3. Interceptor Script (`apps/artemis-api/src/public/artemis-interceptor.js`)
- Injected into proxied pages
- Builds DOM tree structure
- Handles click hijacking
- Sends element coordinates via `postMessage`
- Receives style update commands

### Frontend Components

#### 1. CanvasBrowser (`apps/artemis-electron/src/components/CanvasBrowser.tsx`)
- URL input bar
- Iframe that loads via proxy
- `postMessage` communication with iframe
- Exposes methods: `selectElement()`, `updateElementStyle()`, `requestDOMTree()`

#### 2. DOMTreeViewer (`apps/artemis-electron/src/components/DOMTreeViewer.tsx`)
- Displays live DOM structure
- Collapsible tree view
- Shows tags, classes, IDs, visibility
- Click to select, hover to preview

#### 3. ElementGizmo (`apps/artemis-electron/src/components/ElementGizmo.tsx`)
- High-z-index overlay (above iframe)
- Blue selection box for selected element
- Green highlight for hovered element
- 8 resize handles (corners + edges)
- Size display label

#### 4. VisualEditorLive (`apps/artemis-electron/src/pages/visual-editor-live/index.tsx`)
- Main integration page
- Wires all components together
- Manages state: `domTree`, `selectedElement`, `hoveredElement`
- Handles resize logic

---

## 🔄 Data Flow

```
User enters URL → CanvasBrowser
                      ↓
           Backend Proxy (/api/proxy)
                      ↓
           Fetch HTML + Inject Script
                      ↓
           Iframe loads proxied page
                      ↓
           artemis-interceptor.js runs
                      ↓
           Builds DOM tree + Sends via postMessage
                      ↓
           Parent receives → Updates domTree state
                      ↓
           DOMTreeViewer renders tree
                      
---

User hovers element in iframe
                      ↓
           interceptor sends coordinates
                      ↓
           Parent updates hoveredElement state
                      ↓
           ElementGizmo renders green highlight

---

User clicks element in iframe
                      ↓
           interceptor sends element data
                      ↓
           Parent updates selectedElement state
                      ↓
           ElementGizmo renders blue box + handles

---

User drags resize handle
                      ↓
           ElementGizmo calculates new size
                      ↓
           Sends updateElementStyle command
                      ↓
           interceptor applies style.width/height
                      ↓
           Element resizes in real-time!
```

---

## 🔐 Security Features

### CORS & iframe Bypass
- Backend proxy strips `X-Frame-Options` header
- Strips `Content-Security-Policy` header
- Adds permissive CORS headers
- Allows any website to load in iframe

### Click Hijacking
- All clicks intercepted by `artemis-interceptor.js`
- `event.preventDefault()` prevents navigation
- Clicks select elements instead of following links

### postMessage Security
- Messages validated by origin
- Messages tagged with `source: 'artemis-interceptor'`
- Parent validates sender is iframe

---

## 🧪 Test Cases

### Test 1: Load Google
```
URL: google.com
Expected: Google homepage appears
Action: Hover over search button
Result: Green highlight follows mouse
```

### Test 2: Click Selection
```
URL: github.com
Action: Click GitHub logo
Result: Blue selection box with resize handles
Status Bar: Shows <a> tag, classes, size
```

### Test 3: DOM Tree
```
URL: any website
Result: Right sidebar shows full DOM structure
Action: Click <header> in tree
Result: Header highlights on page
```

### Test 4: Resize Element
```
URL: google.com
Action: Select search button, drag SE handle
Result: Button width/height changes live
Verification: Element actually grows on page
```

### Test 5: Complex Pages
```
URL: reddit.com, twitter.com, youtube.com
Expected: All pages load and work
Hover/Click: All elements selectable
Tree: Shows correct structure
```

---

## 🐛 Known Limitations

1. **Some sites block proxies**: Sites with advanced bot detection may not load
2. **Dynamic content**: SPA navigation inside iframe may break tree sync
3. **iframes inside iframes**: Nested iframes not intercepted
4. **Large DOMs**: Very complex pages (10k+ elements) may be slow
5. **Video/Canvas**: `<video>` and `<canvas>` elements not editable

---

## 🔮 Future Enhancements (Phase 13+)

- [ ] Style inspector panel (computed styles)
- [ ] Drag to reposition elements
- [ ] Delete elements from DOM
- [ ] Add new elements via drag-drop
- [ ] Export modified HTML
- [ ] Save sessions/bookmarks
- [ ] Multiple iframe tabs
- [ ] Responsive preview (mobile/tablet/desktop)
- [ ] Screenshot/recording functionality
- [ ] Undo/Redo for DOM changes

---

## 📝 Code Examples

### Selecting Element Programmatically
```typescript
const canvasBrowser = canvasBrowserRef.current as any;
canvasBrowser.selectElement('artemis-div[0]_button[2]');
```

### Updating Element Style
```typescript
canvasBrowser.updateElementStyle('element-id', {
  width: '300px',
  height: '100px',
  backgroundColor: '#ff0000'
});
```

### Requesting Fresh DOM Tree
```typescript
canvasBrowser.requestDOMTree();
```

---

## 🎉 Success Criteria

✅ User can type `google.com` and see Google  
✅ User can hover over search button → green highlight  
✅ User can click search button → blue selection  
✅ User can drag resize handle → button grows  
✅ User can see `<button>` tag in right sidebar tree  
✅ User can click tree node → element highlights  
✅ No navigation happens when clicking links  
✅ Real-time updates without page refresh  

---

## 📚 Related Files

**Backend:**
- `apps/artemis-api/src/controllers/proxy.controller.ts`
- `apps/artemis-api/src/routes/proxy.routes.ts`
- `apps/artemis-api/src/public/artemis-interceptor.js`
- `apps/artemis-api/src/app.ts` (route registration)

**Frontend:**
- `apps/artemis-electron/src/components/CanvasBrowser.tsx`
- `apps/artemis-electron/src/components/DOMTreeViewer.tsx`
- `apps/artemis-electron/src/components/ElementGizmo.tsx`
- `apps/artemis-electron/src/pages/visual-editor-live/index.tsx`
- `apps/artemis-electron/src/Routes.jsx`

---

## 💡 Tips & Tricks

1. **Open DevTools Console** to see interceptor logs (`🎯 Artemis Interceptor loaded`)
2. **Use simple sites first** (example.com, wikipedia.org) for testing
3. **Toggle DOM Tree panel** with the "DOM Tree" button in toolbar
4. **Check Network tab** to verify proxy requests
5. **If site doesn't load**: Check backend logs for fetch errors

---

**Built with ❤️ as part of Artemis Visual Development Platform**
