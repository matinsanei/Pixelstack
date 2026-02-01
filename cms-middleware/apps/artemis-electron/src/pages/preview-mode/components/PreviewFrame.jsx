import React, { useState, useRef, useEffect } from 'react';
import Icon from '../../../components/AppIcon';


const PreviewFrame = ({
  dimensions = { width: 1920, height: 1080 },
  currentPage = 'home',
  websiteData = {},
  onElementHover,
  onElementClick,
  showInteractiveHighlights = true,
  className = ""
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [hoveredElement, setHoveredElement] = useState(null);
  const [scale, setScale] = useState(1);
  const frameRef = useRef(null);
  const containerRef = useRef(null);

  // Mock website content
  const mockWebsiteContent = {
    home: {
      title: "Welcome to My Website",
      sections: [
      {
        id: 'hero',
        type: 'hero',
        content: {
          title: "Build Amazing Websites",
          subtitle: "Create professional websites with our drag-and-drop builder",
          buttonText: "Get Started",
          backgroundImage: "https://images.unsplash.com/photo-1668979324549-b395425429f1",
          backgroundImageAlt: "Modern office workspace with computer displaying website design interface"
        }
      },
      {
        id: 'features',
        type: 'features',
        content: {
          title: "Powerful Features",
          items: [
          {
            icon: "Layout",
            title: "Drag & Drop Builder",
            description: "Intuitive visual editor for creating layouts"
          },
          {
            icon: "Zap",
            title: "Lightning Fast",
            description: "Optimized performance for quick loading"
          },
          {
            icon: "Shield",
            title: "Secure & Reliable",
            description: "Enterprise-grade security and uptime"
          }]

        }
      }]

    },
    about: {
      title: "About Us",
      sections: [
      {
        id: 'about-hero',
        type: 'text',
        content: {
          title: "Our Story",
          text: "We are passionate about making web development accessible to everyone through innovative visual tools and intuitive interfaces."
        }
      }]

    }
  };

  useEffect(() => {
    const calculateScale = () => {
      if (!containerRef?.current) return;

      const container = containerRef?.current;
      const containerWidth = container?.clientWidth - 40; // Account for padding
      const containerHeight = container?.clientHeight - 40;

      const scaleX = containerWidth / dimensions?.width;
      const scaleY = containerHeight / dimensions?.height;
      const newScale = Math.min(scaleX, scaleY, 1); // Don't scale up beyond 100%

      setScale(newScale);
    };

    calculateScale();
    window.addEventListener('resize', calculateScale);
    return () => window.removeEventListener('resize', calculateScale);
  }, [dimensions]);

  const handleElementInteraction = (elementId, type, event) => {
    if (type === 'hover') {
      setHoveredElement(elementId);
      if (onElementHover) {
        onElementHover(elementId, event);
      }
    } else if (type === 'click') {
      if (onElementClick) {
        onElementClick(elementId, event);
      }
    }
  };

  const renderSection = (section) => {
    const isHovered = hoveredElement === section?.id;
    const highlightClass = showInteractiveHighlights && isHovered ?
    'ring-2 ring-primary ring-opacity-50 bg-primary bg-opacity-5' : '';

    switch (section?.type) {
      case 'hero':
        return (
          <div
            key={section?.id}
            className={`relative h-96 flex items-center justify-center text-white ${highlightClass}`}
            style={{
              backgroundImage: `url(${section?.content?.backgroundImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
            onMouseEnter={(e) => handleElementInteraction(section?.id, 'hover', e)}
            onMouseLeave={() => setHoveredElement(null)}
            onClick={(e) => handleElementInteraction(section?.id, 'click', e)}>

            <div className="absolute inset-0 bg-black bg-opacity-50" />
            <div className="relative text-center z-10">
              <h1 className="text-5xl font-bold mb-4">{section?.content?.title}</h1>
              <p className="text-xl mb-8">{section?.content?.subtitle}</p>
              <button className="bg-primary text-white px-8 py-3 rounded-lg hover:bg-primary/90 transition-colors">
                {section?.content?.buttonText}
              </button>
            </div>
          </div>);


      case 'features':
        return (
          <div
            key={section?.id}
            className={`py-16 px-8 bg-gray-50 ${highlightClass}`}
            onMouseEnter={(e) => handleElementInteraction(section?.id, 'hover', e)}
            onMouseLeave={() => setHoveredElement(null)}
            onClick={(e) => handleElementInteraction(section?.id, 'click', e)}>

            <div className="max-w-6xl mx-auto">
              <h2 className="text-3xl font-bold text-center mb-12">{section?.content?.title}</h2>
              <div className="grid md:grid-cols-3 gap-8">
                {section?.content?.items?.map((item, index) =>
                <div key={index} className="text-center p-6 bg-white rounded-lg shadow-sm">
                    <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mx-auto mb-4">
                      <Icon name={item?.icon} size={24} color="white" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{item?.title}</h3>
                    <p className="text-gray-600">{item?.description}</p>
                  </div>
                )}
              </div>
            </div>
          </div>);


      case 'text':
        return (
          <div
            key={section?.id}
            className={`py-16 px-8 ${highlightClass}`}
            onMouseEnter={(e) => handleElementInteraction(section?.id, 'hover', e)}
            onMouseLeave={() => setHoveredElement(null)}
            onClick={(e) => handleElementInteraction(section?.id, 'click', e)}>

            <div className="max-w-4xl mx-auto">
              <h2 className="text-3xl font-bold mb-6">{section?.content?.title}</h2>
              <p className="text-lg text-gray-700 leading-relaxed">{section?.content?.text}</p>
            </div>
          </div>);


      default:
        return null;
    }
  };

  const currentPageData = mockWebsiteContent?.[currentPage] || mockWebsiteContent?.home;

  return (
    <div ref={containerRef} className={`relative flex-1 bg-gray-100 p-5 flex items-center justify-center overflow-auto ${className}`}>
      {/* Loading Overlay */}
      {isLoading &&
      <div className="absolute inset-0 bg-white bg-opacity-80 flex items-center justify-center z-50">
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-muted-foreground">Loading preview...</span>
          </div>
        </div>
      }

      {/* Preview Frame */}
      <div
        ref={frameRef}
        className="bg-white shadow-lg overflow-auto flex-shrink-0"
        style={{
          width: dimensions?.width * scale,
          height: dimensions?.height * scale,
          maxWidth: '100%',
          maxHeight: '100%'
        }}>

          {/* Website Content */}
          <div className="w-full h-full">
            {/* Navigation Bar */}
            <nav className="bg-white border-b border-gray-200 px-8 py-4 sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center">
                    <Icon name="Zap" size={20} color="white" />
                  </div>
                  <span className="text-xl font-bold">WebCraft</span>
                </div>
                <div className="hidden md:flex items-center space-x-6">
                  <a href="#" className="text-gray-700 hover:text-primary">Home</a>
                  <a href="#" className="text-gray-700 hover:text-primary">About</a>
                  <a href="#" className="text-gray-700 hover:text-primary">Services</a>
                  <a href="#" className="text-gray-700 hover:text-primary">Contact</a>
                </div>
              </div>
            </nav>

            {/* Page Content */}
            <main>
              {currentPageData?.sections?.map(renderSection)}
            </main>

            {/* Footer */}
            <footer className="bg-gray-900 text-white py-12 px-8">
              <div className="max-w-6xl mx-auto text-center">
                <div className="flex items-center justify-center space-x-2 mb-4">
                  <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center">
                    <Icon name="Zap" size={20} color="white" />
                  </div>
                  <span className="text-xl font-bold">Artemis</span>
                </div>
                <p className="text-gray-400 mb-4">Building the future of web development</p>
                <p className="text-sm text-gray-500">© {new Date()?.getFullYear()} Artemis. All rights reserved.</p>
              </div>
            </footer>
          </div>
        </div>

      {/* Scale Indicator */}
      <div className="absolute bottom-4 left-4 bg-workspace-surface border border-workspace-border rounded-md px-3 py-1 z-10">
        <span className="text-xs text-muted-foreground">
          {Math.round(scale * 100)}% scale
        </span>
      </div>

      {/* Interactive Element Tooltip */}
      {hoveredElement && showInteractiveHighlights &&
      <div className="absolute top-4 right-4 bg-popover border border-border rounded-md shadow-lg p-3 animate-fade-in z-10">
          <div className="flex items-center space-x-2 text-sm">
            <Icon name="MousePointer" size={14} className="text-primary" />
            <span className="font-medium">Interactive Element</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            ID: {hoveredElement}
          </p>
        </div>
      }
    </div>);

};

export default PreviewFrame;