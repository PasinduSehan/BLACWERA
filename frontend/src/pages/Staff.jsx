import { useState, useEffect } from 'react';
import api from '../api/axios';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Search,
  KeyRound,
  CheckCircle2,
  X,
  Clock,
  Ban,
  Check,
  Edit3,
  Layers
} from 'lucide-react';

const SYSTEM_SECTIONS = [
  { id: 'DASHBOARD', label: 'Dashboard & KPIs' },
  { id: 'POS', label: 'POS Billing & Checkout' },
  { id: 'INVENTORY', label: 'Inventory & Barcodes' },
  { id: 'INVOICES', label: 'Sales Invoices' },
  { id: 'CUSTOMERS', label: 'Customers & Credit' },
  { id: 'RETURNS', label: 'Returns & Refunds' },
  { id: 'SUPPLIERS', label: 'Suppliers & GRN' },
  { id: 'REPORTS', label: 'Reports & Cash Book' },
  { id: 'STAFF', label: 'Staff & Audit Logs' }
];

const ROLE_PRESETS = {
  ADMIN: SYSTEM_SECTIONS.map((s) => s.id),
  MANAGER: ['DASHBOARD', 'POS', 'INVENTORY', 'INVOICES', 'CUSTOMERS', 'RETURNS', 'SUPPLIERS', 'REPORTS'],
  CASHIER: ['POS', 'INVOICES', 'RETURNS', 'CUSTOMERS']
};

