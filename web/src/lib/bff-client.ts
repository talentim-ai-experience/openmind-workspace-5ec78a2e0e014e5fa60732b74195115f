import axios from 'axios';

const BFF_BASE_URL = import.meta.env['VITE_BFF_BASE_URL'] ?? '/api';

export const bffClient = axios.create({
  baseURL: BFF_BASE_URL,
  withCredentials: true,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});
