import { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import api from '../utils/api';

const FavoritesContext = createContext();

export function FavoritesProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [restaurantIds, setRestaurantIds] = useState([]);
  const [itemFavorites, setItemFavorites] = useState([]);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      const raw = localStorage.getItem('zesty_favorites_guest');
      try {
        const parsed = JSON.parse(raw || '[]');
        setRestaurantIds(Array.isArray(parsed) ? parsed : []);
      } catch {
        setRestaurantIds([]);
      }
      setItemFavorites([]);
      return;
    }
    setSyncing(true);
    try {
      const data = await api.getFavorites();
      const list = data.favorites || [];
      setRestaurantIds(
        list.filter((f) => f.type === 'restaurant' && f.restaurantId).map((f) => f.restaurantId),
      );
      setItemFavorites(list.filter((f) => f.type === 'item'));
    } catch {
      /* fallback local */
    } finally {
      setSyncing(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    refresh();
  }, [authLoading, refresh, user?.id]);

  const toggle = useCallback(
    async (restaurantId) => {
      const sid = String(restaurantId);
      const wasFav = restaurantIds.includes(sid);
      setRestaurantIds((prev) =>
        wasFav ? prev.filter((x) => x !== sid) : [...prev, sid],
      );

      if (!isAuthenticated) {
        localStorage.setItem(
          'zesty_favorites_guest',
          JSON.stringify(
            wasFav
              ? restaurantIds.filter((x) => x !== sid)
              : [...restaurantIds, sid],
          ),
        );
        return;
      }

      try {
        if (wasFav) {
          await api.removeFavoriteRestaurant(sid);
        } else {
          await api.addFavorite({ restaurantId: sid });
        }
      } catch {
        refresh();
      }
    },
    [restaurantIds, isAuthenticated, refresh],
  );

  const isFavorite = useCallback(
    (restaurantId) => restaurantIds.includes(String(restaurantId)),
    [restaurantIds],
  );

  const value = useMemo(
    () => ({
      ids: restaurantIds,
      itemFavorites,
      toggle,
      isFavorite,
      syncing,
      refresh,
    }),
    [restaurantIds, itemFavorites, toggle, isFavorite, syncing, refresh],
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}
