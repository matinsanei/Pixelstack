import { useState, useEffect } from 'react';

/**
 * Custom Hook برای مدیریت API calls با loading و error handling
 * 
 * @param {Function} apiFunction - تابع API که باید فراخوانی شود
 * @param {Array} dependencies - وابستگی‌ها برای useEffect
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
      setError(err.message || 'خطا در دریافت اطلاعات');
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
 * Custom Hook برای dashboard کامل (تمام sections)
 * 
 * @param {Function} getDashboardFunction - تابع دریافت کل داشبورد
 * @returns {Object} { data, loading, error, refetch }
 */
export function useDashboard(getDashboardFunction) {
  return useAdminApi(getDashboardFunction, []);
}

/**
 * Custom Hook با auto-refresh
 * 
 * @param {Function} apiFunction - تابع API
 * @param {number} intervalMs - فاصله زمانی به میلی‌ثانیه (پیش‌فرض: 30 ثانیه)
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
