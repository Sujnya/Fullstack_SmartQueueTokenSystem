import api from './api';

export const serviceService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/services', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/services/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/services', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/services/${id}`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/services/${id}`);
    return data;
  },
};
