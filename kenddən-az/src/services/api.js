const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const tokenStorage = {
  get:    ()  => localStorage.getItem('kd_token'),
  set:    (t) => localStorage.setItem('kd_token', t),
  remove: ()  => localStorage.removeItem('kd_token'),
};

// ──────────────────────────────────────────────────────────────
//  Şəkil/faylların tam URL-ni qurmaq üçün helper
// ──────────────────────────────────────────────────────────────
export function fileUrl(urlOrPath) {
  if (!urlOrPath) return '';
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${BASE}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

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

async function uploadRequest(path, formData) {
  const token = tokenStorage.get();
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Fayl yükləmə xətası');
    err.status = res.status;
    throw err;
  }
  return data;
}

const get    = (path, params) => {
  const qs = params ? '?' + new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  ).toString() : '';
  return request(`${path}${qs}`);
};
const post   = (path, body)    => request(path, { method: 'POST',   body: JSON.stringify(body) });
const patch  = (path, body)    => request(path, { method: 'PATCH',  body: JSON.stringify(body) });
const put    = (path, body)    => request(path, { method: 'PUT',    body: JSON.stringify(body) });
const del    = (path)          => request(path, { method: 'DELETE' });

export const authApi = {
  login:          (body) => post('/api/auth/login', body),
  register:       (body) => post('/api/auth/register', body),
  me:             ()     => get('/api/auth/me'),
  updateProfile:  (body) => put('/api/auth/profile', body),
  changePassword: (body) => put('/api/auth/password', body),
};

export const productsApi = {
  list:       (params)      => get('/api/products', params),
  get:        (id)          => get(`/api/products/${id}`),
  create:     (body)        => post('/api/products', body),
  update:     (id, body)    => put(`/api/products/${id}`, body),
  remove:     (id)          => del(`/api/products/${id}`),
  addReview:  (id, body)    => post(`/api/products/${id}/reviews`, body),
  categories: ()            => get('/api/products/categories/all'),

  // Şəkillər
  listImages:      (productId)            => get(`/api/products/${productId}/images`),
  uploadImages:    (productId, files) => {
    const fd = new FormData();
    Array.from(files).forEach(f => fd.append('images', f));
    return uploadRequest(`/api/products/${productId}/images`, fd);
  },
  setPrimaryImage: (productId, imageId) => patch(`/api/products/${productId}/images/${imageId}/primary`),
  deleteImage:     (productId, imageId) => del(`/api/products/${productId}/images/${imageId}`),
};

export const ordersApi = {
  list:   ()     => get('/api/orders'),
  get:    (id)   => get(`/api/orders/${id}`),
  place:  (body) => post('/api/orders', body),
  cancel: (id)   => patch(`/api/orders/${id}/cancel`),
};

export const vendorsApi = {
  list:          (params)      => get('/api/vendors', params),
  get:           (id)          => get(`/api/vendors/${id}`),
  me:            ()            => get('/api/vendors/me/dashboard'),
  register:      (body)        => post('/api/vendors/register', body),
  myOrders:      ()            => get('/api/vendors/me/dashboard'),

  // YENİ: bir konkret vendor-sifarişin tam detalı (bildirişdən açılacaq)
  getOrder:      (voId)        => get(`/api/vendors/me/orders/${voId}`),

  updateStatus:  (voId, body)  => patch(`/api/vendors/orders/${voId}/status`, body),
  requestPayout: (body)        => post('/api/vendors/payouts', body),
};

export const adminApi = {
  stats:            ()             => get('/api/admin/stats'),
  vendors:          (p)            => get('/api/admin/vendors', p),
  approveVendor:    (id)           => patch(`/api/admin/vendors/${id}`, { status: 1 }),
  blockVendor:      (id)           => patch(`/api/admin/vendors/${id}`, { status: 2 }),
  products:         (p)            => get('/api/products', p),
  setProductStatus: (id, status)   => patch(`/api/admin/products/${id}`, { status }),
  users:            (p)            => get('/api/admin/users', p),
  updateUser:       (id, body)     => patch(`/api/admin/users/${id}`, body),
  payouts:          ()             => get('/api/admin/payouts'),
  processPayout:    (id, status)   => patch(`/api/admin/payouts/${id}`, { status }),
  categories:       ()             => get('/api/admin/categories'),
  createCategory:   (body)         => post('/api/admin/categories', body),
  updateCategory:   (id, body)     => patch(`/api/admin/categories/${id}`, body),
};

export const addressesApi = {
  list:   ()         => get('/api/addresses'),
  create: (body)     => post('/api/addresses', body),
  update: (id, body) => put(`/api/addresses/${id}`, body),
  remove: (id)       => del(`/api/addresses/${id}`),
};

export const notificationsApi = {
  list:     ()   => get('/api/notifications'),
  markRead: (id) => patch(`/api/notifications/${id}/read`),
  readAll:  ()   => patch('/api/notifications/read-all'),
};

export const healthApi = {
  check: () => get('/api/health'),
};