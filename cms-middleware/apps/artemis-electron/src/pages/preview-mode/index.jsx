import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarToggleSystem from '../../components/ui/SidebarToggleSystem';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import PreviewControlBar from './components/PreviewControlBar';
import PreviewFrame from './components/PreviewFrame';
import FeedbackPanel from './components/FeedbackPanel';
import ShareDialog from './components/ShareDialog';
import BreadcrumbNavigation from './components/BreadcrumbNavigation';

const PreviewMode = () => {
  const navigate = useNavigate();
  
  // Preview state
  const [currentDevice, setCurrentDevice] = useState('desktop');
  const [currentPage, setCurrentPage] = useState('home');
  const [dimensions, setDimensions] = useState({ width: 1920, height: 1080 });
  const [orientation, setOrientation] = useState('landscape');
  const [isLoading, setIsLoading] = useState(false);
  
  // Panel states
  const [feedbackPanelOpen, setFeedbackPanelOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [showInteractiveHighlights, setShowInteractiveHighlights] = useState(true);
  
  // Workspace state
  const [workspaceState, setWorkspaceState] = useState({
    hasUnsavedChanges: false,
    canUndo: false,
    canRedo: false
  });

  // Mock data
  const mockPages = [
    { id: 'home', name: 'Home', path: '/' },
    { id: 'about', name: 'About Us', path: '/about' },
    { id: 'services', name: 'Services', path: '/services' },
    { id: 'contact', name: 'Contact', path: '/contact' },
    { id: 'team', name: 'Our Team', path: '/about/team' }
  ];

  const mockWebsiteData = {
    projectName: "Artemis Website",
    version: "1.0.0",
    lastModified: new Date(),
    pages: mockPages
  };

  // Handle mode switching
  const handleModeSwitch = (mode) => {
    const modeRoutes = {
      '/main-visual-editor': '/main-visual-editor',
      '/component-library-panel': '/component-library-panel',
      '/node-logic-editor': '/node-logic-editor',
      '/project-structure-panel': '/project-structure-panel',
      '/file-management-interface': '/file-management-interface'
    };

    if (modeRoutes?.[mode]) {
      navigate(modeRoutes?.[mode]);
    }
  };

  // Handle device changes
  const handleDeviceChange = (device) => {
    setCurrentDevice(device);
  };

  const handleDimensionsChange = (newDimensions) => {
    setDimensions(newDimensions);
  };

  const handleOrientationChange = (newOrientation) => {
    setOrientation(newOrientation);
  };

  // Handle page navigation
  const handlePageChange = (pageId) => {
    setIsLoading(true);
    setCurrentPage(pageId);
    
    // Simulate page load
    setTimeout(() => {
      setIsLoading(false);
    }, 500);
  };

  // Handle preview actions
  const handleRefresh = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  };

  const handleShare = () => {
    setShareDialogOpen(true);
  };

  // Handle element interactions
  const handleElementHover = (elementId, event) => {
    console.log('Element hovered:', elementId);
  };

  const handleElementClick = (elementId, event) => {
    console.log('Element clicked:', elementId);
  };

  // Handle feedback
  const handleAddFeedback = (feedback) => {
    console.log('New feedback:', feedback);
  };

  const handleDeleteFeedback = (feedbackId) => {
    console.log('Delete feedback:', feedbackId);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event?.ctrlKey || event?.metaKey) {
        switch (event?.key) {
          case '1':
            event?.preventDefault();
            navigate('/main-visual-editor');
            break;
          case '2':
            event?.preventDefault();
            navigate('/node-logic-editor');
            break;
          case 'p':
            event?.preventDefault();
            // Already in preview mode
            break;
          case 'r':
            event?.preventDefault();
            handleRefresh();
            break;
          case 's':
            event?.preventDefault();
            handleShare();
            break;
        }
      }

      if (event?.key === 'Escape') {
        if (shareDialogOpen) {
          setShareDialogOpen(false);
        } else if (feedbackPanelOpen) {
          setFeedbackPanelOpen(false);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [navigate, shareDialogOpen, feedbackPanelOpen]);

  return (
    <div className="h-screen overflow-hidden bg-background flex flex-col">
      {/* Mode Transition Controller */}
      <ModeTransitionController
        currentMode="preview"
        onModeChange={handleModeSwitch}
        workspaceState={workspaceState}
        onWorkspaceStateChange={setWorkspaceState}
      />
      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Breadcrumb Navigation */}
        <BreadcrumbNavigation
          currentPage={currentPage}
          onPageChange={handlePageChange}
        />

        {/* Preview Control Bar */}
        <PreviewControlBar
          currentDevice={currentDevice}
          onDeviceChange={handleDeviceChange}
          currentPage={currentPage}
          onPageChange={handlePageChange}
          pages={mockPages}
          isLoading={isLoading}
          onRefresh={handleRefresh}
          onShare={handleShare}
          customDimensions={dimensions}
          onDimensionsChange={handleDimensionsChange}
          orientation={orientation}
          onOrientationChange={handleOrientationChange}
        />

        {/* Preview Frame */}
        <div className="flex-1 relative">
          <PreviewFrame
            dimensions={dimensions}
            currentPage={currentPage}
            websiteData={mockWebsiteData}
            onElementHover={handleElementHover}
            onElementClick={handleElementClick}
            showInteractiveHighlights={showInteractiveHighlights}
          />

          {/* Interactive Highlights Toggle */}
          <div className="absolute top-4 left-4 z-40">
            <button
              onClick={() => setShowInteractiveHighlights(!showInteractiveHighlights)}
              className={`
                flex items-center space-x-2 px-3 py-2 rounded-md text-sm transition-colors
                ${showInteractiveHighlights
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-workspace-surface border border-workspace-border text-foreground hover:bg-workspace-hover'
                }
              `}
            >
              <div className={`w-2 h-2 rounded-full ${showInteractiveHighlights ? 'bg-white' : 'bg-primary'}`} />
              <span>Interactive Highlights</span>
            </button>
          </div>

          {/* Performance Indicator */}
          <div className="absolute top-4 right-4 z-40">
            <div className="bg-workspace-surface border border-workspace-border rounded-md px-3 py-2 text-sm">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span className="text-muted-foreground">Performance: Good</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Sidebar Toggle System */}
      <SidebarToggleSystem
        leftPanelVisible={false}
        rightPanelVisible={false}
        leftPanelContent="Component Library"
        rightPanelContent="Properties"
      />
      {/* Feedback Panel */}
      <FeedbackPanel
        isOpen={feedbackPanelOpen}
        onToggle={() => setFeedbackPanelOpen(!feedbackPanelOpen)}
        onAddFeedback={handleAddFeedback}
        onDeleteFeedback={handleDeleteFeedback}
      />
      {/* Share Dialog */}
      <ShareDialog
        isOpen={shareDialogOpen}
        onClose={() => setShareDialogOpen(false)}
        projectName={mockWebsiteData?.projectName}
      />
      {/* Keyboard Shortcuts Help */}
      <div className="fixed bottom-4 right-4 z-30 opacity-0 hover:opacity-100 transition-opacity duration-300">
        <div className="bg-popover border border-border rounded-md shadow-lg p-3 text-xs text-muted-foreground max-w-64">
          <h4 className="font-medium text-foreground mb-2">Keyboard Shortcuts</h4>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Visual Editor</span>
              <kbd className="px-1 py-0.5 bg-muted rounded">Ctrl+1</kbd>
            </div>
            <div className="flex justify-between">
              <span>Logic Editor</span>
              <kbd className="px-1 py-0.5 bg-muted rounded">Ctrl+2</kbd>
            </div>
            <div className="flex justify-between">
              <span>Refresh</span>
              <kbd className="px-1 py-0.5 bg-muted rounded">Ctrl+R</kbd>
            </div>
            <div className="flex justify-between">
              <span>Share</span>
              <kbd className="px-1 py-0.5 bg-muted rounded">Ctrl+S</kbd>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreviewMode;