import { useState, useEffect } from 'react';

/**
 * Custom Hook for managing API calls with loading and error handling
 * 
 * @param {Function} apiFunction - The API function to be called
 * @param {Array} dependencies - Dependencies for useEffect
 * @returns {Object} { data, loading, error, refetch }
 */
export function useAdminApi(apiFunction, dependencies = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await apiFunction();
      setData(result);
    } catch (err) {
      setError(err.message || 'Error fetching data');
      console.error('API Error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  return {
    data,
    loading,
    error,
    refetch: fetchData,
  };
}

/**
 * Custom Hook for full dashboard (all sections)
 * 
 * @param {Function} getDashboardFunction - Function to get the full dashboard
 * @returns {Object} { data, loading, error, refetch }
 */
export function useDashboard(getDashboardFunction) {
  return useAdminApi(getDashboardFunction, []);
}

/**
 * Custom Hook with auto-refresh
 * 
 * @param {Function} apiFunction - API function
 * @param {number} intervalMs - Time interval in milliseconds (default: 30 seconds)
 * @returns {Object} { data, loading, error, refetch }
 */
export function useAdminApiWithRefresh(apiFunction, intervalMs = 30000) {
  const { data, loading, error, refetch } = useAdminApi(apiFunction, []);

  useEffect(() => {
    if (intervalMs > 0) {
      const interval = setInterval(() => {
        refetch();
      }, intervalMs);

      return () => clearInterval(interval);
    }
  }, [intervalMs, refetch]);

  return { data, loading, error, refetch };
}
