import api from './api';

export const tokenService = {
  generate: async (payload) => {
    const { data } = await api.post('/tokens/generate', payload);
    return data;
  },
  getMyTokens: async (params = {}) => {
    const { data } = await api.get('/tokens/my-tokens', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/tokens/${id}`);
    return data;
  },
  cancel: async (id) => {
    const { data } = await api.patch(`/tokens/${id}/cancel`);
    return data;
  },
  verify: async (tokenIdOrCode) => {
    const { data } = await api.get(`/tokens/verify/${encodeURIComponent(tokenIdOrCode)}`);
    return data;
  },
};
