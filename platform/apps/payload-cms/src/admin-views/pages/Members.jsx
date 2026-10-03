import React, { useState, useEffect, useCallback } from 'react';
import EmbeddedHeader from '../shared/EmbeddedHeader';
import LoadingSpinner from '../shared/LoadingSpinner';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from '../shared/authStore';
import {
  Search, Users, Shield, UserCheck, UserX, Mail, Phone,
  Calendar, Clock, ChevronLeft, ChevronRight, Eye, X, Trash2,
} from 'lucide-react';

const API_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';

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
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const LIMIT = 20;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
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

  useEffect(() => { fetchMembers(); }, [fetchMembers]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-black">
      <EmbeddedHeader />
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
                      <td className="px-4 py-3 text-neutral-400 text-xs">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—'}
                      </td>
                      <td className="px-4 py-3 text-neutral-400 text-xs">
                        {m.lastLogin ? new Date(m.lastLogin).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : t('members:never')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => fetchMemberDetail(m.id)}
                          className="p-1.5 text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-white/5">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteMember(m)} disabled={busy}
                          className="p-1.5 text-neutral-500 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10 disabled:opacity-30">
                          <Trash2 className="w-4 h-4" />
                        </button>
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
