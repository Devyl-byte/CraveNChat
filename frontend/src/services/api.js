import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8080/api' : '')).replace(/\/$/, '');

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 12000
});

export const getMenu = signal => api.get('/menu/available', { signal });
export const getAvailability = signal => api.get('/orders/availability', { signal });
export const placeOrder = (order, requestId) => api.post('/orders/place', order, {
    headers: { 'Idempotency-Key': requestId }
});
export const askAi = (query) => api.get('/ai/ask', { params: { query } });

export default api;
