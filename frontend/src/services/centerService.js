import api from './api';

export const centerService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/service-centers', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/service-centers/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/service-centers', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/service-centers/${id}`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/service-centers/${id}`);
    return data;
  },
};
