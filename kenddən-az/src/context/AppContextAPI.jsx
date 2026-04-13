import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  authApi, productsApi, ordersApi, vendorsApi,
  adminApi, addressesApi, notificationsApi, tokenStorage,
} from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  // ── Auth ──────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // ── Lokal cache (API-dən gələn data) ─────────────────────
  const [products,      setProducts]      = useState([]);
  const [categories,    setCategories]    = useState([]);
  const [vendors,       setVendors]       = useState([]);
  const [orders,        setOrders]        = useState([]);
  const [vendorOrders,  setVendorOrders]  = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [userAddresses, setUserAddresses] = useState([]);

  // ── Favorit (lokal — sonra DB-yə əlavə etmək olar) ───────
  const [favorites, setFavorites] = useState({});

  // ── Səbət (lokal — sonra Carts cədvəlinə əlavə etmək olar) ─
  const [carts, setCarts] = useState({});

  // ─────────────────────────────────────────────────────────
  // İlk yükləmə — token varsa sessiyaı bərpa et
  // ─────────────────────────────────────────────────────────
  useEffect(() => {
    const restoreSession = async () => {
      const token = tokenStorage.get();
      if (!token) { setAuthLoading(false); return; }
      try {
        const { user } = await authApi.me();
        setCurrentUser(user);
      } catch {
        tokenStorage.remove();
      } finally {
        setAuthLoading(false);
      }
    };
    restoreSession();
  }, []);

  // Kateqoriyaları bir dəfə yüklə
  useEffect(() => {
    productsApi.categories()
      .then(d => setCategories(d.categories))
      .catch(() => {});
  }, []);

  // ─────────────────────────────────────────────────────────
  // AUTH
  // ─────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    try {
      const data = await authApi.login({ email, password });
      tokenStorage.set(data.token);
      setCurrentUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const register = useCallback(async (formData) => {
    try {
      const data = await authApi.register(formData);
      tokenStorage.set(data.token);
      setCurrentUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const logout = useCallback(() => {
    tokenStorage.remove();
    setCurrentUser(null);
    setOrders([]);
    setVendorOrders([]);
    setNotifications([]);
    setUserAddresses([]);
    setCarts({});
  }, []);

  // ─────────────────────────────────────────────────────────
  // PRODUCTS
  // ─────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (params = {}) => {
    try {
      const data = await productsApi.list(params);
      setProducts(data.products);
      return data;
    } catch { return { products: [] }; }
  }, []);

  const addProduct = useCallback(async (body) => {
    try {
      const data = await productsApi.create(body);
      await fetchProducts();
      return { ok: true, ...data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [fetchProducts]);

  const updateProduct = useCallback(async (id, body) => {
    try {
      await productsApi.update(id, body);
      setProducts(prev => prev.map(p => p.productId === id || p.ProductId === id
        ? { ...p, ...body } : p));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const deleteProduct = useCallback(async (id) => {
    try {
      await productsApi.remove(id);
      setProducts(prev => prev.filter(p => p.productId !== id && p.ProductId !== id));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const addReview = useCallback(async ({ productId, rating, comment }) => {
    try {
      await productsApi.addReview(productId, { rating, comment });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  // ─────────────────────────────────────────────────────────
  // CART (lokal saxlanılır, checkout zamanı API-yə göndərilir)
  // ─────────────────────────────────────────────────────────
  const getCart = useCallback(() => {
    if (!currentUser) return [];
    return carts[currentUser.userId] || [];
  }, [carts, currentUser]);

  const addToCart = useCallback((productId, quantity = 1) => {
    if (!currentUser) return;
    setCarts(prev => {
      const uid  = currentUser.userId;
      const cart = prev[uid] || [];
      const existing = cart.find(i => i.productId === productId);
      if (existing) {
        return { ...prev, [uid]: cart.map(i => i.productId === productId
          ? { ...i, quantity: +(i.quantity + quantity).toFixed(3) } : i) };
      }
      return { ...prev, [uid]: [...cart, { productId, quantity }] };
    });
  }, [currentUser]);

  const updateCartQty = useCallback((productId, quantity) => {
    if (!currentUser) return;
    setCarts(prev => {
      const uid  = currentUser.userId;
      const cart = prev[uid] || [];
      if (quantity <= 0) return { ...prev, [uid]: cart.filter(i => i.productId !== productId) };
      return { ...prev, [uid]: cart.map(i => i.productId === productId ? { ...i, quantity } : i) };
    });
  }, [currentUser]);

  const removeFromCart  = useCallback((productId) => updateCartQty(productId, 0), [updateCartQty]);
  const clearCart       = useCallback(() => {
    if (!currentUser) return;
    setCarts(prev => ({ ...prev, [currentUser.userId]: [] }));
  }, [currentUser]);

  // ─────────────────────────────────────────────────────────
  // ORDERS
  // ─────────────────────────────────────────────────────────
  const placeOrder = useCallback(async ({ addressId, paymentMethod, note }) => {
    try {
      const cart = getCart();
      const items = cart.map(i => ({ productId: i.productId, quantity: i.quantity }));
      const data  = await ordersApi.place({ addressId, paymentMethod, note, items });
      clearCart();
      await fetchMyOrders();
      return { ok: true, orderId: data.orderId, orderNumber: data.orderNumber };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [getCart, clearCart]);

  const fetchMyOrders = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await ordersApi.list();
      setOrders(data.orders);
    } catch {}
  }, [currentUser]);

  const getMyOrders = useCallback(() => orders, [orders]);

  const cancelOrder = useCallback(async (orderId) => {
    try {
      await ordersApi.cancel(orderId);
      await fetchMyOrders();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [fetchMyOrders]);

  // ─────────────────────────────────────────────────────────
  // VENDOR
  // ─────────────────────────────────────────────────────────
  const getMyVendor = useCallback(() => {
    return vendors.find(v => v.UserId === currentUser?.userId || v.userId === currentUser?.userId);
  }, [vendors, currentUser]);

  const fetchMyVendor = useCallback(async () => {
    try {
      const data = await vendorsApi.me();
      setVendors(prev => {
        const exists = prev.find(v => v.VendorId === data.vendor.VendorId);
        return exists ? prev.map(v => v.VendorId === data.vendor.VendorId ? data.vendor : v)
                      : [...prev, data.vendor];
      });
      return data.vendor;
    } catch { return null; }
  }, []);

  const registerVendor = useCallback(async (body) => {
    try {
      await vendorsApi.register(body);
      await fetchMyVendor();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [fetchMyVendor]);

  const fetchVendorOrders = useCallback(async () => {
    try {
      const data = await vendorsApi.myOrders();
      setVendorOrders(data.orders);
    } catch {}
  }, []);

  const getVendorOrders = useCallback(() => vendorOrders, [vendorOrders]);

  const updateVendorOrderStatus = useCallback(async (vendorOrderId, status, trackingCode) => {
    try {
      await vendorsApi.updateStatus(vendorOrderId, { status, trackingCode });
      setVendorOrders(prev => prev.map(vo =>
        vo.VendorOrderId === vendorOrderId || vo.vendorOrderId === vendorOrderId
          ? { ...vo, Status: status, status, TrackingCode: trackingCode }
          : vo
      ));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const requestPayout = useCallback(async (amount) => {
    try {
      await vendorsApi.requestPayout({ amount });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  // ─────────────────────────────────────────────────────────
  // ADMIN
  // ─────────────────────────────────────────────────────────
  const approveVendor = useCallback(async (vendorId) => {
    await adminApi.approveVendor(vendorId);
    setVendors(prev => prev.map(v =>
      (v.VendorId === vendorId || v.vendorId === vendorId) ? { ...v, Status: 1, status: 1 } : v));
  }, []);

  const blockVendor = useCallback(async (vendorId) => {
    await adminApi.blockVendor(vendorId);
    setVendors(prev => prev.map(v =>
      (v.VendorId === vendorId || v.vendorId === vendorId) ? { ...v, Status: 2, status: 2 } : v));
  }, []);

  const approveProduct = useCallback(async (productId) => {
    await adminApi.setProductStatus(productId, 1);
    setProducts(prev => prev.map(p =>
      (p.ProductId === productId || p.productId === productId) ? { ...p, Status: 1, status: 1 } : p));
  }, []);

  const blockProduct = useCallback(async (productId) => {
    await adminApi.setProductStatus(productId, 3);
    setProducts(prev => prev.map(p =>
      (p.ProductId === productId || p.productId === productId) ? { ...p, Status: 3, status: 3 } : p));
  }, []);

  // ─────────────────────────────────────────────────────────
  // ADDRESSES
  // ─────────────────────────────────────────────────────────
  const fetchMyAddresses = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await addressesApi.list();
      setUserAddresses(data.addresses);
    } catch {}
  }, [currentUser]);

  const addAddress = useCallback(async (body) => {
    try {
      const data = await addressesApi.create(body);
      await fetchMyAddresses();
      return { ok: true, addressId: data.addressId };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [fetchMyAddresses]);

  const getMyAddresses = useCallback(() => userAddresses, [userAddresses]);

  // ─────────────────────────────────────────────────────────
  // NOTIFICATIONS
  // ─────────────────────────────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await notificationsApi.list();
      setNotifications(data.notifications);
    } catch {}
  }, [currentUser]);

  const getMyNotifications = useCallback(() => notifications, [notifications]);

  const markNotifRead = useCallback(async (id) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications(prev => prev.map(n =>
        (n.NotificationId === id || n.notificationId === id) ? { ...n, IsRead: true, isRead: true } : n));
    } catch {}
  }, []);

  // ─────────────────────────────────────────────────────────
  // FAVORITES (lokal)
  // ─────────────────────────────────────────────────────────
  const toggleFavorite = useCallback((productId) => {
    if (!currentUser) return;
    setFavorites(prev => {
      const uid  = currentUser.userId;
      const list = prev[uid] || [];
      return list.includes(productId)
        ? { ...prev, [uid]: list.filter(id => id !== productId) }
        : { ...prev, [uid]: [...list, productId] };
    });
  }, [currentUser]);

  const cartCount = currentUser
    ? (carts[currentUser.userId] || []).reduce((s, i) => s + i.quantity, 0)
    : 0;

  const value = {
    // state
    currentUser, authLoading,
    products, categories, vendors, orders, vendorOrders,
    notifications, userAddresses, favorites, cartCount,
    // auth
    login, register, logout,
    // products
    fetchProducts, addProduct, updateProduct, deleteProduct, addReview,
    // cart
    getCart, addToCart, updateCartQty, removeFromCart, clearCart,
    // orders
    placeOrder, fetchMyOrders, getMyOrders, cancelOrder,
    // vendor
    getMyVendor, fetchMyVendor, registerVendor,
    fetchVendorOrders, getVendorOrders, updateVendorOrderStatus, requestPayout,
    // admin
    approveVendor, blockVendor, approveProduct, blockProduct,
    setVendors, setProducts,
    // addresses
    addAddress, getMyAddresses, fetchMyAddresses,
    setUserAddresses,
    // notifications
    fetchNotifications, getMyNotifications, markNotifRead,
    // favorites
    toggleFavorite,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};
