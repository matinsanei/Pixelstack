import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  fetchABTests,
  createABTest,
  patchABTestStatus,
  deleteABTest,
  fetchTestStats,
  trackImpression,
  trackConversion,
  resolveVariant
} from '../../../services/abTestingApi';

export function useExperiments(currentProjectId, pluginId = 'welcome-banner') {
  const [experiments, setExperiments] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statsMap, setStatsMap] = useState({});
  const [actionLoading, setActionLoading] = useState({});

  const loadTests = useCallback(async () => {
    setInitialLoading(prev => prev ? true : false);
    if (!initialLoading) setLoading(true);
    try {
      const tests = await fetchABTests(currentProjectId, pluginId, filter === 'all' ? null : filter);
      setExperiments(tests);
      const statsResults = await Promise.all(
        tests.map(test => fetchTestStats(test.id).catch(() => null))
      );
      const newStatsMap = {};
      tests.forEach((test, idx) => {
        newStatsMap[test.id] = statsResults[idx] || {
          totalImpressions: 0,
          totalConversions: 0,
          variantStats: Object.fromEntries(
            test.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])
          )
        };
      });
      setStatsMap(newStatsMap);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load experiments.');
    } finally {
      setInitialLoading(false);
      setLoading(false);
    }
  }, [currentProjectId, filter, initialLoading]);

  useEffect(() => { loadTests(); }, [loadTests]);

  const handleCreate = async (data) => {
    await createABTest({ projectId: currentProjectId, pluginId, ...data });
    toast.success('Experiment created!');
    await loadTests();
  };

  const handleToggle = async (testId, currentStatus) => {
    const newStatus = currentStatus === 'running' ? 'paused' : 'running';
    setActionLoading(prev => ({ ...prev, [testId]: true }));
    await patchABTestStatus(testId, newStatus);
    toast.success(`Experiment ${newStatus === 'running' ? 'started' : 'paused'}.`);
    await loadTests();
    setActionLoading(prev => ({ ...prev, [testId]: false }));
  };

  const handleDelete = async (testId) => {
    setActionLoading(prev => ({ ...prev, [testId]: true }));
    await deleteABTest(testId);
    toast.success('Experiment deleted.');
    await loadTests();
    setActionLoading(prev => ({ ...prev, [testId]: false }));
  };

  const handleTrackImpression = async (testId, variantId) => {
    await trackImpression(testId, variantId);
    toast.success('Impression recorded.');
    await loadTests();
  };

  const handleTrackConversion = async (testId, variantId) => {
    await trackConversion(testId, variantId);
    toast.success('Conversion recorded.');
    await loadTests();
  };

  const handleResolve = async (testId, userId) => {
    const variant = await resolveVariant(testId, userId);
    toast.success(`User ${userId} → Variant ${variant}`, { duration: 5000 });
  };

  const filteredExperiments = useMemo(
    () => experiments.filter(exp =>
      exp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exp.description.toLowerCase().includes(searchTerm.toLowerCase())
    ),
    [experiments, searchTerm]
  );

  const totalExperiments = experiments.length;
  const runningExperiments = experiments.filter(e => e.status === 'running').length;
  const totalImpressions = Object.values(statsMap).reduce((s, v) => s + (v?.totalImpressions || 0), 0);
  const totalConversions = Object.values(statsMap).reduce((s, v) => s + (v?.totalConversions || 0), 0);
  const conversionLift = totalImpressions > 0
    ? ((totalConversions / totalImpressions) * 100).toFixed(1)
    : '0.0';

  return {
    experiments,
    filteredExperiments,
    initialLoading,
    loading,
    filter,
    setFilter,
    searchTerm,
    setSearchTerm,
    statsMap,
    actionLoading,
    totalExperiments,
    runningExperiments,
    totalImpressions,
    totalConversions,
    conversionLift,
    handleCreate,
    handleToggle,
    handleDelete,
    handleTrackImpression,
    handleTrackConversion,
    handleResolve,
    loadTests,
  };
}