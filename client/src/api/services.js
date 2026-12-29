import { apiClient } from './axios.js';

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
};

export const catalogApi = {
  getCategories: () => apiClient.get('/categories').then((r) => r.data),
  getStoreStatus: () => apiClient.get('/store/status').then((r) => r.data),
  getProducts: (params) => apiClient.get('/products', { params }).then((r) => r.data),
  getProductBySlug: (slug) => apiClient.get(`/products/${slug}`).then((r) => r.data),
};

export const cartApi = {
  getCart: () => apiClient.get('/cart').then((r) => r.data),
  addItem: (payload) => apiClient.post('/cart', payload).then((r) => r.data),
  updateItem: (variantId, payload) =>
    apiClient.patch(`/cart/${variantId}`, payload).then((r) => r.data),
  removeItem: (variantId) => apiClient.delete(`/cart/${variantId}`).then((r) => r.data),
  mergeCart: (items) => apiClient.post('/cart/merge', { items }).then((r) => r.data),
};

export const addressesApi = {
  list: () => apiClient.get('/addresses').then((r) => r.data),
  create: (payload) => apiClient.post('/addresses', payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/addresses/${id}`).then((r) => r.data),
};

export const ordersApi = {
  checkout: (payload) => apiClient.post('/orders/checkout', payload).then((r) => r.data),
  verify: (payload) => apiClient.post('/orders/verify', payload).then((r) => r.data),
  listMine: () => apiClient.get('/orders').then((r) => r.data),
  getMine: (id) => apiClient.get(`/orders/${id}`).then((r) => r.data),
};

export const adminApi = {
  signUpload: (folder = 'chambal-knots/products') =>
    apiClient.post('/admin/uploads/sign', { folder }).then((r) => r.data),
  listProducts: () => apiClient.get('/admin/products').then((r) => r.data),
  createProduct: (payload) => apiClient.post('/admin/products', payload).then((r) => r.data),
  updateProduct: (id, payload) =>
    apiClient.patch(`/admin/products/${id}`, payload).then((r) => r.data),
  deleteProduct: (id, hard = false) =>
    apiClient.delete(`/admin/products/${id}`, { params: hard ? { hard: 'true' } : undefined }).then((r) => r.data),
  createVariant: (productId, payload) =>
    apiClient.post(`/admin/products/${productId}/variants`, payload).then((r) => r.data),
  updateVariant: (variantId, payload) =>
    apiClient.patch(`/admin/variants/${variantId}`, payload).then((r) => r.data),
  deleteVariant: (variantId) =>
    apiClient.delete(`/admin/variants/${variantId}`).then((r) => r.data),
  listOrders: (params) => apiClient.get('/admin/orders', { params }).then((r) => r.data),
  updateOrderStatus: (id, payload) =>
    apiClient.patch(`/admin/orders/${id}/status`, payload).then((r) => r.data),
  updateSettings: (payload) => apiClient.patch('/admin/settings', payload).then((r) => r.data),
};
