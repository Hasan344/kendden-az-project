import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  authApi, productsApi, ordersApi, vendorsApi,
  adminApi, addressesApi, notificationsApi, tokenStorage,
} from '../services/api';

const AppContext = createContext(null);

// Bildiriş sahəsini həm Pascal, həm camelCase-dən götürmək üçün
function normalizeNotif(n) {
  return {
    ...n,
    NotificationId: n.NotificationId ?? n.notificationId,
    Type:           n.Type           ?? n.type,
    Title:          n.Title          ?? n.title,
    Body:           n.Body           ?? n.body,
    EntityType:     n.EntityType     ?? n.entityType,
    EntityId:       n.EntityId       ?? n.entityId,
    IsRead:         (n.IsRead ?? n.isRead) ? true : false,
    CreatedAt:      n.CreatedAt      ?? n.createdAt,
  };
}

export function AppProvider({ children }) {
  const [currentUser,    setCurrentUser]    = useState(null);
  const [authLoading,    setAuthLoading]    = useState(true);
  const [products,       setProducts]       = useState([]);
  const [categories,     setCategories]     = useState([]);
  const [orders,         setOrders]         = useState([]);
  const [vendorOrders,   setVendorOrders]   = useState([]);
  const [notifications,  setNotifications]  = useState([]);
  const [userAddresses,  setUserAddresses]  = useState([]);
  const [favorites,      setFavorites]      = useState({});
  const [carts,          setCarts]          = useState({});

  const pollingRef = useRef(null);

  useEffect(() => {
    const restoreSession = async () => {
      const token = tokenStorage.get();
      if (!token) { setAuthLoading(false); return; }
      try {
        const data = await authApi.me();
        const user = data.user ?? data;
        setCurrentUser(user);
      } catch {
        tokenStorage.remove();
      } finally {
        setAuthLoading(false);
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    productsApi.categories()
      .then(d => setCategories(d.categories ?? d ?? []))
      .catch(() => {});
  }, []);

  // ═══════════════════════════════════════════════════════════
  //  Bildirişlər: giriş olan kimi yüklə + 30 saniyəlik polling
  // ═══════════════════════════════════════════════════════════
  const fetchNotifications = useCallback(async () => {
    if (!tokenStorage.get()) return;
    try {
      const data = await notificationsApi.list();
      const list = Array.isArray(data) ? data : (data.notifications ?? []);
      setNotifications(list.map(normalizeNotif));
    } catch {}
  }, []);

  useEffect(() => {
    if (!currentUser) {
      // Çıxış → polling dayandır, siyahını təmizlə
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
      setNotifications([]);
      return;
    }
    // İlkin yüklə
    fetchNotifications();
    // Hər 30 saniyədə bir yenilə
    pollingRef.current = setInterval(fetchNotifications, 30000);
    return () => {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
    };
  }, [currentUser, fetchNotifications]);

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

  const fetchProducts = useCallback(async (params = {}) => {
    try {
      const data = await productsApi.list(params);
      setProducts(data.products ?? data ?? []);
    } catch {}
  }, []);

  const addProduct = useCallback(async (body) => {
    try {
      const data = await productsApi.create(body);
      await fetchProducts();
      return { ok: true, productId: data.productId ?? data.ProductId };
    } catch (err) { return { ok: false, error: err.message }; }
  }, [fetchProducts]);

  const updateProduct = useCallback(async (id, body) => {
    try {
      await productsApi.update(id, body);
      await fetchProducts();
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, [fetchProducts]);

  const deleteProduct = useCallback(async (id) => {
    try {
      await productsApi.remove(id);
      setProducts(prev => prev.filter(p => (p.ProductId ?? p.productId) !== id));
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, []);

  const addReview = useCallback(async (productId, body) => {
    try {
      await productsApi.addReview(productId, body);
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, []);

  const getCart = useCallback(() => {
    if (!currentUser) return [];
    const uid = currentUser.userId ?? currentUser.UserId;
    return carts[uid] || [];
  }, [currentUser, carts]);

  const addToCart = useCallback((productOrId, quantity = 1) => {
    if (!currentUser) return;
    const uid = currentUser.userId ?? currentUser.UserId;
    const isObject = typeof productOrId === 'object' && productOrId !== null;
    const productId = isObject
      ? (productOrId.ProductId ?? productOrId.productId)
      : productOrId;
    const productData = isObject ? productOrId : null;
    setCarts(prev => {
      const cart = prev[uid] || [];
      const existing = cart.find(i => i.productId === productId);
      if (existing) {
        return { ...prev, [uid]: cart.map(i => i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i) };
      }
      return { ...prev, [uid]: [...cart, { productId, product: productData, quantity }] };
    });
  }, [currentUser]);

  const updateCartQty = useCallback((productId, quantity) => {
    if (!currentUser) return;
    const uid = currentUser.userId ?? currentUser.UserId;
    setCarts(prev => {
      const cart = prev[uid] || [];
      if (quantity <= 0) return { ...prev, [uid]: cart.filter(i => i.productId !== productId) };
      return { ...prev, [uid]: cart.map(i => i.productId === productId ? { ...i, quantity } : i) };
    });
  }, [currentUser]);

  const removeFromCart = useCallback((productId) => updateCartQty(productId, 0), [updateCartQty]);

  const clearCart = useCallback(() => {
    if (!currentUser) return;
    const uid = currentUser.userId ?? currentUser.UserId;
    setCarts(prev => ({ ...prev, [uid]: [] }));
  }, [currentUser]);

  const placeOrder = useCallback(async ({ addressId, deliverySnapshot, paymentMethod, note }) => {
    try {
      const cart = getCart();
      const items = cart.map(i => ({ productId: i.productId, quantity: i.quantity }));
      const data = await ordersApi.place({ addressId, deliverySnapshot, paymentMethod, note, items });
      clearCart();
      await fetchMyOrders();
      return {
        ok: true,
        orderId:     data.orderId,
        orderNumber: data.orderNumber,
        totalAmount: data.totalAmount,
      };
    } catch (err) { return { ok: false, error: err.message }; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getCart, clearCart]);

  const fetchMyOrders = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await ordersApi.list();
      setOrders(Array.isArray(data) ? data : (data.orders ?? []));
    } catch {}
  }, [currentUser]);

  const getMyOrders = useCallback(() => orders, [orders]);

  const cancelOrder = useCallback(async (orderId) => {
    try {
      await ordersApi.cancel(orderId);
      await fetchMyOrders();
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, [fetchMyOrders]);

  const fetchMyVendor = useCallback(async () => {
    try {
      const data = await vendorsApi.me();
      return data.vendor ?? data;
    } catch { return null; }
  }, []);

  const getMyVendor = useCallback(() => null, []);

  const registerVendor = useCallback(async (body) => {
    try {
      await vendorsApi.register(body);
      try {
        const meData = await authApi.me();
        const updatedUser = meData.user ?? meData;
        setCurrentUser(updatedUser);
      } catch {
        setCurrentUser(prev => prev ? { ...prev, role: 2, Role: 2 } : prev);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, []);

  const fetchVendorOrders = useCallback(async () => {
    try {
      const data = await vendorsApi.myOrders();
      setVendorOrders(data.vendorOrders ?? data.orders ?? []);
    } catch {}
  }, []);

  const getVendorOrders = useCallback(() => vendorOrders, [vendorOrders]);

  const updateVendorOrderStatus = useCallback(async (vendorOrderId, status, trackingCode) => {
    try {
      await vendorsApi.updateStatus(vendorOrderId, { status, trackingCode });
      setVendorOrders(prev => prev.map(vo =>
        (vo.VendorOrderId === vendorOrderId || vo.vendorOrderId === vendorOrderId)
          ? { ...vo, Status: status, status, TrackingCode: trackingCode }
          : vo
      ));
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, []);

  const requestPayout = useCallback(async (body) => {
    try {
      await vendorsApi.requestPayout(body);
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, []);

  // Admin helperləri (stub - AdminDashboard öz adminApi-dan istifadə edir)
  const approveVendor = useCallback(async (id) => { try { await adminApi.approveVendor(id); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }, []);
  const blockVendor   = useCallback(async (id) => { try { await adminApi.blockVendor(id);   return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }, []);
  const approveProduct = useCallback(async (id) => { try { await adminApi.setProductStatus(id, 1); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }, []);
  const blockProduct   = useCallback(async (id) => { try { await adminApi.setProductStatus(id, 0); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }, []);

  // Ünvanlar
  const fetchMyAddresses = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await addressesApi.list();
      setUserAddresses(Array.isArray(data) ? data : (data.addresses ?? []));
    } catch {}
  }, [currentUser]);

  const getMyAddresses = useCallback(() => userAddresses, [userAddresses]);

  const addAddress = useCallback(async (body) => {
    try {
      const data = await addressesApi.create(body);
      await fetchMyAddresses();
      return { ok: true, addressId: data.addressId ?? data.AddressId };
    } catch (err) { return { ok: false, error: err.message }; }
  }, [fetchMyAddresses]);

  // Bildirişlər
  const getMyNotifications = useCallback(() => notifications, [notifications]);

  const markNotifRead = useCallback(async (id) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications(prev => prev.map(n =>
        (n.NotificationId === id || n.notificationId === id)
          ? { ...n, IsRead: true, isRead: true }
          : n
      ));
    } catch {}
  }, []);

  const markAllNotifsRead = useCallback(async () => {
    try {
      await notificationsApi.readAll();
      setNotifications(prev => prev.map(n => ({ ...n, IsRead: true, isRead: true })));
    } catch {}
  }, []);

  const toggleFavorite = useCallback((productId) => {
    if (!currentUser) return;
    const uid = currentUser.userId ?? currentUser.UserId;
    setFavorites(prev => {
      const list = prev[uid] || [];
      return list.includes(productId)
        ? { ...prev, [uid]: list.filter(id => id !== productId) }
        : { ...prev, [uid]: [...list, productId] };
    });
  }, [currentUser]);

  const cartCount = (() => {
    if (!currentUser) return 0;
    const uid = currentUser.userId ?? currentUser.UserId;
    return (carts[uid] || []).reduce((s, i) => s + i.quantity, 0);
  })();

  const unreadNotifCount = notifications.filter(n => !n.IsRead).length;

  const value = {
    currentUser, authLoading,
    products, categories, orders, vendorOrders,
    notifications, userAddresses, favorites, cartCount, unreadNotifCount,
    login, register, logout,
    fetchProducts, addProduct, updateProduct, deleteProduct, addReview,
    getCart, addToCart, updateCartQty, removeFromCart, clearCart,
    placeOrder, fetchMyOrders, getMyOrders, cancelOrder,
    getMyVendor, fetchMyVendor, registerVendor,
    fetchVendorOrders, getVendorOrders, updateVendorOrderStatus, requestPayout,
    approveVendor, blockVendor, approveProduct, blockProduct,
    setVendors: () => {}, setProducts,
    addAddress, getMyAddresses, fetchMyAddresses,
    setUserAddresses,
    fetchNotifications, getMyNotifications, markNotifRead, markAllNotifsRead,
    toggleFavorite,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};