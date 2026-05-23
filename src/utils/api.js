const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.baseUrl = API_BASE;
  }

  getToken() {
    return localStorage.getItem('zesty_token');
  }

  setToken(token) {
    localStorage.setItem('zesty_token', token);
  }

  removeToken() {
    localStorage.removeItem('zesty_token');
  }

  getActiveOutletId() {
    return localStorage.getItem('zesty_active_outlet_id');
  }

  setActiveOutletId(id) {
    if (id) localStorage.setItem('zesty_active_outlet_id', id);
    else localStorage.removeItem('zesty_active_outlet_id');
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const token = this.getToken();
    const outletId = this.getActiveOutletId();
    const needsOutletHeader =
      typeof endpoint === 'string' &&
      endpoint.startsWith('/restaurant/') &&
      outletId;

    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(needsOutletHeader ? { 'X-Zesty-Outlet-Id': outletId } : {}),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);

      if (response.status === 401) {
        this.removeToken();
        localStorage.removeItem('zesty_user');
        // Dispatch a custom event so AuthContext can react
        window.dispatchEvent(new CustomEvent('auth:expired'));
      }

      const contentType = response.headers.get('content-type') || '';
      let data = {};
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch {
          data = { error: 'Server returned invalid JSON' };
        }
      } else {
        const text = await response.text();
        data = {
          error:
            text?.trim().slice(0, 240) ||
            (response.status ? `Request failed (${response.status})` : 'Empty response'),
        };
      }

      if (!response.ok) {
        throw new ApiError(data.error || 'Something went wrong', response.status, data);
      }

      return data;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(err?.message || 'Network error — please check your connection', 0);
    }
  }

  // ─── Auth ────────────────────────────────────────────────
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async register(name, email, password, accountType = 'customer') {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, accountType }),
    });
    this.setToken(data.token);
    return data;
  }

  async getMe() {
    return this.request('/auth/me');
  }

  async updateProfile(updates) {
    return this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  // ─── Restaurants ─────────────────────────────────────────
  async getRestaurants(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.cuisine) searchParams.set('cuisine', params.cuisine);
    if (params.search) searchParams.set('search', params.search);
    if (params.minRating != null) searchParams.set('minRating', String(params.minRating));
    if (params.maxDeliveryFee != null) searchParams.set('maxDeliveryFee', String(params.maxDeliveryFee));
    if (params.lat != null) searchParams.set('lat', String(params.lat));
    if (params.lng != null) searchParams.set('lng', String(params.lng));
    if (params.radiusKm != null) searchParams.set('radiusKm', String(params.radiusKm));
    const qs = searchParams.toString();
    return this.request(`/restaurants${qs ? `?${qs}` : ''}`);
  }

  async getRestaurant(id) {
    return this.request(`/restaurants/${id}`);
  }

  async seedRestaurantsNear(lat, lng, { force = false } = {}) {
    return this.request('/restaurants/seed-near', {
      method: 'POST',
      body: JSON.stringify({ lat, lng, force }),
    });
  }

  async getRestaurantCuisines() {
    return this.request('/restaurants/meta/cuisines');
  }

  // ─── Orders ──────────────────────────────────────────────
  async placeOrder(orderData) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  }

  async getOrders() {
    return this.request('/orders');
  }

  async getOrder(id) {
    return this.request(`/orders/${id}`);
  }

  async updateOrderStatus(orderId, status, label) {
    return this.request(`/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, label }),
    });
  }

  // ─── Admin ───────────────────────────────────────────────
  async getAdminStats() {
    return this.request('/admin/stats');
  }

  async getAdminOrders(page = 1, limit = 20) {
    return this.request(`/admin/orders?page=${page}&limit=${limit}`);
  }

  async getPopularItems() {
    return this.request('/admin/popular-items');
  }

  async adminUpdateRestaurant(id, updates) {
    return this.request(`/admin/restaurants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async adminAddMenuItem(restaurantId, payload) {
    return this.request(`/admin/restaurants/${restaurantId}/menu-items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async adminCreateRestaurant(payload) {
    return this.request('/admin/restaurants', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getRestaurantOutlets() {
    return this.request('/restaurant/outlets');
  }

  async submitRestaurantKyc(payload) {
    return this.request('/restaurant/kyc', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getVerifiedRiders() {
    return this.request('/restaurant/verified-riders');
  }

  async assignRiderToOrder(orderId, riderId) {
    return this.request(`/restaurant/orders/${encodeURIComponent(orderId)}/assign-rider`, {
      method: 'POST',
      body: JSON.stringify({ riderId }),
    });
  }

  async getAdminRiders() {
    return this.request('/admin/riders');
  }

  async adminRiderKyc(userId, status) {
    return this.request(`/admin/users/${encodeURIComponent(userId)}/rider-kyc`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async getRiderMe() {
    return this.request('/rider/me');
  }

  async getRiderOrders() {
    return this.request('/rider/orders');
  }

  async riderPostOrderAction(orderId, action) {
    return this.request(`/rider/orders/${encodeURIComponent(orderId)}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  }

  async riderPatchOrderLocation(orderId, lat, lng) {
    return this.request(`/rider/orders/${encodeURIComponent(orderId)}/location`, {
      method: 'PATCH',
      body: JSON.stringify({ lat, lng }),
    });
  }

  async assignRestaurantManager(email, restaurantId, restaurantIds) {
    return this.request('/admin/assign-restaurant-manager', {
      method: 'PUT',
      body: JSON.stringify({ email, restaurantId, restaurantIds }),
    });
  }

  // ─── Restaurant panel (restaurant_admin) ─────────────────────
  async getRestaurantDashboard() {
    return this.request('/restaurant/dashboard');
  }

  async getRestaurantMe() {
    return this.request('/restaurant/me');
  }

  async getRestaurantOrders() {
    return this.request('/restaurant/orders');
  }

  async restaurantOrderAction(orderId, action) {
    return this.request(`/restaurant/orders/${encodeURIComponent(orderId)}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  }

  async patchRestaurantProfile(payload) {
    return this.request('/restaurant/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getRestaurantInsights() {
    return this.request('/restaurant/insights');
  }

  async getRestaurantMenuForManager() {
    return this.request('/restaurant/menu');
  }

  async restaurantAddMenuItem(payload) {
    return this.request('/restaurant/menu-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async restaurantPatchMenuItem(itemId, payload) {
    return this.request(`/restaurant/menu-items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async restaurantDeleteMenuItem(itemId) {
    return this.request(`/restaurant/menu-items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
  }

  // ─── Addresses ───────────────────────────────────────────
  async getAddresses() {
    return this.request('/addresses');
  }

  async addAddress(address) {
    return this.request('/addresses', {
      method: 'POST',
      body: JSON.stringify(address),
    });
  }

  async deleteAddress(id) {
    return this.request(`/addresses/${id}`, {
      method: 'DELETE',
    });
  }

  async updatePreferences(payload) {
    return this.request('/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  // ─── Reviews ─────────────────────────────────────────────
  async getReviews(restaurantId) {
    return this.request(`/reviews/restaurant/${restaurantId}`);
  }

  async postReview(data) {
    return this.request('/reviews', { method: 'POST', body: JSON.stringify(data) });
  }

  // ─── Recommendations & delivery ──────────────────────────
  async getPersonalRecommendations() {
    return this.request('/recommendations/personal');
  }

  async getTrendingItems() {
    return this.request('/recommendations/trending');
  }

  async getFrequentlyBoughtWith(itemName) {
    return this.request(`/recommendations/frequently-bought?with=${encodeURIComponent(itemName)}`);
  }

  async getSurpriseItem() {
    return this.request('/recommendations/surprise');
  }

  async getNearbyRestaurants(lat, lng, radius = 10) {
    return this.request(
      `/recommendations/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&radius=${radius}`
    );
  }

  async estimateDelivery(body) {
    return this.request('/delivery/estimate', { method: 'POST', body: JSON.stringify(body) });
  }

  // ─── Stripe checkout (card / UPI) ─────────────────────────────
  async getPaymentConfig() {
    return this.request('/payments/config');
  }

  async createCheckoutSession(orderPayload) {
    return this.request('/payments/create-checkout-session', {
      method: 'POST',
      body: JSON.stringify(orderPayload),
    });
  }

  async getPaymentSessionStatus(sessionId) {
    return this.request(`/payments/session-status?session_id=${encodeURIComponent(sessionId)}`);
  }

  // ─── Cart (server-synced) ─────────────────────────────────────
  async getCart() {
    return this.request('/cart');
  }

  async saveCart(payload) {
    return this.request('/cart', { method: 'PUT', body: JSON.stringify(payload) });
  }

  async clearServerCart() {
    return this.request('/cart', { method: 'DELETE' });
  }

  // ─── Favorites / wishlist ─────────────────────────────────────
  async getFavorites() {
    return this.request('/favorites');
  }

  async addFavorite(payload) {
    return this.request('/favorites', { method: 'POST', body: JSON.stringify(payload) });
  }

  async removeFavorite(id) {
    return this.request(`/favorites/${id}`, { method: 'DELETE' });
  }

  async removeFavoriteRestaurant(restaurantId) {
    return this.request(`/favorites?restaurantId=${encodeURIComponent(restaurantId)}`, {
      method: 'DELETE',
    });
  }

  // ─── Notifications ────────────────────────────────────────────
  async getNotifications(limit = 20) {
    return this.request(`/notifications?limit=${limit}`);
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', { method: 'PATCH' });
  }

  async markNotificationRead(id) {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  // ─── Coupons ──────────────────────────────────────────────────
  async validateCoupon(code, restaurantId, subtotal) {
    return this.request('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, restaurantId, subtotal }),
    });
  }

  // ─── Admin extras ─────────────────────────────────────────────
  async getAdminUsers(role) {
    const q = role ? `?role=${encodeURIComponent(role)}` : '';
    return this.request(`/admin/users${q}`);
  }

  async adminBlockUser(userId, blocked) {
    return this.request(`/admin/users/${encodeURIComponent(userId)}/block`, {
      method: 'PATCH',
      body: JSON.stringify({ blocked }),
    });
  }

  async getAdminRestaurants() {
    return this.request('/admin/restaurants');
  }

  async getAdminSettings() {
    return this.request('/admin/settings');
  }

  async updateAdminSettings(settings) {
    return this.request('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  // ─── Rider extras ─────────────────────────────────────────────
  async setRiderAvailability(isOnline) {
    return this.request('/rider/availability', {
      method: 'PATCH',
      body: JSON.stringify({ isOnline }),
    });
  }

  async getRiderEarnings() {
    return this.request('/rider/earnings');
  }

  async getRiderHistory(page = 1) {
    return this.request(`/rider/history?page=${page}`);
  }

  async updateRiderProfile(payload) {
    return this.request('/rider/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
}

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = 'ApiError';
  }
}

const api = new ApiClient();
export default api;
