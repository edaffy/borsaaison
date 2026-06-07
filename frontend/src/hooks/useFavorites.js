import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { useDeviceId } from './useDeviceId';

const LOCAL_KEY = '@borsaai_favorites';

export function useFavorites() {
  const deviceId = useDeviceId();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(async () => {
    const raw = await AsyncStorage.getItem(LOCAL_KEY);
    return raw ? JSON.parse(raw) : [];
  }, []);

  const saveLocal = useCallback(async (items) => {
    await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(items));
    setFavorites(items);
  }, []);

  const refresh = useCallback(async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      const { items } = await api.watchlist.get(deviceId);
      const mapped = items.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        market: i.market,
      }));
      await saveLocal(mapped);
    } catch {
      const local = await loadLocal();
      setFavorites(local);
    } finally {
      setLoading(false);
    }
  }, [deviceId, loadLocal, saveLocal]);

  useEffect(() => {
    if (deviceId) refresh();
  }, [deviceId, refresh]);

  const isFavorite = useCallback(
    (symbol, market) =>
      favorites.some(
        (f) => f.symbol === symbol && f.market === market
      ),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (symbol, market, companyName) => {
      if (!deviceId) return;
      const exists = isFavorite(symbol, market);

      if (exists) {
        await api.watchlist.remove(deviceId, symbol, market);
        const next = favorites.filter(
          (f) => !(f.symbol === symbol && f.market === market)
        );
        await saveLocal(next);
      } else {
        await api.watchlist.add({ deviceId, symbol, market, companyName });
        const next = [...favorites, { symbol, market, name: companyName }];
        await saveLocal(next);
      }
    },
    [deviceId, favorites, isFavorite, saveLocal]
  );

  return { favorites, loading, isFavorite, toggleFavorite, refresh };
}
