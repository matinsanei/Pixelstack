// src/hooks/useMe.js — owner identity + role (drives admin gating).
import { useState, useEffect } from 'react';
import { fetchMe } from '../pages/ai-generator/utils/api';

export function useMe() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    let alive = true;
    fetchMe()
      .then((m) => {
        if (alive) setMe(m);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return { me, isAdmin: me?.role === 'admin', loaded: me !== null };
}
