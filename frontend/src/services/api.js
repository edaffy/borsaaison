const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

async function request(path, options = {}) {
  const url = `${API_URL}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),

  bist: {
    pulse: () => request('/api/bist/pulse'),
    topStocks: () => request('/api/bist/top-stocks'),
    analyze: () => request('/api/bist/analyze', { method: 'POST' }),
    stock: (symbol) => request(`/api/bist/stock/${symbol}`),
    search: (q) => request(`/api/bist/search?q=${encodeURIComponent(q)}`),
    education: () => request('/api/bist/education'),
    sectorPicks: () => request('/api/bist/sector-picks'),
    history: () => request('/api/bist/history'),
  },

  us: {
    pulse: () => request('/api/us/pulse'),
    topStocks: () => request('/api/us/top-stocks'),
    analyze: () => request('/api/us/analyze', { method: 'POST' }),
    stock: (symbol) => request(`/api/us/stock/${symbol}`),
    search: (q) => request(`/api/us/search?q=${encodeURIComponent(q)}`),
    sectorPicks: () => request('/api/us/sector-picks'),
    history: () => request('/api/us/history'),
  },

  congress: {
    trades: (filters = {}) => {
      const params = new URLSearchParams();
      if (filters.tab) params.set('tab', filters.tab);
      if (filters.member) params.set('member', filters.member);
      if (filters.symbol) params.set('symbol', filters.symbol);
      if (filters.party) params.set('party', filters.party);
      const qs = params.toString();
      return request(`/api/congress/trades${qs ? `?${qs}` : ''}`);
    },
  },

  watchlist: {
    get: (deviceId) => request(`/api/watchlist/${deviceId}`),
    add: (body) =>
      request('/api/watchlist', { method: 'POST', body: JSON.stringify(body) }),
    remove: (deviceId, symbol, market) =>
      request(`/api/watchlist/${deviceId}/${symbol}/${market}`, { method: 'DELETE' }),
  },

  notifications: {
    register: (body) =>
      request('/api/notifications/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
};
