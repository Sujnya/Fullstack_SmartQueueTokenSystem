import api from './api';

export const queueService = {
  getLive: async (serviceId, params = {}) => {
    const { data } = await api.get(`/queue/live/${serviceId}`, { params });
    return data;
  },
  callNext: async (payload = {}) => {
    const { data } = await api.post('/queue/call-next', payload);
    return data;
  },
  markServing: async (tokenId) => {
    const { data } = await api.patch(`/queue/${tokenId}/serve`);
    return data;
  },
  complete: async (tokenId) => {
    const { data } = await api.patch(`/queue/${tokenId}/complete`);
    return data;
  },
  skip: async (tokenId) => {
    const { data } = await api.patch(`/queue/${tokenId}/skip`);
    return data;
  },
  recall: async (tokenId, payload = {}) => {
    const { data } = await api.post(`/queue/${tokenId}/recall`, payload);
    return data;
  },
  transfer: async (tokenId, payload) => {
    const { data } = await api.post(`/queue/${tokenId}/transfer`, payload);
    return data;
  },
  updatePriority: async (tokenId, payload) => {
    const { data } = await api.patch(`/queue/${tokenId}/priority`, payload);
    return data;
  },
  getDailyActivity: async (params = {}) => {
    const { data } = await api.get('/queue/daily-activity', { params });
    return data;
  },
};
