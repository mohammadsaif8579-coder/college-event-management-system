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

export const registrationService = {
  async registerForEvent(eventId) {
    const { data } = await api.post(`/events/${eventId}/register`);
    return data;
  },

  async getMyRegistrations(params = {}) {
    const { data } = await api.get('/registrations/my', { params: cleanParams(params) });
    return data;
  },

  async cancelRegistration(registrationId) {
    const { data } = await api.delete(`/registrations/${registrationId}`);
    return data;
  },

  async getEventRegistrations(eventId, params = {}) {
    const { data } = await api.get(`/events/${eventId}/registrations`, {
      params: cleanParams(params),
    });
    return data;
  },
};
