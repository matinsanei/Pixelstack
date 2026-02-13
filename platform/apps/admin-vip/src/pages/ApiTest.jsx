import React, { useState } from 'react';
import { customerApi, salesApi, executiveApi, operationsApi, financialApi } from '../services/adminApi';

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
    <div style={{ padding: '20px', fontFamily: 'monospace', background: '#1a1a1a', color: '#fff', minHeight: '100vh' }}>
      <h1>🧪 API Test Page</h1>
      <p>Test all API endpoints to verify connectivity</p>
      
      <div style={{ marginTop: '20px' }}>
        <button 
          onClick={() => tests.forEach(test => testApi(test.name, test.func))}
          style={{ 
            padding: '10px 20px', 
            fontSize: '16px', 
            cursor: 'pointer',
            background: '#0066cc',
            color: '#fff',
            border: 'none',
            borderRadius: '5px'
          }}
        >
          Test All APIs
        </button>
      </div>

      <div style={{ marginTop: '30px' }}>
        {tests.map(test => (
          <div key={test.name} style={{ marginBottom: '20px', padding: '15px', border: '1px solid #333', borderRadius: '5px', background: '#2a2a2a' }}>
            <h3 style={{ margin: '0 0 10px 0' }}>{test.name}</h3>
            <button 
              onClick={() => testApi(test.name, test.func)}
              disabled={loading[test.name]}
              style={{ 
                padding: '5px 15px', 
                cursor: loading[test.name] ? 'not-allowed' : 'pointer',
                background: loading[test.name] ? '#555' : '#00aa66',
                color: '#fff',
                border: 'none',
                borderRadius: '3px'
              }}
            >
              {loading[test.name] ? 'Testing...' : 'Test'}
            </button>
            
            {results[test.name] && (
              <div style={{ marginTop: '10px' }}>
                {results[test.name].success ? (
                  <div style={{ color: '#00ff88' }}>
                    ✅ Success
                    <pre style={{ 
                      background: '#1a1a1a', 
                      padding: '10px', 
                      overflow: 'auto', 
                      borderRadius: '3px',
                      maxHeight: '300px',
                      fontSize: '12px',
                      border: '1px solid #00ff88'
                    }}>
                      {JSON.stringify(results[test.name].data, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div style={{ color: '#ff5555' }}>
                    ❌ Failed: {results[test.name].error}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ApiTest;
