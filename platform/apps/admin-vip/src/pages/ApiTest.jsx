import React, { useState } from 'react';
import { customerApi, salesApi, executiveApi, operationsApi, financialApi } from '../services/adminApi';
import Footer from '../components/ui/Footer';

const ApiTest = () => {
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState({});

  const testApi = async (name, apiFunc) => {
    setLoading(prev => ({ ...prev, [name]: true }));
    try {
      console.log(`Testing ${name}...`);
      const data = await apiFunc();
      console.log(`✅ ${name} Success:`, data);
      setResults(prev => ({ ...prev, [name]: { success: true, data } }));
    } catch (error) {
      console.error(`❌ ${name} Failed:`, error);
      setResults(prev => ({ ...prev, [name]: { success: false, error: error.message } }));
    } finally {
      setLoading(prev => ({ ...prev, [name]: false }));
    }
  };

  const tests = [
    { name: 'Customer Dashboard', func: customerApi.getDashboard },
    { name: 'Sales Dashboard', func: salesApi.getDashboard },
    { name: 'Executive Dashboard', func: executiveApi.getDashboard },
    { name: 'Operations Dashboard', func: operationsApi.getDashboard },
    { name: 'Financial Dashboard', func: financialApi.getDashboard },
  ];

  return (
    <div className="min-h-screen bg-background text-text-primary persian-font flex flex-col">
      <main className="flex-1 pt-16 pb-8">
        <div className="max-w-7xl mx-auto px-8 py-8">
          <div className="bg-surface rounded-lg border border-border p-8">
            <h1 className="text-3xl font-bold text-text-primary mb-4">🧪 API Test Page</h1>
            <p className="text-text-secondary mb-8">Test all API endpoints to verify connectivity</p>
            
            <div className="mb-8">
              <button 
                onClick={() => tests.forEach(test => testApi(test.name, test.func))}
                className="bg-primary hover:bg-primary-hover text-white px-6 py-3 rounded-lg font-medium transition-colors duration-200"
              >
                Test All APIs
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tests.map(test => (
                <div key={test.name} className="bg-background border border-border rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-text-primary mb-4">{test.name}</h3>
                  <button 
                    onClick={() => testApi(test.name, test.func)}
                    disabled={loading[test.name]}
                    className="w-full bg-success hover:bg-success-hover disabled:bg-surface disabled:text-text-muted text-white px-4 py-2 rounded-lg font-medium transition-colors duration-200 disabled:cursor-not-allowed"
                  >
                    {loading[test.name] ? 'Testing...' : 'Test'}
                  </button>
                  
                  {results[test.name] && (
                    <div className="mt-4">
                      {results[test.name].success ? (
                        <div className="text-success">
                          <div className="flex items-center space-x-2 mb-2">
                            <span>✅</span>
                            <span className="font-medium">Success</span>
                          </div>
                          <pre className="bg-background border border-border rounded p-3 text-xs overflow-auto max-h-48 text-text-secondary">
                            {JSON.stringify(results[test.name].data, null, 2)}
                          </pre>
                        </div>
                      ) : (
                        <div className="text-error">
                          <div className="flex items-center space-x-2">
                            <span>❌</span>
                            <span className="font-medium">Failed: {results[test.name].error}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ApiTest;
