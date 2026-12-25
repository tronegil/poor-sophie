import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client';

const KEY = 'monitor:place';
const REFRESH_MS = 30 * 60 * 1000; // as long as the backend keeps an answer

const readPlace = () => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    return typeof p?.name === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? p : null;
  } catch { return null; }
};

/**
 * The forecast for the boat, or for a place the user picked until the boat has
 * sent a position. `forecast` is undefined while loading; `failed` says the last
 * try went wrong.
 */
export default function useForecast(boatId) {
  const [place, setPlaceState] = useState(readPlace);
  const [forecast, setForecast] = useState(undefined);
  const [failed, setFailed] = useState(false);

  const setPlace = useCallback(p => {
    const next = { name: p.name, lat: p.lat, lon: p.lon };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not remembered */ }
    setForecast(undefined);
    setPlaceState(next);
  }, []);

  useEffect(() => {
    let current = true, at = 0;
    const load = () => {
      at = Date.now();
      api.get(`/boats/${boatId}/forecast`, { params: place ? { lat: place.lat, lon: place.lon } : {} })
        .then(res => { if (current) { setForecast(res.data); setFailed(false); } })
        .catch(() => { if (current) { at = 0; setFailed(true); } }); // tried again within a minute
    };
    const refresh = () => { if (!document.hidden && Date.now() - at >= REFRESH_MS) load(); };
    load();
    const timer = setInterval(refresh, 60 * 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => { current = false; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [boatId, place]);

  return { forecast, failed, place, setPlace };
}
