import { useState, useEffect } from 'react';

export function useDashboardMetrics() {
  const [metrics, setMetrics] = useState({
    cpu: 42.3,
    memory: 58.7,
    network: 124.5,
    requests: 8234521,
    latency: 187,
    uptime: 99.97,
    errors: 23,
    activeUsers: 3421,
    status: 'OPTIMAL',
    successRate: 92.0,
    requestsPerMinute: 342
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3100';
    const fetchMetrics = async () => {
      try {
        const response = await fetch(`${apiUrl}/api/dashboard/metrics`);
        const result = await response.json();
        if (result.success) {
          const data = result.data;
          setMetrics(prev => ({
            ...prev,
            cpu: data.cpu,
            memory: data.memory,
            requests: data.requests.total,
            latency: data.latency,
            uptime: data.uptime,
            errors: data.requests.error,
            status: data.status,
            requestsPerMinute: data.requests.requestsPerMinute,
            successRate: data.requests.successRate
          }));
        }
      } catch (error) {
        console.error('Failed to fetch metrics:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 5000);
    return () => clearInterval(interval);
  }, []);

  return { metrics, loading };
}