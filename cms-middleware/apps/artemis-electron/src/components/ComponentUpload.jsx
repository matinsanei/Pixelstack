import React, { useState, useCallback } from 'react';
import { Upload, FileCode, CheckCircle, XCircle, AlertCircle, Loader, Wand2 } from 'lucide-react';
import artemisAPI from '../services/api';

/**
 * ComponentUpload Modal (Enhanced Phase 28)
 * 
 * Upload React components (.jsx/.tsx) and automatically convert them
 * to Artemis plugins with AST parsing and metadata extraction
 */

const ComponentUpload = ({ isOpen, onClose, onUploadSuccess }) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [error, setError] = useState(null);

  // Reset state when modal closes
  const handleClose = () => {
    setUploadResult(null);
    setError(null);
    onClose();
  };

  // Handle drag events
  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  // Handle file drop
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  }, []);

  // Handle file selection
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  // Upload file to backend
  const handleFileUpload = async (file) => {
    // Validate file type
    const validExtensions = ['.jsx', '.tsx', '.js', '.ts'];
    const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validExtensions.includes(extension)) {
      setError(`Invalid file type: ${extension}. Please upload a React component (.jsx or .tsx)`);
      return;
    }

    setUploading(true);
    setError(null);
    setUploadResult(null);

    try {
      console.log('📤 Uploading component:', file.name);
      const result = await artemisAPI.uploadComponent(file);
      
      console.log('✅ Upload successful:', result);
      setUploadResult(result);
      
      // Notify parent component
      if (onUploadSuccess) {
        onUploadSuccess(result);
      }
    } catch (err) {
      console.error('❌ Upload failed:', err);
      // More detailed error message
      const msg = err.response?.data?.error || err.message || 'Failed to upload component';
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-card rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="border-b border-border p-6 bg-muted/20">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                <Upload size={24} className="text-primary" />
                Upload React Component
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Convert any React component into an Artemis plugin automatically
              </p>
            </div>
            <button
              onClick={handleClose}
              className="text-muted-foreground hover:text-foreground transition-colors text-xl p-2 hover:bg-muted rounded-full"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-8 overflow-auto flex-1 flex flex-col items-center justify-center">
          
          {/* Loading State */}
          {uploading && (
             <div className="text-center py-12">
               <div className="relative inline-block mb-6">
                 <Loader className="animate-spin text-primary" size={64} />
                 <Wand2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary/50" size={24} />
               </div>
               <h3 className="text-xl font-semibold text-foreground mb-2">Analyzing Component...</h3>
               <p className="text-muted-foreground max-w-md mx-auto">
                 We are parsing your code, extracting props, and generating a plugin implementation.
               </p>
             </div>
          )}

          {/* Success State */}
          {uploadResult && !uploading && (
             <div className="text-center w-full max-w-lg">
                <div className="mx-auto mb-6 p-4 rounded-full bg-success/10 w-fit">
                    <CheckCircle className="text-success h-16 w-16" />
                </div>
                <h3 className="text-2xl font-bold text-success mb-2">Plugin Created Successfully!</h3>
                <p className="text-muted-foreground mb-6">
                  <strong>{uploadResult.pluginName}</strong> has been added to your local registry.
                </p>
                
                <div className="bg-muted p-4 rounded-lg text-left mb-6 font-mono text-sm overflow-x-auto border border-border">
                  <pre>{JSON.stringify(uploadResult, null, 2)}</pre>
                </div>
                
                <div className="flex gap-3 justify-center">
                   <button 
                     onClick={handleClose}
                     className="px-6 py-2.5 rounded-lg border border-border font-medium hover:bg-muted transition-colors"
                   >
                     Close
                   </button>
                   <button 
                     onClick={() => setUploadResult(null)} // Reset form for another upload
                     className="px-6 py-2.5 rounded-lg bg-primary text-white font-medium hover:bg-primary/90 transition-colors"
                   >
                     Upload Another
                   </button>
                </div>
             </div>
          )}

          {/* Error State */}
          {error && !uploading && (
             <div className="text-center w-full max-w-lg">
                <div className="mx-auto mb-6 p-4 rounded-full bg-destructive/10 w-fit">
                    <XCircle className="text-destructive h-16 w-16" />
                </div>
                <h3 className="text-xl font-bold text-destructive mb-2">Upload Failed</h3>
                <p className="text-foreground mb-6">{error}</p>
                <div className="flex gap-3 justify-center">
                    <button 
                         onClick={handleClose}
                         className="px-6 py-2 rounded-lg border border-border hover:bg-muted"
                    >
                        Cancel
                    </button>
                    <button 
                         onClick={() => setError(null)}
                         className="px-6 py-2 rounded-lg bg-primary text-white hover:bg-primary/90"
                    >
                        Try Again
                    </button>
                </div>
             </div>
          )}

          {/* Default Upload State */}
          {!uploadResult && !uploading && !error && (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`w-full max-w-2xl border-2 border-dashed rounded-xl p-16 text-center transition-all duration-200 cursor-pointer group ${
                dragActive
                  ? 'border-primary bg-primary/5 scale-[1.02]'
                  : 'border-border/50 bg-card hover:border-primary/50 hover:bg-muted/30'
              }`}
            >
              <div className="relative w-20 h-20 mx-auto mb-6">
                 <div className="absolute inset-0 bg-primary/20 rounded-full animate-pulse group-hover:bg-primary/30" />
                 <FileCode size={40} className="absolute inset-0 m-auto text-primary" />
              </div>

              <h3 className="text-2xl font-bold text-foreground mb-3">
                Drag & Drop React Component
              </h3>
              <p className="text-muted-foreground mb-8 text-lg">
                Upload <code>.jsx</code> or <code>.tsx</code> file to auto-generate a plugin
              </p>
              
              <label className="cursor-pointer inline-block">
                <input
                  type="file"
                  accept=".jsx,.tsx,.js,.ts"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:bg-primary/90 text-white transition-all text-lg font-semibold hover:-translate-y-1">
                  <Upload size={20} />
                  Choose File
                </span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


export default ComponentUpload;
