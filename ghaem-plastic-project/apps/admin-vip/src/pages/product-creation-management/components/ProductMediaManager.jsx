import React, { useState, useCallback } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';


import { useMutation, gql } from '@apollo/client';

const PRODUCT_MEDIA_CREATE = gql`
  mutation ProductMediaCreate($product: ID!, $image: Upload!, $alt: String) {
    productMediaCreate(input: { product: $product, image: $image, alt: $alt }) {
      product {
        id
        media {
          id
          url
          alt
        }
      }
      errors {
        field
        message
      }
    }
  }
`;

const ProductMediaManager = ({ 
  images, 
  onImagesChange, 
  primaryImageIndex, 
  onPrimaryImageChange,
  productId // <-- pass productId from parent (after product created)
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [productMediaCreate] = useMutation(PRODUCT_MEDIA_CREATE);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    if (imageFiles.length > 0) {
      handleFiles(imageFiles);
    }
  }, [productId, images]);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleFiles = async (files) => {
    if (!productId) {
      setUploadError('ابتدا محصول را ذخیره کنید تا بتوانید تصویر آپلود کنید.');
      return;
    }
    setUploading(true);
    setUploadError('');
    try {
      const uploadedImages = [];
      for (const file of files) {
        const result = await productMediaCreate({
          variables: {
            product: productId,
            image: file,
            alt: ''
          }
        });
        const media = result.data?.productMediaCreate?.product?.media;
        if (media) {
          uploadedImages.push(...media.map(m => ({
            id: m.id,
            url: m.url,
            altText: m.alt || '',
            isPrimary: false
          })));
        }
      }
      onImagesChange([...images, ...uploadedImages]);
    } catch (err) {
      setUploadError('خطا در آپلود تصویر: ' + (err.message || ''));
    } finally {
      setUploading(false);
    }
  };

  const handleFileInput = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  const removeImage = (imageId) => {
    const updatedImages = images.filter(img => img.id !== imageId);
    onImagesChange(updatedImages);
    if (images[primaryImageIndex]?.id === imageId && updatedImages.length > 0) {
      onPrimaryImageChange(0);
    }
  };

  const updateAltText = (imageId, altText) => {
    const updatedImages = images.map(img =>
      img.id === imageId ? { ...img, altText } : img
    );
    onImagesChange(updatedImages);
    // Optionally: update alt text in Saleor via mutation
  };

  const setPrimaryImage = (index) => {
    onPrimaryImageChange(index);
  };

  const moveImage = (fromIndex, toIndex) => {
    const updatedImages = [...images];
    const [movedImage] = updatedImages.splice(fromIndex, 1);
    updatedImages.splice(toIndex, 0, movedImage);
    onImagesChange(updatedImages);
    
    // Update primary image index
    if (primaryImageIndex === fromIndex) {
      onPrimaryImageChange(toIndex);
    } else if (fromIndex < primaryImageIndex && toIndex >= primaryImageIndex) {
      onPrimaryImageChange(primaryImageIndex - 1);
    } else if (fromIndex > primaryImageIndex && toIndex <= primaryImageIndex) {
      onPrimaryImageChange(primaryImageIndex + 1);
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-accent bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-accent">2</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Media Management</h3>
          <p className="text-sm text-text-secondary">Upload and organize product images and videos</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Upload Area */}
        <div
          className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors duration-200 ${
            dragActive 
              ? 'border-primary bg-primary bg-opacity-5' :'border-border hover:border-border-medium'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={uploading}
          />
          <div className="space-y-4">
            <div className="w-16 h-16 bg-surface-700 rounded-lg flex items-center justify-center mx-auto">
              <Icon name="Upload" size={24} color="#A0AEC0" />
            </div>
            <div>
              <h4 className="text-text-primary font-medium mb-2">
                Drop images here or click to upload
              </h4>
              <p className="text-sm text-text-muted">
                Supports: JPG, PNG, GIF, WebP. Max file size: 5MB per image
              </p>
            </div>
            {uploadError && <div className="text-danger text-xs">{uploadError}</div>}
            {uploading && <div className="text-xs text-primary">در حال آپلود...</div>}
            <Button variant="secondary" className="mx-auto" disabled={uploading}>
              Choose Files
            </Button>
          </div>
        </div>

        {/* Image Grid */}
        {images.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-text-secondary mb-4">
              Uploaded Images ({images.length})
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className={`relative bg-surface-700 rounded-lg border-2 transition-colors duration-200 ${
                    primaryImageIndex === index 
                      ? 'border-primary' :'border-border hover:border-border-medium'
                  }`}
                >
                  {/* Primary Badge */}
                  {primaryImageIndex === index && (
                    <div className="absolute top-2 left-2 z-10 px-2 py-1 bg-primary text-primary-foreground text-xs font-medium rounded">
                      Primary
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="absolute top-2 right-2 z-10 flex space-x-1 rtl:space-x-reverse">
                    {primaryImageIndex !== index && (
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setPrimaryImage(index)}
                        title="Set as primary image"
                      >
                        <Icon name="Star" size={12} />
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => removeImage(image.id)}
                      title="Remove image"
                    >
                      <Icon name="Trash2" size={12} />
                    </Button>
                  </div>

                  {/* Image */}
                  <div className="aspect-square rounded-t-lg overflow-hidden">
                    <img
                      src={image.url}
                      alt={image.altText || 'Product image'}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Alt Text Input */}
                  <div className="p-3">
                    <Input
                      type="text"
                      placeholder="Alt text for SEO..."
                      value={image.altText}
                      onChange={(e) => updateAltText(image.id, e.target.value)}
                      className="text-xs"
                    />
                  </div>

                  {/* Move Buttons */}
                  <div className="absolute bottom-3 right-3 flex space-x-1 rtl:space-x-reverse">
                    {index > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => moveImage(index, index - 1)}
                        title="Move left"
                      >
                        <Icon name="ChevronLeft" size={12} />
                      </Button>
                    )}
                    {index < images.length - 1 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => moveImage(index, index + 1)}
                        title="Move right"
                      >
                        <Icon name="ChevronRight" size={12} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductMediaManager;