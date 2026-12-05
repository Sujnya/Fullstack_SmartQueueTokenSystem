import { Building2, Edit3, Loader2, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { serviceService } from '../services/serviceService';

export const ServiceManagementPage = () => {
  const { toast } = useToast();

  const [centers, setCenters] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Center Form State
  const [centerForm, setCenterForm] = useState({
    name: '',
    code: '',
    type: 'hospital',
    address: '',
    city: '',
    phone: '',
    openingTime: '09:00',
    closingTime: '17:00',
  });

  // Service Form State
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    serviceCenter: '',
    name: '',
    code: '',
    description: '',
    averageServiceMinutes: 10,
    maxDailyTokens: 200,
    priorityEnabled: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        centerService.getAll(),
        serviceService.getAll(),
      ]);
      const cList = cRes.data || [];
      setCenters(cList);
      setServices(sRes.data || []);
      if (cList.length > 0 && !serviceForm.serviceCenter) {
        setServiceForm((prev) => ({ ...prev, serviceCenter: cList[0]._id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load services and centers.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCenter = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await centerService.create(centerForm);
      toast.success('Service center created!');
      setCenterForm({
        name: '',
        code: '',
        type: 'hospital',
        address: '',
        city: '',
        phone: '',
        openingTime: '09:00',
        closingTime: '17:00',
      });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create service center.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingServiceId) {
        await serviceService.update(editingServiceId, serviceForm);
        toast.success('Service updated successfully.');
      } else {
        await serviceService.create(serviceForm);
        toast.success('Service category created!');
      }
      setEditingServiceId(null);
      setServiceForm({
        serviceCenter: centers[0]?._id || '',
        name: '',
        code: '',
        description: '',
        averageServiceMinutes: 10,
        maxDailyTokens: 200,
        priorityEnabled: true,
      });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save service.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteService = async (id) => {
    try {
      await serviceService.remove(id);
      toast.success('Service deleted.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete service.'));
    }
  };

  return (
    <DashboardLayout title="Service & Center Management">
      {loading ? (
        <LoadingSpinner label="Loading centers and service categories..." />
      ) : (
        <div className="space-y-8">
          {/* Creation Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Add Service Center */}
            <form onSubmit={handleCreateCenter} className="card-surface p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-600" />
                Add New Service Center
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Center Name"
                  value={centerForm.name}
                  onChange={(e) => setCenterForm({ ...centerForm, name: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. CCMH)"
                  value={centerForm.code}
                  onChange={(e) =>
                    setCenterForm({ ...centerForm, code: e.target.value.toUpperCase() })
                  }
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
                <select
                  value={centerForm.type}
                  onChange={(e) => setCenterForm({ ...centerForm, type: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="hospital">Hospital</option>
                  <option value="bank">Bank</option>
                  <option value="college">College</option>
                  <option value="government">Government Office</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={centerForm.city}
                  onChange={(e) => setCenterForm({ ...centerForm, city: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Street Address"
                value={centerForm.address}
                onChange={(e) => setCenterForm({ ...centerForm, address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Create Service Center
              </button>
            </form>

            {/* Add / Edit Service Category */}
            <form onSubmit={handleSaveService} className="card-surface p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {editingServiceId ? 'Edit Service Category' : 'Add Service Category'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  required
                  value={serviceForm.serviceCenter}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, serviceCenter: e.target.value })
                  }
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white sm:col-span-2"
                >
                  <option value="">Select Service Center...</option>
                  {centers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Service Name (e.g. General OPD)"
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Prefix Code (e.g. OPD)"
                  value={serviceForm.code}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, code: e.target.value.toUpperCase() })
                  }
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Avg Minutes</label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={serviceForm.averageServiceMinutes}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        averageServiceMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Max Daily Tokens</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={serviceForm.maxDailyTokens}
                    onChange={(e) =>
                      setServiceForm({ ...serviceForm, maxDailyTokens: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Description"
                value={serviceForm.description}
                onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={serviceForm.priorityEnabled}
                    onChange={(e) =>
                      setServiceForm({ ...serviceForm, priorityEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-brand-600"
                  />
                  Enable Priority Queue
                </label>

                <div className="flex gap-2">
                  {editingServiceId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingServiceId(null);
                        setServiceForm({
                          serviceCenter: centers[0]?._id || '',
                          name: '',
                          code: '',
                          description: '',
                          averageServiceMinutes: 10,
                          maxDailyTokens: 200,
                          priorityEnabled: true,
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
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {editingServiceId ? 'Save Changes' : 'Create Service'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Services Table */}
          <div className="card-surface p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Configured Service Categories ({services.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Code</th>
                    <th className="py-2.5 pr-4">Service Name</th>
                    <th className="py-2.5 pr-4">Center</th>
                    <th className="py-2.5 pr-4">Avg Time</th>
                    <th className="py-2.5 pr-4">Daily Cap</th>
                    <th className="py-2.5 pr-4">Priority</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {services.map((srv) => (
                    <tr key={srv._id}>
                      <td className="py-3 pr-4 font-mono font-bold text-slate-900">{srv.code}</td>
                      <td className="py-3 pr-4 font-medium text-slate-900">{srv.name}</td>
                      <td className="py-3 pr-4 text-slate-600">{srv.serviceCenter?.name}</td>
                      <td className="py-3 pr-4 text-slate-600">{srv.averageServiceMinutes} min</td>
                      <td className="py-3 pr-4 text-slate-600">{srv.maxDailyTokens}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={srv.priorityEnabled ? 'open' : 'closed'} />
                      </td>
                      <td className="py-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingServiceId(srv._id);
                            setServiceForm({
                              serviceCenter: srv.serviceCenter?._id || '',
                              name: srv.name,
                              code: srv.code,
                              description: srv.description || '',
                              averageServiceMinutes: srv.averageServiceMinutes,
                              maxDailyTokens: srv.maxDailyTokens,
                              priorityEnabled: srv.priorityEnabled,
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit Service"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(srv._id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Delete Service"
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

export default ServiceManagementPage;
