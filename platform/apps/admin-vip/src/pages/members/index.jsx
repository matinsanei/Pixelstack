import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from 'services/authStore';
import {
  Search, Users, Shield, UserCheck, UserX, Mail, Phone,
  Calendar, Clock, ChevronLeft, ChevronRight, Eye, X, Trash2, BadgeCheck, BadgeMinus,
  Store, CheckCircle2, XCircle, Settings2,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const ROLE_COLORS = {
  admin: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
  customer: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
};

const roleLabel = (t, role) => role === 'admin' ? t('members:roleAdmin') : t('members:roleCustomer');

const Members = () => {
  const { t, i18n } = useTranslation();
  const [members, setMembers] = useState([]);
  const [stats, setStats] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedMember, setSelectedMember] = useState(null);
  const [hubBusy, setHubBusy] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shopModalMember, setShopModalMember] = useState(null);
  const [shopModalData, setShopModalData] = useState(null);
  const [shopLoading, setShopLoading] = useState(false);
  const [shopBusy, setShopBusy] = useState(false);
  const LIMIT = 20;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openShopManagement = async (member) => {
    setShopModalMember(member);
    setShopLoading(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${member.id}/shop`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success && data.data) {
        setShopModalData(data.data);
      } else {
        setShopModalData({
          userId: member.id,
          shopName: `${member.firstName || member.hubUsername || 'User'}'s Shop`,
          slug: (member.hubUsername || member.email?.split('@')[0] || `shop-${member.id.slice(0, 8)}`).toLowerCase(),
          category: 'general',
          description: '',
          isShopEnabled: true,
          isCmsEnabled: true,
          status: 'approved',
        });
      }
    } catch (err) {
      console.error('Failed to load shop details:', err);
    } finally {
      setShopLoading(false);
    }
  };

  const handleToggleShopActive = async (memberId) => {
    setShopBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${memberId}/shop/toggle-shop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setShopModalData(data.data);
        if (selectedMember && selectedMember.id === memberId) {
          setSelectedMember(s => ({ ...s, shop: data.data }));
        }
        await fetchMembers();
        showToast(data.data.isShopEnabled ? 'Shop activated successfully' : 'Shop deactivated');
      }
    } catch {
      showToast('Failed to toggle shop status');
    } finally {
      setShopBusy(false);
    }
  };

  const handleToggleCmsActive = async (memberId) => {
    setShopBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${memberId}/shop/toggle-cms`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setShopModalData(data.data);
        if (selectedMember && selectedMember.id === memberId) {
          setSelectedMember(s => ({ ...s, shop: data.data }));
        }
        await fetchMembers();
        showToast(data.data.isCmsEnabled ? 'CMS activated successfully' : 'CMS deactivated');
      }
    } catch {
      showToast('Failed to toggle CMS status');
    } finally {
      setShopBusy(false);
    }
  };

  const handleSaveShopDetails = async (e) => {
    e?.preventDefault();
    if (!shopModalMember || !shopModalData) return;
    setShopBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${shopModalMember.id}/shop`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify(shopModalData),
      });
      const data = await res.json();
      if (data.success) {
        setShopModalData(data.data);
        if (selectedMember && selectedMember.id === shopModalMember.id) {
          setSelectedMember(s => ({ ...s, shop: data.data }));
        }
        await fetchMembers();
        showToast('Shop details saved successfully');
      } else {
        showToast(data.error || 'Failed to save shop details');
      }
    } catch {
      showToast('Failed to save shop details');
    } finally {
      setShopBusy(false);
    }
  };

  const handleDeleteMember = async (member) => {
    const who = member.email || member.phone || member.id;
    if (!window.confirm(t('members:confirmDelete', { who }))) return;
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${member.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || data.message || t('members:errorDelete'));
      }
      showToast(t('members:deletedToast', { who }));
      setSelectedMember(null);
      await fetchMembers();
      await fetchStats();
    } catch (error) {
      console.error('Failed to delete member:', error);
      showToast(error.message || t('members:errorDelete'));
    } finally {
      setBusy(false);
    }
  };

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams({ limit: LIMIT, offset: (page - 1) * LIMIT });
      if (search) params.set('search', search);
      if (roleFilter) params.set('role', roleFilter);

      const res = await fetch(`${API_URL}/api/admin/members?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setMembers(data.data);
        setTotal(data.total);
      }
    } catch {
      setError(t('members:errorLoad'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter]);

  const fetchStats = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/stats/overview`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch { /* ignore */ }
  }, []);

  const fetchMemberDetail = async (id) => {
    setDetailLoading(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/members/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setSelectedMember(data.data);
    } catch { /* ignore */ }
    finally { setDetailLoading(false); }
  };

  const handleToggleHubVerified = async () => {
    const m = selectedMember;
    if (!m?.hubUsername) return;
    setHubBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/social/profiles/${m.hubUsername}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        credentials: 'include',
        body: JSON.stringify({ isVerified: !m.hubVerified }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || data.message || 'Verification update failed.');
      }
      const verified = data.profile?.isVerified;
      setSelectedMember(s => ({ ...s, hubVerified: verified }));
      showToast(verified
        ? `Verification granted: @${data.profile.username}`
        : `Verification revoked: @${data.profile.username}`);
    } catch (error) {
      console.error('Failed to toggle hub verification:', error);
      showToast(error.message || 'Verification update failed.');
    } finally {
      setHubBusy(false);
    }
  };

  useEffect(() => { fetchMembers(); }, [fetchMembers]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="p-6 max-w-7xl mx-auto pt-24">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-white tracking-tight">{t('members:title')}</h1>
          <p className="text-neutral-500 mt-1 text-sm">{t('members:subtitle')}</p>
        </div>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: t('members:statTotal'), value: stats.total, icon: Users, color: 'text-white' },
              { label: t('members:statAdmins'), value: stats.admins, icon: Shield, color: 'text-amber-400' },
              { label: t('members:statCustomers'), value: stats.customers, icon: UserCheck, color: 'text-blue-400' },
              { label: t('members:statActive'), value: stats.active, icon: UserCheck, color: 'text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <s.icon className={`w-4 h-4 ${s.color}`} />
                  <span className="text-xs text-neutral-500 uppercase tracking-wider">{s.label}</span>
                </div>
                <p className={`text-2xl font-semibold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder={t('members:searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
          </div>
          <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
            className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none sm:w-auto">
            <option value="">{t('members:allRoles')}</option>
            <option value="admin">{t('members:roleAdmin')}</option>
            <option value="customer">{t('members:roleCustomer')}</option>
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400">{error}</p>
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-20">
            <Users className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500">{t('members:empty')}</p>
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('members:colMember')}</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('members:colRole')}</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('members:colStatus')}</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Shop & CMS</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('members:colJoined')}</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('members:colLastLogin')}</th>
                    <th className="text-right px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody>
                  {members.map(m => (
                    <tr key={m.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-white font-medium">{m.firstName} {m.lastName}</p>
                          <p className="text-xs text-neutral-500">{m.email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ROLE_COLORS[m.role] || 'text-neutral-400 bg-neutral-500/10'}`}>
                          {roleLabel(t, m.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {m.isActive ? (
                          <span className="text-emerald-400 text-xs">{t('members:statusActive')}</span>
                        ) : (
                          <span className="text-red-400 text-xs">{t('members:statusInactive')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {m.isShopEnabled ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <Store className="w-3 h-3" /> Shop On
                            </span>
                          ) : m.shopName ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral-500/10 text-neutral-400 border border-neutral-500/20">
                              <Store className="w-3 h-3" /> Shop Off
                            </span>
                          ) : null}
                          {m.isCmsEnabled ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                              CMS On
                            </span>
                          ) : null}
                          {!m.shopName && !m.isShopEnabled && !m.isCmsEnabled && (
                            <span className="text-neutral-600 text-xs">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-400 text-xs">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—'}
                      </td>
                      <td className="px-4 py-3 text-neutral-400 text-xs">
                        {m.lastLogin ? new Date(m.lastLogin).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : t('members:never')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => openShopManagement(m)}
                            title="Manage Shop & CMS"
                            className="p-1.5 text-neutral-500 hover:text-emerald-400 transition-colors rounded-lg hover:bg-emerald-500/10">
                            <Store className="w-4 h-4" />
                          </button>
                          <button onClick={() => fetchMemberDetail(m.id)}
                            className="p-1.5 text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-white/5">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeleteMember(m)} disabled={busy}
                            className="p-1.5 text-neutral-500 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10 disabled:opacity-30">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile: member cards */}
            <div className="md:hidden space-y-3">
              {members.map(m => (
                <button key={m.id} onClick={() => fetchMemberDetail(m.id)}
                  className="w-full text-left bg-white/[0.03] border border-white/10 rounded-xl p-4 hover:bg-white/[0.05] transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-semibold text-white flex-shrink-0">
                        {m.firstName?.[0]}{m.lastName?.[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="text-white font-medium truncate">{m.firstName} {m.lastName}</p>
                        <p className="text-xs text-neutral-500 truncate">{m.email}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-600 flex-shrink-0 mt-2" />
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ROLE_COLORS[m.role] || 'text-neutral-400 bg-neutral-500/10'}`}>
                      {roleLabel(t, m.role)}
                    </span>
                    {m.isActive ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />{t('members:statusActive')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-red-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />{t('members:statusInactive')}
                      </span>
                    )}
                    <span className="ml-auto text-xs text-neutral-500">{t('members:joinedLabel', { date: m.createdAt ? new Date(m.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—' })}</span>
                  </div>
                </button>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-3 mt-4">
                <p className="text-xs text-neutral-500">{t('members:showingRange', { start: (page - 1) * LIMIT + 1, end: Math.min(page * LIMIT, total), total })}</p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-neutral-500">{t('members:pageInfo', { page, totalPages })}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {selectedMember && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedMember(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <h2 className="text-lg font-semibold text-white">{t('members:detailTitle')}</h2>
                <button onClick={() => setSelectedMember(null)} className="text-neutral-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              {detailLoading ? (
                <div className="flex justify-center py-12"><LoadingSpinner /></div>
              ) : (
                <div className="p-6 space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-lg font-semibold text-white">
                      {selectedMember.firstName?.[0]}{selectedMember.lastName?.[0]}
                    </div>
                    <div>
                      <p className="text-white font-medium">{selectedMember.firstName} {selectedMember.lastName}</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ROLE_COLORS[selectedMember.role] || ''}`}>
                        {roleLabel(t, selectedMember.role)}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3 text-neutral-400">
                      <Mail className="w-4 h-4" /> {selectedMember.email}
                    </div>
                    {selectedMember.phone && (
                      <div className="flex items-center gap-3 text-neutral-400">
                        <Phone className="w-4 h-4" /> {selectedMember.phone}
                      </div>
                    )}
                    <div className="flex items-center gap-3 text-neutral-400">
                      <Calendar className="w-4 h-4" /> {t('members:joinedLabel', { date: selectedMember.createdAt ? new Date(selectedMember.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—' })}
                    </div>
                    <div className="flex items-center gap-3 text-neutral-400">
                      <Clock className="w-4 h-4" /> {t('members:lastLoginLabel', { date: selectedMember.lastLogin ? new Date(selectedMember.lastLogin).toLocaleString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : t('members:never') })}
                    </div>
                  </div>
                  {selectedMember.cart && (
                    <div className="p-4 bg-white/[0.03] border border-white/10 rounded-xl">
                      <h3 className="text-sm font-medium text-white mb-2">{t('members:cartTitle')}</h3>
                      {Array.isArray(selectedMember.cart.items) && selectedMember.cart.items.length > 0 ? (
                        <p className="text-xs text-neutral-400">{t('members:itemCountInCart', { count: selectedMember.cart.items.length })}</p>
                      ) : (
                        <p className="text-xs text-neutral-500">{t('members:cartEmpty')}</p>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-xs text-neutral-500 pt-2">
                    <span>{t('members:activeSessions', { count: selectedMember.activeSessions })}</span>
                    <span>|</span>
                    <span>{selectedMember.isActive ? t('members:activeAccount') : t('members:inactiveAccount')}</span>
                    <span>|</span>
                    <span>{selectedMember.isVerified ? t('members:verified') : t('members:unverified')}</span>
                  </div>
                  {/* Shop & CMS Controls in Detail Modal */}
                  <div className="p-4 bg-white/[0.03] border border-white/10 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-emerald-400" />
                        <span className="text-sm font-medium text-white">Shop & CMS Status</span>
                      </div>
                      <button
                        onClick={() => openShopManagement(selectedMember)}
                        className="text-xs text-indigo-400 hover:text-indigo-300 underline font-medium"
                      >
                        Manage Shop & CMS
                      </button>
                    </div>
                    {selectedMember.shop ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                          <div>
                            <span className="text-neutral-500 block">Storefront</span>
                            <span className={selectedMember.shop.isShopEnabled ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                              {selectedMember.shop.isShopEnabled ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <button
                            onClick={() => handleToggleShopActive(selectedMember.id)}
                            disabled={shopBusy}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              selectedMember.shop.isShopEnabled
                                ? 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                            }`}
                          >
                            {selectedMember.shop.isShopEnabled ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                        <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                          <div>
                            <span className="text-neutral-500 block">CMS Engine</span>
                            <span className={selectedMember.shop.isCmsEnabled ? 'text-blue-400 font-semibold' : 'text-red-400 font-semibold'}>
                              {selectedMember.shop.isCmsEnabled ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <button
                            onClick={() => handleToggleCmsActive(selectedMember.id)}
                            disabled={shopBusy}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              selectedMember.shop.isCmsEnabled
                                ? 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                                : 'bg-blue-500/10 border-blue-500/30 text-blue-400 hover:bg-blue-500/20'
                            }`}
                          >
                            {selectedMember.shop.isCmsEnabled ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between bg-white/5 p-3 rounded-lg text-xs">
                        <span className="text-neutral-400">No shop provisioned yet for this user.</span>
                        <button
                          onClick={() => openShopManagement(selectedMember)}
                          className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-medium hover:bg-emerald-500/20"
                        >
                          Provision Now
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedMember.hubUsername && (
                    <div className="flex items-center justify-between gap-3 p-4 bg-white/[0.03] border border-white/10 rounded-xl">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white flex items-center gap-2">
                          <BadgeCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
                          Hub identity: @{selectedMember.hubUsername}
                        </p>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Platform-level verified badge on the social profile.
                        </p>
                      </div>
                      <button
                        onClick={handleToggleHubVerified}
                        disabled={hubBusy}
                        className={`inline-flex flex-shrink-0 items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                          selectedMember.hubVerified
                            ? 'bg-blue-500/10 border-blue-400/30 text-blue-300 hover:bg-blue-500/20'
                            : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {selectedMember.hubVerified ? <BadgeCheck className="w-4 h-4" /> : <BadgeMinus className="w-4 h-4" />}
                        {hubBusy ? 'Working…' : selectedMember.hubVerified ? 'Verified' : 'Not verified'}
                      </button>
                    </div>
                  )}
                  <div className="pt-4 border-t border-white/10 flex justify-end">
                    <button onClick={() => handleDeleteMember(selectedMember)} disabled={busy}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-30">
                      <Trash2 className="w-4 h-4" />
                      {busy ? t('members:deleting') : t('members:deleteMember')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shop & CMS Management Modal */}
        {shopModalMember && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" onClick={() => setShopModalMember(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <Store className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h2 className="text-lg font-semibold text-white">Shop & CMS Management</h2>
                    <p className="text-xs text-neutral-500">
                      User: {shopModalMember.firstName} {shopModalMember.lastName} ({shopModalMember.email || shopModalMember.id})
                    </p>
                  </div>
                </div>
                <button onClick={() => setShopModalMember(null)} className="text-neutral-500 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {shopLoading ? (
                <div className="flex justify-center py-16"><LoadingSpinner /></div>
              ) : (
                <form onSubmit={handleSaveShopDetails} className="p-6 space-y-5">
                  {/* Quick Toggles */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className={`p-4 rounded-xl border transition-colors ${
                      shopModalData?.isShopEnabled
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-white/[0.02] border-white/10'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Storefront</span>
                        <span className={`w-2 h-2 rounded-full ${shopModalData?.isShopEnabled ? 'bg-emerald-400' : 'bg-neutral-600'}`} />
                      </div>
                      <p className="text-sm font-medium text-white mb-3">
                        {shopModalData?.isShopEnabled ? 'Shop is Active' : 'Shop is Inactive'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleShopActive(shopModalMember.id)}
                        disabled={shopBusy}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                          shopModalData?.isShopEnabled
                            ? 'bg-red-500/15 border-red-500/30 text-red-300 hover:bg-red-500/25'
                            : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                        }`}
                      >
                        {shopModalData?.isShopEnabled ? 'Deactivate Shop' : 'Activate Shop'}
                      </button>
                    </div>

                    <div className={`p-4 rounded-xl border transition-colors ${
                      shopModalData?.isCmsEnabled
                        ? 'bg-indigo-500/10 border-indigo-500/30'
                        : 'bg-white/[0.02] border-white/10'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">CMS Engine</span>
                        <span className={`w-2 h-2 rounded-full ${shopModalData?.isCmsEnabled ? 'bg-indigo-400' : 'bg-neutral-600'}`} />
                      </div>
                      <p className="text-sm font-medium text-white mb-3">
                        {shopModalData?.isCmsEnabled ? 'CMS is Active' : 'CMS is Inactive'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleCmsActive(shopModalMember.id)}
                        disabled={shopBusy}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                          shopModalData?.isCmsEnabled
                            ? 'bg-red-500/15 border-red-500/30 text-red-300 hover:bg-red-500/25'
                            : 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/30'
                        }`}
                      >
                        {shopModalData?.isCmsEnabled ? 'Deactivate CMS' : 'Activate CMS'}
                      </button>
                    </div>
                  </div>

                  {/* Form fields */}
                  <div className="space-y-3.5 pt-2 border-t border-white/10">
                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">Shop Name</label>
                      <input
                        type="text"
                        value={shopModalData?.shopName || ''}
                        onChange={e => setShopModalData(d => ({ ...d, shopName: e.target.value }))}
                        className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                        placeholder="e.g. Acme Studio"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">Slug (Store URL handle)</label>
                      <input
                        type="text"
                        value={shopModalData?.slug || ''}
                        onChange={e => setShopModalData(d => ({ ...d, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') }))}
                        className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                        placeholder="e.g. acme-studio"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1">Category</label>
                        <input
                          type="text"
                          value={shopModalData?.category || ''}
                          onChange={e => setShopModalData(d => ({ ...d, category: e.target.value }))}
                          className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                          placeholder="e.g. clothing, art"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1">Approval Status</label>
                        <select
                          value={shopModalData?.status || 'approved'}
                          onChange={e => setShopModalData(d => ({ ...d, status: e.target.value }))}
                          className="w-full px-3.5 py-2.5 bg-neutral-800 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                        >
                          <option value="approved">Approved</option>
                          <option value="pending">Pending</option>
                          <option value="suspended">Suspended</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">Description / Bio</label>
                      <textarea
                        rows={2}
                        value={shopModalData?.description || ''}
                        onChange={e => setShopModalData(d => ({ ...d, description: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
                        placeholder="Short description of this shop..."
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setShopModalMember(null)}
                      className="px-4 py-2.5 rounded-xl bg-white/5 text-neutral-400 text-sm hover:text-white hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={shopBusy}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {shopBusy ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-xl bg-neutral-900 border border-white/10 text-sm text-white shadow-2xl">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};

export default Members;
