import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import PluginInstaller from '../index';
import artemisAPI from '../../../services/api';

// Mock the API
vi.mock('../../../services/api', () => ({
  default: {
    request: vi.fn(),
    uploadComponent: vi.fn(),
  },
}));

// Mock window.history and location
const mockBack = vi.fn();
Object.defineProperty(window, 'history', {
  value: { back: mockBack },
  writable: true,
});

Object.defineProperty(window, 'location', {
  value: { href: '' },
  writable: true,
});

const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('PluginInstaller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the installer home screen', () => {
    renderWithRouter(<PluginInstaller />);
    
    expect(screen.getByText('Plugin Installer')).toBeDefined();
    expect(screen.getByText('NPM Package')).toBeDefined();
    expect(screen.getByText('GitHub Repository')).toBeDefined();
    expect(screen.getByText('Local File')).toBeDefined();
  });

  it('shows NPM form when NPM source is selected', () => {
    renderWithRouter(<PluginInstaller />);
    
    const npmButton = screen.getByText('NPM Package');
    fireEvent.click(npmButton);
    
    expect(screen.getByText('Install from NPM')).toBeDefined();
    expect(screen.getByPlaceholderText('@acme/my-plugin')).toBeDefined();
  });

  it('shows GitHub form when GitHub source is selected', () => {
    renderWithRouter(<PluginInstaller />);
    
    const githubButton = screen.getByText('GitHub Repository');
    fireEvent.click(githubButton);
    
    expect(screen.getByText('Install from GitHub')).toBeDefined();
    expect(screen.getByPlaceholderText('username/repo')).toBeDefined();
  });

  it('shows local file form when local source is selected', () => {
    renderWithRouter(<PluginInstaller />);
    
    const localButton = screen.getByText('Local File');
    fireEvent.click(localButton);
    
    expect(screen.getByText('Upload Component')).toBeDefined();
    expect(screen.getByText('Click to select a file')).toBeDefined();
  });

  it('handles NPM installation successfully', async () => {
    const mockManifest = {
      name: 'test-plugin',
      displayName: 'Test Plugin',
      version: '1.0.0',
    };

    (artemisAPI.request as any).mockResolvedValueOnce({
      success: true,
      plugin: mockManifest,
    });

    renderWithRouter(<PluginInstaller />);
    
    // Select NPM source
    fireEvent.click(screen.getByText('NPM Package'));
    
    // Fill form
    const packageInput = screen.getByPlaceholderText('@acme/my-plugin');
    fireEvent.change(packageInput, { target: { value: '@test/plugin' } });
    
    // Submit
    const installButton = screen.getByText('Install Plugin');
    fireEvent.click(installButton);
    
    // Wait for success message
    await waitFor(() => {
      expect(screen.getByText('Plugin Installed Successfully!')).toBeDefined();
    });
    
    expect(artemisAPI.request).toHaveBeenCalledWith(
      '/api/plugins/load/npm',
      expect.objectContaining({
        method: 'POST',
      })
    );
  });

  it('handles installation errors', async () => {
    (artemisAPI.request as any).mockRejectedValueOnce(
      new Error('Network error')
    );

    renderWithRouter(<PluginInstaller />);
    
    // Select NPM source
    fireEvent.click(screen.getByText('NPM Package'));
    
    // Fill form
    const packageInput = screen.getByPlaceholderText('@acme/my-plugin');
    fireEvent.change(packageInput, { target: { value: '@test/plugin' } });
    
    // Submit
    const installButton = screen.getByText('Install Plugin');
    fireEvent.click(installButton);
    
    // Wait for error message
    await waitFor(() => {
      expect(screen.getByText('Installation Failed')).toBeDefined();
      expect(screen.getByText('Network error')).toBeDefined();
    });
  });

  it('validates required fields', async () => {
    renderWithRouter(<PluginInstaller />);
    
    // Select NPM source
    fireEvent.click(screen.getByText('NPM Package'));
    
    // Try to submit without package name
    const installButton = screen.getByText('Install Plugin');
    fireEvent.click(installButton);
    
    // Wait for validation error
    await waitFor(() => {
      expect(screen.getByText('Package name is required')).toBeDefined();
    });
  });

  it('allows navigation back to source selection', () => {
    renderWithRouter(<PluginInstaller />);
    
    // Select NPM source
    fireEvent.click(screen.getByText('NPM Package'));
    expect(screen.getByText('Install from NPM')).toBeDefined();
    
    // Click back button (ArrowLeft icon button)
    const backButtons = screen.getAllByRole('button');
    const backButton = backButtons.find(btn => 
      btn.querySelector('svg') !== null && 
      btn.textContent === ''
    );
    
    if (backButton) {
      fireEvent.click(backButton);
      expect(screen.getByText('NPM Package')).toBeDefined();
    }
  });
});
