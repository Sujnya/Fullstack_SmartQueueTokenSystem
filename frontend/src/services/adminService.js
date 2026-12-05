import api from './api';

export const adminService = {
  getStats: async (params = {}) => {
    const { data } = await api.get('/admin/stats', { params });
    return data;
  },
  getTokens: async (params = {}) => {
    const { data } = await api.get('/admin/tokens', { params });
    return data;
  },
  getUsers: async (params = {}) => {
    const { data } = await api.get('/admin/users', { params });
    return data;
  },
  updateUser: async (id, payload) => {
    const { data } = await api.patch(`/admin/users/${id}`, payload);
    return data;
  },
  getActivityLogs: async (params = {}) => {
    const { data } = await api.get('/admin/activity-logs', { params });
    return data;
  },
};
