const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const tokenStorage = {
  get:    ()    => localStorage.getItem('kd_token'),
  set:    (t)   => localStorage.setItem('kd_token', t),
  remove: ()    => localStorage.removeItem('kd_token'),
};

async function request(path, options = {}) {
  const token = tokenStorage.get();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'API xətası');
    err.status = res.status;
    throw err;
  }
  return data;
}

const get   = (path, params) => {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  return request(`${path}${qs}`);
};
const post  = (path, body) => request(path, { method: 'POST',   body: JSON.stringify(body) });
const patch = (path, body) => request(path, { method: 'PATCH',  body: JSON.stringify(body) });
const del   = (path)       => request(path, { method: 'DELETE' });

export const authApi = {
  login:          (body) => post('/api/auth/login', body),
  register:       (body) => post('/api/auth/register', body),
  me:             ()     => get('/api/auth/me'),
  updateProfile:  (body) => patch('/api/auth/profile', body),
  changePassword: (body) => patch('/api/auth/password', body),
};

export const productsApi = {
  list:       (params)      => get('/api/products', params),
  get:        (id)          => get(`/api/products/${id}`),
  create:     (body)        => post('/api/products', body),
  update:     (id, body)    => patch(`/api/products/${id}`, body),
  remove:     (id)          => del(`/api/products/${id}`),
  addReview:  (id, body)    => post(`/api/products/${id}/reviews`, body),
  categories: ()            => get('/api/products/meta/categories'),
};

export const ordersApi = {
  list:   ()    => get('/api/orders'),
  get:    (id)  => get(`/api/orders/${id}`),
  place:  (body) => post('/api/orders', body),
  cancel: (id)  => patch(`/api/orders/${id}/cancel`),
};

export const vendorsApi = {
  list:          (params)       => get('/api/vendors', params),
  get:           (id)           => get(`/api/vendors/${id}`),
  me:            ()             => get('/api/vendors/me'),
  register:      (body)         => post('/api/vendors/register', body),
  myOrders:      (params)       => get('/api/vendors/me/orders', params),
  orderItems:    (voId)         => get(`/api/vendors/me/orders/${voId}/items`),
  updateStatus:  (voId, body)   => patch(`/api/vendors/me/orders/${voId}/status`, body),
  analytics:     ()             => get('/api/vendors/me/analytics'),
  requestPayout: (body)         => post('/api/vendors/me/payouts', body),
};

export const adminApi = {
  stats:            ()           => get('/api/admin/stats'),
  vendors:          (p)          => get('/api/admin/vendors', p),
  approveVendor:    (id)         => patch(`/api/admin/vendors/${id}/approve`),
  blockVendor:      (id)         => patch(`/api/admin/vendors/${id}/block`),
  products:         (p)          => get('/api/admin/products', p),
  setProductStatus: (id, status) => patch(`/api/admin/products/${id}/status`, { status }),
  users:            (p)          => get('/api/admin/users', p),
  updateUser:       (id, body)   => patch(`/api/admin/users/${id}`, body),
  payouts:          ()           => get('/api/admin/payouts'),
  processPayout:    (id, status) => patch(`/api/admin/payouts/${id}/process`, { status }),
};

export const addressesApi = {
  list:   ()         => get('/api/addresses'),
  create: (body)     => post('/api/addresses', body),
  update: (id, body) => patch(`/api/addresses/${id}`, body),
  remove: (id)       => del(`/api/addresses/${id}`),
};

export const notificationsApi = {
  list:     ()    => get('/api/notifications'),
  markRead: (id)  => patch(`/api/notifications/${id}/read`),
  readAll:  ()    => patch('/api/notifications/read-all'),
};

export const healthApi = {
  check: () => get('/api/health'),
};
