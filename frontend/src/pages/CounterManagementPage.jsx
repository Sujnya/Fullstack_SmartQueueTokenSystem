import { Edit3, Loader2, MonitorCheck, Plus, Trash2, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import UserAvatar from '../components/UserAvatar';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { adminService } from '../services/adminService';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { counterService } from '../services/counterService';
import { serviceService } from '../services/serviceService';

export const CounterManagementPage = () => {
  const { toast } = useToast();

  const [centers, setCenters] = useState([]);
  const [services, setServices] = useState([]);
  const [counters, setCounters] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingCounterId, setEditingCounterId] = useState(null);
  const [form, setForm] = useState({
    serviceCenter: '',
    counterNumber: '',
    name: '',
    services: [],
    assignedOperator: '',
    status: 'open',
  });

  const loadData = useCallback(async () => {
    try {
      const [cRes, sRes, cntRes, uRes] = await Promise.all([
        centerService.getAll(),
        serviceService.getAll(),
        counterService.getAll(),
        adminService.getUsers(),
      ]);
      const cList = cRes.data || [];
      setCenters(cList);
      setServices(sRes.data || []);
      setCounters(cntRes.data || []);
      setUsers(uRes.data || []);
      if (cList.length > 0 && !form.serviceCenter) {
        setForm((prev) => ({ ...prev, serviceCenter: cList[0]._id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load counters.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const operators = users.filter((u) => ['operator', 'admin'].includes(u.role));
  const centerServices = services.filter((s) => s.serviceCenter?._id === form.serviceCenter);

  const toggleServiceSelection = (srvId) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.includes(srvId)
        ? prev.services.filter((id) => id !== srvId)
        : [...prev.services, srvId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        assignedOperator: form.assignedOperator || null,
      };
      if (editingCounterId) {
        await counterService.update(editingCounterId, payload);
        toast.success('Counter updated successfully.');
      } else {
        await counterService.create(payload);
        toast.success('Counter created successfully.');
      }
      setEditingCounterId(null);
      setForm({
        serviceCenter: centers[0]?._id || '',
        counterNumber: '',
        name: '',
        services: [],
        assignedOperator: '',
        status: 'open',
      });
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save counter.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await counterService.remove(id);
      toast.success('Counter removed.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete counter.'));
    }
  };

  const handlePromoteToOperator = async (userId) => {
    try {
      await adminService.updateUser(userId, { role: 'operator' });
      toast.success('User promoted to Counter Operator.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to promote user.'));
    }
  };

  return (
    <DashboardLayout title="Counter & Operator Management">
      {loading ? (
        <LoadingSpinner label="Loading counters and operators..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Counter Configuration Form */}
            <form onSubmit={handleSubmit} className="lg:col-span-2 card-surface p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MonitorCheck className="h-4 w-4 text-brand-600" />
                {editingCounterId ? 'Edit Service Counter' : 'Create & Configure Counter'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Center
                  </label>
                  <select
                    required
                    value={form.serviceCenter}
                    onChange={(e) =>
                      setForm({ ...form, serviceCenter: e.target.value, services: [] })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Select Center...</option>
                    {centers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Counter Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Counter 3"
                    value={form.counterNumber}
                    onChange={(e) => setForm({ ...form, counterNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Desk Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Citizen OPD Desk"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign Operator
                  </label>
                  <select
                    value={form.assignedOperator}
                    onChange={(e) => setForm({ ...form, assignedOperator: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Unassigned</option>
                    {operators.map((op) => (
                      <option key={op._id} value={op._id}>
                        {op.name} ({op.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Supported Services at This Counter
                </label>
                {centerServices.length === 0 ? (
                  <p className="text-xs text-slate-500">No services in this center yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {centerServices.map((srv) => {
                      const active = form.services.includes(srv._id);
                      return (
                        <button
                          key={srv._id}
                          type="button"
                          onClick={() => toggleServiceSelection(srv._id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {srv.name} ({srv.code})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="open">Status: Open</option>
                  <option value="paused">Status: Paused</option>
                  <option value="closed">Status: Closed</option>
                </select>

                <div className="flex gap-2">
                  {editingCounterId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCounterId(null);
                        setForm({
                          serviceCenter: centers[0]?._id || '',
                          counterNumber: '',
                          name: '',
                          services: [],
                          assignedOperator: '',
                          status: 'open',
                        });
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    {editingCounterId ? 'Save Counter' : 'Create Counter'}
                  </button>
                </div>
              </div>
            </form>

            {/* Quick Promote Customer to Operator */}
            <div className="card-surface p-6">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                Staff & Operator Roster
              </h3>
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {users.map((u) => (
                  <div
                    key={u._id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar user={u} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{u.name}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {u.role}
                          {u.assignedCounter ? ` · ${u.assignedCounter.counterNumber}` : ''}
                        </p>
                      </div>
                    </div>
                    {u.role === 'customer' && (
                      <button
                        type="button"
                        onClick={() => handlePromoteToOperator(u._id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0"
                      >
                        Make Operator
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Counters Table */}
          <div className="card-surface p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Configured Counters ({counters.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Counter</th>
                    <th className="py-2.5 pr-4">Service Center</th>
                    <th className="py-2.5 pr-4">Services</th>
                    <th className="py-2.5 pr-4">Assigned Operator</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {counters.map((cnt) => (
                    <tr key={cnt._id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{cnt.counterNumber}</p>
                        <p className="text-xs text-slate-500">{cnt.name}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{cnt.serviceCenter?.name}</td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {cnt.services?.map((s) => (
                            <span
                              key={s._id}
                              className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-mono font-semibold text-slate-700"
                            >
                              {s.code}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {cnt.assignedOperator ? (
                          <div>
                            <p className="font-semibold">{cnt.assignedOperator.name}</p>
                            <p className="text-slate-400">{cnt.assignedOperator.email}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={cnt.status} />
                      </td>
                      <td className="py-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCounterId(cnt._id);
                            setForm({
                              serviceCenter: cnt.serviceCenter?._id || '',
                              counterNumber: cnt.counterNumber,
                              name: cnt.name || '',
                              services: cnt.services?.map((s) => s._id) || [],
                              assignedOperator: cnt.assignedOperator?._id || '',
                              status: cnt.status,
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit Counter"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cnt._id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Delete Counter"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default CounterManagementPage;
