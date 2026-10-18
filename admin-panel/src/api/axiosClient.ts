import axios from 'axios';

const envUrl = import.meta.env.VITE_API_URL;
const rawApiUrl =
  typeof envUrl === 'string' && envUrl.startsWith('http')
    ? envUrl
    : import.meta.env.PROD
    ? 'https://thozilali.onrender.com'
    : 'http://localhost:8000';

const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor to attach JWT token to headers
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default axiosClient;
