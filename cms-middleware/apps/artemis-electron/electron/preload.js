const { contextBridge, ipcRenderer } = require('electron');

/**
 * Preload script for secure communication between renderer and main process
 * Exposes safe APIs to the renderer process through contextBridge
 */

// Window control API
const windowAPI = {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  getState: () => ipcRenderer.invoke('window:get-state'),
  onStateChanged: (callback) => {
    ipcRenderer.on('window-state-changed', (event, state) => callback(state));
  },
};

// App information API
const appAPI = {
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  getPath: (name) => ipcRenderer.invoke('app:get-path', name),
  platform: process.platform,
};

// File system API
const fileAPI = {
  save: (data) => ipcRenderer.invoke('file:save', data),
  open: () => ipcRenderer.invoke('file:open'),
};

// Project management API
const projectAPI = {
  create: (projectData) => ipcRenderer.invoke('project:create', projectData),
  save: (projectData) => ipcRenderer.invoke('project:save', projectData),
  load: (projectId) => ipcRenderer.invoke('project:load', projectId),
};

// Menu action listener
const menuAPI = {
  onAction: (callback) => {
    ipcRenderer.on('menu-action', (event, data) => callback(data));
  },
};

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  window: windowAPI,
  app: appAPI,
  file: fileAPI,
  project: projectAPI,
  menu: menuAPI,
});

// Environment info
contextBridge.exposeInMainWorld('electronEnv', {
  isElectron: true,
  isDev: process.env.NODE_ENV === 'development',
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
});

console.log('Preload script loaded successfully');