export default function Staff({ user }) {
  const [staffList, setStaffList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Add Staff Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    password: '',
    role: 'CASHIER',
    permissions: ROLE_PRESETS.CASHIER
  });

  // Edit Staff & Assigned Sections Modal
  const [editTarget, setEditTarget] = useState(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Audit Log Filter
  const [logSearch, setLogSearch] = useState('');
  const [logTableFilter, setLogTableFilter] = useState('ALL');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadData = async () => {
    try {
      const [usersRes, logsRes] = await Promise.all([
        api.get('/users'),
        api.get('/users/audit-logs')
      ]);
      setStaffList(usersRes.data.users || []);
      setAuditLogs(logsRes.data.logs || []);
    } catch (err) {
      console.error('Failed to load staff & audit data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadData);
  }, []);

  const togglePermission = (currentList, sectionId) => {
    if (currentList.includes(sectionId)) {
      return currentList.filter((id) => id !== sectionId);
    }
    return [...currentList, sectionId];
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (newStaff.permissions.length === 0) {
      alert('Please assign at least one section to this staff member.');
      return;
    }
    try {
      await api.post('/users', newStaff);
      showToast(`Created ${newStaff.role} account for ${newStaff.name}!`);
      setNewStaff({
        name: '',
        email: '',
        password: '',
        role: 'CASHIER',
        permissions: ROLE_PRESETS.CASHIER
      });
      setShowAddModal(false);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create staff account');
    }
  };

  const handleSaveEditStaff = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    if ((editTarget.permissions || []).length === 0) {
      alert('Please assign at least one section.');
      return;
    }
    try {
      await api.put(`/users/${editTarget.id}`, {
        name: editTarget.name,
        email: editTarget.email,
        role: editTarget.role,
        permissions: editTarget.permissions
      });
      showToast(`Updated profile & assigned sections for ${editTarget.name}!`);
      setEditTarget(null);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update staff member');
    }
  };

  const handleToggleStatus = async (staff) => {
    try {
      await api.put(`/users/${staff.id}`, { isActive: !staff.isActive });
      showToast(staff.isActive ? `Deactivated ${staff.name}` : `Activated ${staff.name}`);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Status update failed');
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) return;
    try {
      await api.put(`/users/${resetTarget.id}`, { newPassword });
      showToast(`Password reset for ${resetTarget.name}!`);
      setResetTarget(null);
      setNewPassword('');
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Password reset failed');
    }
  };

  const filteredLogs = auditLogs.filter((log) => {
    if (logTableFilter !== 'ALL' && log.tableName !== logTableFilter) return false;
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      (log.user?.name || '').toLowerCase().includes(q) ||
      (log.tableName || '').toLowerCase().includes(q)
    );
  });

  const uniqueTables = ['ALL', ...new Set(auditLogs.map((l) => l.tableName).filter(Boolean))];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <span>Staff Accounts, Section Assignments &amp; Audit Trail</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create staff accounts, assign specific ERP modules/sections, edit roles, and track actions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> + Add Staff &amp; Assign Sections
        </button>
      </div>

      {/* Staff Accounts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Registered Staff ({staffList.length})</span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <th className="py-3.5 px-5">Staff Member</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Assigned Sections</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">
                    Loading staff accounts...
                  </td>
                </tr>
              ) : (
                staffList.map((staff) => {
                  const perms =
                    Array.isArray(staff.permissions) && staff.permissions.length > 0
                      ? staff.permissions
                      : ROLE_PRESETS[staff.role] || [];

                  return (
                    <tr key={staff.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-slate-900">{staff.name}</p>
                        <p className="text-[11px] text-slate-400">{staff.email}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-md font-bold text-[11px] ${
                            staff.role === 'ADMIN'
                              ? 'bg-indigo-50 text-indigo-700'
                              : staff.role === 'MANAGER'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {staff.role}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {perms.map((p) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {staff.isActive ? (
                          <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600">
                            SUSPENDED
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setEditTarget({
                                ...staff,
                                permissions: perms
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit / Assign
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(staff);
                              setNewPassword('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Password
                          </button>

                          {staff.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(staff)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                staff.isActive
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {staff.isActive ? (
                                <>
                                  <Ban className="w-3.5 h-3.5" /> Suspend
                                </>
                              ) : (
                                <>
                                  <Check className="w-3.5 h-3.5" /> Activate
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Audit Trail Log Viewer */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>System Security &amp; Activity Audit Trail ({filteredLogs.length})</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Immutable log of invoices, stock updates, returns, and financial entries
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search action or staff name..."
                className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
              />
            </div>

            <select
              value={logTableFilter}
              onChange={(e) => setLogTableFilter(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
            >
              {uniqueTables.map((t) => (
                <option key={t} value={t}>
                  {t === 'ALL' ? 'All Modules' : t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-4">Performed By</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-5">Action Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="4" className="py-8 text-center text-slate-400">
                    No matching audit logs found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-bold text-slate-800">{log.user?.name || 'System'}</span>{' '}
                      <span className="text-[10px] text-slate-400">({log.user?.role})</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                        {log.tableName}
                      </span>
                    </td>
                    <td className="py-3 px-5 font-medium text-slate-800">{log.action}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD STAFF & ASSIGN SECTIONS MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Add New Staff &amp; Assign Sections
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={newStaff.name}
                    onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                    placeholder="e.g., Kasun Perera"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Login Email *</label>
                  <input
                    type="email"
                    required
                    value={newStaff.email}
                    onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                    placeholder="kasun@blacwera.com"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Password *</label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={newStaff.password}
                    onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                    placeholder="Min 6 characters"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">System Role *</label>
                  <select
                    value={newStaff.role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setNewStaff({
                        ...newStaff,
                        role: nextRole,
                        permissions: ROLE_PRESETS[nextRole] || []
                      });
                    }}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="CASHIER">CASHIER</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
              </div>

              {/* Granular Section Assignment Checkboxes */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                <label className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Assign Accessible Sections / Modules:</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {SYSTEM_SECTIONS.map((sec) => {
                    const checked = newStaff.permissions.includes(sec.id);
                    return (
                      <label
                        key={sec.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-blue-50/70 border-blue-300 text-blue-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewStaff({
                              ...newStaff,
                              permissions: togglePermission(newStaff.permissions, sec.id)
                            })
                          }
                          className="rounded text-blue-600"
                        />
                        <span>{sec.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STAFF & ASSIGN SECTIONS MODAL */}
      {editTarget && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Edit Staff &amp; Section Permissions — {editTarget.name}
              </h3>
              <button onClick={() => setEditTarget(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStaff} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={editTarget.name}
                    onChange={(e) => setEditTarget({ ...editTarget, name: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={editTarget.email}
                    onChange={(e) => setEditTarget({ ...editTarget, email: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">System Role</label>
                <select
                  value={editTarget.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setEditTarget({
                      ...editTarget,
                      role: nextRole,
                      permissions: ROLE_PRESETS[nextRole] || editTarget.permissions
                    });
                  }}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="CASHIER">CASHIER</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>

              {/* Section Checkboxes */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                <label className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Assigned Sections / Modules:</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {SYSTEM_SECTIONS.map((sec) => {
                    const checked = (editTarget.permissions || []).includes(sec.id);
                    return (
                      <label
                        key={sec.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-blue-50/70 border-blue-300 text-blue-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditTarget({
                              ...editTarget,
                              permissions: togglePermission(editTarget.permissions || [], sec.id)
                            })
                          }
                          className="rounded text-blue-600"
                        />
                        <span>{sec.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetTarget && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Reset Password — {resetTarget.name}
            </h3>
            <form onSubmit={handlePasswordReset} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  New Password (Min 6 chars) *
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
