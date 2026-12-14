import React, { useState, useEffect, useRef } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const getOperationsApiUrl = () => {
  const configured = import.meta.env.VITE_OPERATIONS_API_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `http://${hostname}:10101`;
    }
  }
  return import.meta.env.DEV ? 'http://localhost:10101' : '';
};

const OPERATIONS_API_URL = getOperationsApiUrl();

const LicenseManagement = () => {
  const [licenseKey, setLicenseKey] = useState('');
  const [hardwareId, setHardwareId] = useState('');
  const [validationResult, setValidationResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(null);
  const [currentLicense, setCurrentLicense] = useState(null);
  const copyTimeoutRef = useRef(null);

  // Fetch hardware ID on component mount
  useEffect(() => {
    fetchHardwareId();
    loadSavedLicense();
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const fetchHardwareId = async () => {
    try {
      const response = await fetch(`${OPERATIONS_API_URL}/status`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
      }
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(`Unexpected response content-type: ${contentType || 'unknown'}`);
      }
      const data = await response.json();
      // Use a combination of system info as hardware ID
      const hwId = `${data.id || 'unknown'}-${data.name || 'default'}`;
      setHardwareId(hwId);
    } catch (err) {
      console.error('Failed to fetch hardware ID:', err);
      setHardwareId('demo-hardware-id-' + Date.now());
    }
  };

  const loadSavedLicense = () => {
    const saved = localStorage.getItem('pixelstack_license');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCurrentLicense(parsed);
        setLicenseKey(parsed.license_key || '');
      } catch (err) {
        console.error('Failed to parse saved license:', err);
      }
    }
  };

  const validateLicense = async () => {
    if (!licenseKey.trim()) {
      setError('Please enter a license key');
      return;
    }

    setLoading(true);
    setError(null);
    setValidationResult(null);

    try {
      const response = await fetch(`${OPERATIONS_API_URL}/validate-license`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          license_key: licenseKey,
          hardware_id: hardwareId,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');

      if (!response.ok) {
        let errMessage = `Request failed (${response.status}${response.statusText ? ` ${response.statusText}` : ''})`;
        if (response.status === 401) {
          errMessage = 'Unauthorized (401). Please sign in again or check your credentials.';
        }
        if (isJson) {
          try {
            const errData = await response.json();
            if (errData?.message || errData?.error) {
              errMessage = errData.message || errData.error;
            }
          } catch {
            // Keep HTTP status error message when JSON error body cannot be parsed
          }
        }
        setError(errMessage);
        return;
      }

      if (!isJson) {
        setError('Unexpected non-JSON response from Operations Center.');
        return;
      }

      const data = await response.json();

      if (data.valid) {
        setValidationResult({
          valid: true,
          message: data.message,
        });
        
        // Save license info
        const licenseInfo = {
          license_key: licenseKey,
          hardware_id: hardwareId,
          validated_at: new Date().toISOString(),
          status: 'active',
        };
        
        localStorage.setItem('pixelstack_license', JSON.stringify(licenseInfo));
        setCurrentLicense(licenseInfo);
      } else {
        setValidationResult({
          valid: false,
          message: data.message || 'License validation failed',
        });
      }
    } catch (err) {
      setError('Failed to validate license. Please check your connection to Operations Center.');
      console.error('License validation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const removeLicense = () => {
    if (window.confirm('Are you sure you want to remove this license?')) {
      localStorage.removeItem('pixelstack_license');
      setCurrentLicense(null);
      setLicenseKey('');
      setValidationResult(null);
    }
  };

  const copyHardwareId = async () => {
    if (!hardwareId) return;
    if (!navigator?.clipboard?.writeText) {
      setCopied(false);
      setCopyError('Clipboard API is not available in this browser context.');
      return;
    }
    try {
      await navigator.clipboard.writeText(hardwareId);
      setCopyError(null);
      setCopied(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (err) {
      console.error('Failed to copy hardware ID:', err);
      setCopied(false);
      setCopyError('Failed to copy hardware ID to clipboard.');
    }
  };

  const checkHealth = async () => {
    try {
      const response = await fetch(`${OPERATIONS_API_URL}/health`);
      if (!response.ok) {
        const msg =
          response.status === 401
            ? 'Unauthorized (401). Please sign in again.'
            : `Operations Center returned HTTP ${response.status}`;
        alert(msg);
        return;
      }
      const text = await response.text();
      alert(`Operations Center Status: ${text}`);
    } catch (err) {
      alert('Failed to connect to Operations Center. Please check that the service is running.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-gray-200 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">License Management</h2>
        <p className="mt-1 text-sm text-gray-600">
          Manage your PixelStack Enterprise license and view activation details
        </p>
      </div>

      {/* Operations Center Status */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start">
          <Icon name="info-circle" className="w-5 h-5 text-blue-600 mt-0.5 mr-3" />
          <div className="flex-1">
            <h3 className="text-sm font-medium text-blue-900">Operations Center</h3>
            <p className="text-sm text-blue-700 mt-1">
              License validation is handled by the Operations Center API (port 10101)
            </p>
            <button
              onClick={checkHealth}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800 underline"
            >
              Check Connection Status
            </button>
          </div>
        </div>
      </div>

      {/* Current License Status */}
      {currentLicense && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <Icon name="check-circle" className="w-6 h-6 text-green-600 mr-3" />
              <div>
                <h3 className="text-lg font-semibold text-green-900">Active License</h3>
                <p className="text-sm text-green-700">Your license is currently active</p>
              </div>
            </div>
            <button
              onClick={removeLicense}
              className="text-sm text-red-600 hover:text-red-800"
            >
              Remove
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="text-xs font-medium text-green-800 uppercase tracking-wide">
                License Key
              </label>
              <p className="mt-1 text-sm text-green-900 font-mono bg-green-100 px-3 py-2 rounded">
                {currentLicense.license_key}
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-green-800 uppercase tracking-wide">
                Validated At
              </label>
              <p className="mt-1 text-sm text-green-900">
                {new Date(currentLicense.validated_at).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hardware ID Section */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-gray-900">Hardware ID</h3>
          <button
            type="button"
            onClick={copyHardwareId}
            className="text-xs text-blue-600 hover:text-blue-800 flex items-center"
          >
            <Icon name={copied ? 'check' : 'clipboard'} className="w-4 h-4 mr-1" />
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-xs text-gray-600 mb-2">
          This unique identifier is used to bind your license to this machine
        </p>
        <div className="bg-white border border-gray-300 rounded px-3 py-2 font-mono text-sm text-gray-800 break-all">
          {hardwareId || 'Loading...'}
        </div>
        {copyError && (
          <p className="mt-2 text-xs text-red-600">{copyError}</p>
        )}
      </div>

      {/* License Validation Form */}
      <div className="bg-white border border-gray-300 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {currentLicense ? 'Update License' : 'Activate License'}
        </h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              License Key
            </label>
            <input
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="Enter your license key (e.g., FULL-DEV)"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
              disabled={loading}
            />
            <p className="mt-1 text-xs text-gray-500">
              Example: FULL-DEV, ENTERPRISE-2026-XYZ, MATIN-DEV-2026
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start">
                <Icon name="exclamation-circle" className="w-5 h-5 text-red-600 mt-0.5 mr-3" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            </div>
          )}

          {validationResult && (
            <div className={`border rounded-lg p-4 ${
              validationResult.valid 
                ? 'bg-green-50 border-green-200' 
                : 'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-start">
                <Icon 
                  name={validationResult.valid ? 'check-circle' : 'x-circle'} 
                  className={`w-5 h-5 mt-0.5 mr-3 ${
                    validationResult.valid ? 'text-green-600' : 'text-red-600'
                  }`} 
                />
                <div>
                  <p className={`text-sm font-medium ${
                    validationResult.valid ? 'text-green-900' : 'text-red-900'
                  }`}>
                    {validationResult.valid ? 'License Valid' : 'Validation Failed'}
                  </p>
                  <p className={`text-sm mt-1 ${
                    validationResult.valid ? 'text-green-700' : 'text-red-700'
                  }`}>
                    {validationResult.message}
                  </p>
                </div>
              </div>
            </div>
          )}

          <Button
            onClick={validateLicense}
            disabled={loading || !licenseKey.trim()}
            className="w-full"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <Icon name="spinner" className="w-5 h-5 mr-2 animate-spin" />
                Validating...
              </span>
            ) : (
              <span className="flex items-center justify-center">
                <Icon name="shield-check" className="w-5 h-5 mr-2" />
                Validate License
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* License Information */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h3 className="text-sm font-medium text-gray-900 mb-3">How License Validation Works</h3>
        <ul className="space-y-2 text-sm text-gray-600">
          <li className="flex items-start">
            <Icon name="check" className="w-4 h-4 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
            <span>License keys are validated against the Supabase licensing server</span>
          </li>
          <li className="flex items-start">
            <Icon name="check" className="w-4 h-4 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
            <span>Each license is bound to your machine's unique hardware ID</span>
          </li>
          <li className="flex items-start">
            <Icon name="check" className="w-4 h-4 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
            <span>Validation requests are handled by the Operations Center (Rust Gateway)</span>
          </li>
          <li className="flex items-start">
            <Icon name="check" className="w-4 h-4 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
            <span>HMAC-SHA256 signatures ensure secure communication</span>
          </li>
        </ul>

        <div className="mt-4 pt-4 border-t border-gray-300">
          <p className="text-xs text-gray-500">
            <strong>Need help?</strong> Contact support if you have issues activating your license or need to transfer it to a new machine.
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
          <Icon name="document" className="w-8 h-8 text-blue-600 mb-2" />
          <h4 className="font-medium text-gray-900 mb-1">View Documentation</h4>
          <p className="text-xs text-gray-600 mb-2">
            Learn more about license management
          </p>
          <a href="#" className="text-xs text-blue-600 hover:text-blue-800">
            Read Docs →
          </a>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
          <Icon name="shopping-cart" className="w-8 h-8 text-green-600 mb-2" />
          <h4 className="font-medium text-gray-900 mb-1">Purchase License</h4>
          <p className="text-xs text-gray-600 mb-2">
            Get a new license key for your organization
          </p>
          <a href="#" className="text-xs text-green-600 hover:text-green-800">
            Buy Now →
          </a>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
          <Icon name="support" className="w-8 h-8 text-purple-600 mb-2" />
          <h4 className="font-medium text-gray-900 mb-1">Contact Support</h4>
          <p className="text-xs text-gray-600 mb-2">
            Get help with license activation issues
          </p>
          <a href="#" className="text-xs text-purple-600 hover:text-purple-800">
            Get Help →
          </a>
        </div>
      </div>
    </div>
  );
};

export default LicenseManagement;
