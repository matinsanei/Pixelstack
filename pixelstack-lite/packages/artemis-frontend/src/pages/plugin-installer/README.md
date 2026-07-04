# Plugin Installer

The Plugin Installer is the final piece of the Artemis Plugin Protocol (APP) MVP. It provides a user-friendly interface for installing plugins from multiple sources.

## Features

### 1. NPM Package Installation
- Install plugins directly from the npm registry
- Specify package name and version
- Automatic manifest validation
- Real-time installation progress

### 2. GitHub Repository Installation
- Install plugins from GitHub repositories
- Support for branches, tags, and commit SHAs
- Direct integration with GitHub API
- Automatic dependency resolution

### 3. Local File Upload
- Upload React components (.tsx, .jsx, .ts, .js)
- Automatic conversion to Artemis plugin format
- Component parsing and metadata extraction
- Manifest generation

## Usage

### Installing from NPM

1. Click "NPM Package" on the installer home screen
2. Enter the package name (e.g., `@acme/hero-banner`)
3. Specify version or use "latest"
4. Click "Install Plugin"
5. View the generated manifest
6. Navigate to Plugin Dashboard to configure

### Installing from GitHub

1. Click "GitHub Repository" on the installer home screen
2. Enter repository in format `username/repo`
3. Specify branch, tag, or commit (default: main)
4. Click "Install Plugin"
5. Review installation status
6. Configure in Plugin Dashboard

### Uploading Local Component

1. Click "Local File" on the installer home screen
2. Select a React component file from your computer
3. Click "Upload & Convert"
4. The component will be automatically:
   - Parsed for props and metadata
   - Converted to plugin format
   - Registered in the plugin registry
5. View the generated manifest
6. Start using in your projects

## Technical Details

### API Endpoints Used

- `POST /api/plugins/load/npm` - Load from NPM
- `POST /api/plugins/load/github` - Load from GitHub
- `POST /api/plugins/upload` - Upload local file

### Component Structure

```
plugin-installer/
├── index.tsx          # Main installer component
└── README.md          # This file
```

### State Management

The installer uses React hooks for state management:
- `source` - Selected installation source (npm/github/local)
- `installState` - Installation progress and results
- Form states for each source type

### Error Handling

- Network errors are caught and displayed
- Invalid manifests are rejected
- File type validation for uploads
- Size limits enforced (5MB max)

## Integration

The Plugin Installer is integrated into the Artemis Panel:
- Accessible from Plugin Dashboard
- Route: `/plugin-installer`
- Linked from main navigation

## Next Steps

After installing a plugin:
1. Navigate to Plugin Dashboard
2. Configure plugin settings
3. Create plugin instances for projects
4. Use in visual editor or code generation

## Related Documentation

- [CMD_AB_README.md](../../../../../CMD_AB_README.md) - Full APP specification
- [Plugin Dashboard](../plugin-dashboard/index.jsx) - Plugin management
- [Artemis API](../../../../artemis-api/src/routes/plugin.routes.ts) - Backend routes
