import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Image from '../../../components/AppImage';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const LogoManagement = ({ onLogoUpdate, className = "" }) => {
  const [logos, setLogos] = useState([
  {
    id: 1,
    name: "Primary Logo",
    url: "https://img.rocket.new/generatedImages/rocket_gen_img_1d66ba1bb-1762519610300.png",
    alt: "Modern geometric logo with blue and gray elements on white background",
    type: "primary",
    size: "200x80",
    lastModified: "2025-11-07T10:30:00Z"
  },
  {
    id: 2,
    name: "Secondary Mark",
    url: "https://img.rocket.new/generatedImages/rocket_gen_img_1b7ec4a8b-1762519608642.png",
    alt: "Circular monogram logo with stylized letter W in dark blue on light background",
    type: "secondary",
    size: "100x100",
    lastModified: "2025-11-07T09:15:00Z"
  },
  {
    id: 3,
    name: "Favicon",
    url: "https://images.unsplash.com/photo-1605106702842-01a887a31122",
    alt: "Small square favicon with abstract geometric pattern in blue and white",
    type: "favicon",
    size: "32x32",
    lastModified: "2025-11-06T16:45:00Z"
  }]
  );

  const [uploadMode, setUploadMode] = useState(false);
  const [selectedLogo, setSelectedLogo] = useState(null);

  const handleLogoSelect = (logo) => {
    setSelectedLogo(logo);
    if (onLogoUpdate) {
      onLogoUpdate(logo);
    }
  };

  const handleUploadToggle = () => {
    setUploadMode(!uploadMode);
  };

  const handleLogoDelete = (logoId) => {
    setLogos(logos?.filter((logo) => logo?.id !== logoId));
  };

  const formatFileSize = (sizeString) => {
    const [width, height] = sizeString?.split('x');
    return `${width}×${height}px`;
  };

  const getLogoTypeIcon = (type) => {
    switch (type) {
      case 'primary':return 'Crown';
      case 'secondary':return 'Circle';
      case 'favicon':return 'Square';
      default:return 'Image';
    }
  };

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name="Crown" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Brand Assets</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleUploadToggle}
          iconName="Plus"
          iconSize={14}
          className="h-8">

          Add Logo
        </Button>
      </div>
      {/* Upload Section */}
      {uploadMode &&
      <div className="p-4 border-b border-workspace-border bg-workspace-panel">
          <div className="space-y-3">
            <Input
            label="Logo Name"
            type="text"
            placeholder="Enter logo name"
            className="text-xs" />

            <div className="flex items-center justify-center w-full h-24 border-2 border-dashed border-workspace-border rounded-md bg-workspace-surface hover:bg-workspace-hover transition-colors cursor-pointer">
              <div className="text-center">
                <Icon name="Upload" size={20} className="text-muted-foreground mx-auto mb-1" />
                <p className="text-xs text-muted-foreground">Drop logo here or click to browse</p>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="default" size="sm" className="flex-1">Upload</Button>
              <Button variant="ghost" size="sm" onClick={handleUploadToggle}>Cancel</Button>
            </div>
          </div>
        </div>
      }
      {/* Logo Grid */}
      <div className="p-4">
        <div className="grid grid-cols-1 gap-3">
          {logos?.map((logo) =>
          <div
            key={logo?.id}
            className={`
                group relative p-3 border rounded-md cursor-pointer transition-all duration-200
                ${selectedLogo?.id === logo?.id ?
            'border-primary bg-primary/5' : 'border-workspace-border bg-workspace-surface hover:border-workspace-border hover:bg-workspace-hover'}
              `
            }
            onClick={() => handleLogoSelect(logo)}>

              <div className="flex items-center space-x-3">
                {/* Logo Preview */}
                <div className="flex-shrink-0 w-12 h-12 bg-white border border-workspace-border rounded-md overflow-hidden">
                  <Image
                  src={logo?.url}
                  alt={logo?.alt}
                  className="w-full h-full object-contain" />

                </div>

                {/* Logo Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <Icon name={getLogoTypeIcon(logo?.type)} size={12} className="text-muted-foreground" />
                    <h4 className="text-sm font-medium text-foreground truncate">{logo?.name}</h4>
                  </div>
                  <div className="flex items-center space-x-3 mt-1">
                    <span className="text-xs text-muted-foreground">{formatFileSize(logo?.size)}</span>
                    <span className="text-xs text-muted-foreground capitalize">{logo?.type}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Modified {new Date(logo.lastModified)?.toLocaleDateString()}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                  variant="ghost"
                  size="sm"
                  iconName="Edit3"
                  iconSize={12}
                  className="h-6 w-6 p-0" />

                  <Button
                  variant="ghost"
                  size="sm"
                  iconName="Trash2"
                  iconSize={12}
                  className="h-6 w-6 p-0 text-error hover:text-error"
                  onClick={(e) => {
                    e?.stopPropagation();
                    handleLogoDelete(logo?.id);
                  }} />

                </div>
              </div>

              {/* Selection Indicator */}
              {selectedLogo?.id === logo?.id &&
            <div className="absolute top-2 right-2">
                  <div className="w-4 h-4 bg-primary rounded-full flex items-center justify-center">
                    <Icon name="Check" size={10} color="white" />
                  </div>
                </div>
            }
            </div>
          )}
        </div>

        {/* Usage Stats */}
        <div className="mt-4 p-3 bg-workspace-panel rounded-md">
          <h4 className="text-xs font-medium text-foreground mb-2">Usage Statistics</h4>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Pages using logo:</span>
              <span className="text-foreground">12 of 15</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Components linked:</span>
              <span className="text-foreground">8</span>
            </div>
          </div>
        </div>
      </div>
    </div>);

};

export default LogoManagement;