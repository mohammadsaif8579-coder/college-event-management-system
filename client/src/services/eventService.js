import api from './api';

const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  return cleaned;
};

export const eventService = {
  async getEvents(params = {}) {
    const { data } = await api.get('/events', { params: cleanParams(params) });
    return data;
  },

  async getEventById(id) {
    const { data } = await api.get(`/events/${id}`);
    return data;
  },

  async createEvent(payload) {
    const { data } = await api.post('/events', payload);
    return data;
  },

  async updateEvent(id, payload) {
    const { data } = await api.put(`/events/${id}`, payload);
    return data;
  },

  async cancelEvent(id, reason = '') {
    const config = reason.trim() ? { data: { reason: reason.trim() } } : undefined;
    const { data } = await api.delete(`/events/${id}`, config);
    return data;
  },
};
