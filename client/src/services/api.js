const BASE = import.meta.env.VITE_API_URL || '/api';

export const getToken = () => localStorage.getItem('inv_token');
export const setToken = (t) => (t ? localStorage.setItem('inv_token', t) : localStorage.removeItem('inv_token'));

export async function api(path, { method = 'GET', body, headers: extraHeaders = {} } = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    /* empty response body */
  }

  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}
