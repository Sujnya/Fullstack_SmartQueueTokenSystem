import api from './api';

export const counterService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/counters', { params });
    return data;
  },
  getMyCounter: async () => {
    const { data } = await api.get('/counters/my-counter');
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/counters', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/counters/${id}`, payload);
    return data;
  },
  updateStatus: async (id, status) => {
    const { data } = await api.patch(`/counters/${id}/status`, { status });
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/counters/${id}`);
    return data;
  },
};
