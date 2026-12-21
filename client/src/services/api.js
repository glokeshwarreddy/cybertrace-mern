import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const readCookie = (name) => {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let memoryCsrfToken = null;

export const setCsrfToken = (token) => {
  memoryCsrfToken = token || null;
};

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const token = memoryCsrfToken || readCookie('ct_csrf');
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const path = window.location.pathname;
      const isPublicPage = ['/', '/login', '/register'].includes(path);
      if (!isPublicPage && !error.config?.url?.includes('/auth/me')) {
        window.dispatchEvent(new CustomEvent('cybertrace:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
  trends: (days = 14) => api.get('/dashboard/trends', { params: { days } }),
};

export const incidentApi = {
  list: (params) => api.get('/incidents', { params }),
  get: (id) => api.get(`/incidents/${id}`),
  create: (payload) => api.post('/incidents', payload),
  update: (id, payload) => api.patch(`/incidents/${id}`, payload),
  updateStatus: (id, payload) => api.patch(`/incidents/${id}/status`, payload),
  assign: (id, investigatorId) => api.patch(`/incidents/${id}/assign`, { investigatorId }),
  archive: (id) => api.patch(`/incidents/${id}/archive`),
  notes: (id) => api.get(`/incidents/${id}/notes`),
  addNote: (id, content) => api.post(`/incidents/${id}/notes`, { content }),
  activity: (id) => api.get(`/incidents/${id}/activity`),
  uploadEvidence: (id, formData) =>
    api.post(`/incidents/${id}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export const evidenceApi = {
  list: (params) => api.get('/evidence', { params }),
  get: (id) => api.get(`/evidence/${id}`),
  verify: (id) => api.post(`/evidence/${id}/verify`),
  download: (id) => api.get(`/evidence/${id}/download`, { responseType: 'blob' }),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }),
};

export const reportApi = {
  summary: () => api.get('/reports/summary'),
  exportCsv: () => api.get('/reports/export', { responseType: 'blob' }),
};

export const userApi = {
  list: () => api.get('/users'),
  investigators: () => api.get('/users/investigators'),
  updateRole: (id, role) => api.patch(`/users/${id}/role`, { role }),
  updateStatus: (id, status) => api.patch(`/users/${id}/status`, { status }),
};

export default api;
