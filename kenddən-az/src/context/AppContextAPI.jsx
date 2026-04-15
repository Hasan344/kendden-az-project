import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  authApi, productsApi, ordersApi, vendorsApi,
  adminApi, addressesApi, notificationsApi, tokenStorage,
} from '../services/api';

const AppContext = createContext(null);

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

  const addToCart = useCallback((product, quantity = 1) => {
    if (!currentUser) return;
    const uid = currentUser.userId ?? currentUser.UserId;
    const productId = product.ProductId ?? product.productId;
    setCarts(prev => {
      const cart = prev[uid] || [];
      const existing = cart.find(i => i.productId === productId);
      if (existing) {
        return { ...prev, [uid]: cart.map(i => i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i) };
      }
      return { ...prev, [uid]: [...cart, { productId, product, quantity }] };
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
      return { ok: true, orderId: data.orderId, orderNumber: data.orderNumber };
    } catch (err) { return { ok: false, error: err.message }; }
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

  // ─── DÜZƏLIŞ ────────────────────────────────────────────────────────────────
  // registerVendor uğurlu olduqda backend Users.Role-u 2-yə yeniləyir.
  // Amma köhnə kodda setCurrentUser çağırılmırdı → role=1 qalırdı →
  // PrivateRoute roles={[2,3]} reject edirdi → "satıcı qeydiyyatı lazımdır" mesajı.
  //
  // Həll: vendor register-dən sonra /api/auth/me çağırıb yenilənmiş useri alırıq.
  // Əgər /me uğursuz olsa, role-u manual 2-yə yeniləyirik (fallback).
  // ────────────────────────────────────────────────────────────────────────────
  const registerVendor = useCallback(async (body) => {
    try {
      await vendorsApi.register(body);

      // Backend role-u 2-yə yenilədi — frontend state-i sinxronlaşdır
      try {
        const meData = await authApi.me();
        const updatedUser = meData.user ?? meData;
        setCurrentUser(updatedUser);
      } catch {
        // /me uğursuz olsa fallback: role-u birbaşa yenilə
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
      setVendorOrders(data.orders ?? data.vendorOrders ?? []);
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

  const requestPayout = useCallback(async (amount) => {
    try {
      await vendorsApi.requestPayout({ amount });
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  }, []);

  const approveVendor = useCallback(async (vendorId) => {
    await adminApi.approveVendor(vendorId);
  }, []);

  const blockVendor = useCallback(async (vendorId) => {
    await adminApi.blockVendor(vendorId);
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

  const fetchMyAddresses = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await addressesApi.list();
      setUserAddresses(data.addresses ?? data ?? []);
    } catch {}
  }, [currentUser]);

  const addAddress = useCallback(async (body) => {
    try {
      const data = await addressesApi.create(body);
      await fetchMyAddresses();
      return { ok: true, addressId: data.addressId ?? data.AddressId };
    } catch (err) { return { ok: false, error: err.message }; }
  }, [fetchMyAddresses]);

  const getMyAddresses = useCallback(() => userAddresses, [userAddresses]);

  const fetchNotifications = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await notificationsApi.list();
      setNotifications(data.notifications ?? data ?? []);
    } catch {}
  }, [currentUser]);

  const getMyNotifications = useCallback(() => notifications, [notifications]);

  const markNotifRead = useCallback(async (id) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications(prev => prev.map(n =>
        (n.NotificationId === id || n.notificationId === id)
          ? { ...n, IsRead: true, isRead: true } : n));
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

  const value = {
    currentUser, authLoading,
    products, categories, orders, vendorOrders,
    notifications, userAddresses, favorites, cartCount,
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
    fetchNotifications, getMyNotifications, markNotifRead,
    toggleFavorite,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};