/**
 * @file phase-24-complete-example.ts
 * @description Complete Phase 24 Workflow Example
 * Demonstrates: Project creation, theme management, component discovery, multi-tenant isolation
 * 
 * NOTE: This is a conceptual example showing API usage patterns.
 * To run it, install dependencies: npm install node-fetch @types/node
 */

// Example 1: Create a Multi-Tenant Project
async function createProject() {
  const response = await fetch('http://localhost:3000/api/projects', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': 'user-123',
    },
    body: JSON.stringify({
      name: 'Ghaem Plastic',
      settings: {
        domain: 'ghaem-plastic.com',
        features: {
          hotReload: true,
          collaboration: true,
        },
        limits: {
          maxPages: 100,
          maxAssets: 5000,
        },
      },
    }),
  });
  
  const { project } = await response.json();
  console.log('Created project:', project.id);
  return project;
}

// Example 2: Create a Global Design Theme
async function createTheme(projectId: string) {
  const response = await fetch('http://localhost:3000/api/themes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectId,
      name: 'Ghaem Industrial Brand',
      tokens: {
        colors: {
          primary: '#1e40af',
          secondary: '#10b981',
          accent: '#f59e0b',
        },
        radius: {
          sm: '0.125rem',
          md: '0.375rem',
          lg: '0.5rem',
        },
        typography: {
          fontFamily: {
            sans: 'Vazirmatn',
          },
        },
      },
    }),
  });
  
  const { data: theme } = await response.json();
  console.log('Created theme:', theme.id);
  return theme;
}

// Example 3: Activate Theme
async function activateTheme(themeId: string) {
  const response = await fetch(`http://localhost:3000/api/themes/${themeId}/activate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  
  const result = await response.json();
  console.log('Theme activated:', result.message);
}

// Example 4: Get CSS Variables for Theme
async function getThemeCSS(projectId: string) {
  const response = await fetch(`http://localhost:3000/api/themes/${projectId}/css`);
  const css = await response.text();
  
  console.log('Generated CSS:', css);
  return css;
}

// Example 5: Save Canvas State
async function saveCanvas(projectId: string, canvasState: any) {
  const response = await fetch(`http://localhost:3000/api/projects/${projectId}/canvas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ state: canvasState }),
  });
  
  const result = await response.json();
  console.log('Canvas saved:', result.message);
}

// Complete workflow
export async function phase24CompleteExample() {
  console.log('\n🚀 PHASE 24: Global Token System & Multi-Tenant Isolation\n');
  
  // Step 1: Create project
  const project = await createProject();
  
  // Step 2: Create theme
  const theme = await createTheme(project.id);
  
  // Step 3: Activate theme
  await activateTheme(theme.id);
  
  // Step 4: Get CSS
  await getThemeCSS(project.id);
  
  // Step 5: Save canvas
  await saveCanvas(project.id, {
    elements: [
      { type: 'Hero', id: 'hero-1' },
      { type: 'ProductGrid', id: 'grid-1' },
    ],
  });
  
  console.log('\n✅ PHASE 24 Complete!\n');
  console.log('──────────────────────────────────────────────────\n');
  console.log('Created:');
  console.log('  ✓ Multi-Tenant Project');
  console.log('  ✓ Global Design Theme');
  console.log('  ✓ Token-Aware Code Generation');
  console.log('  ✓ Real-Time Theme Switching');
  console.log('\n──────────────────────────────────────────────────\n');
}

export default phase24CompleteExample;
