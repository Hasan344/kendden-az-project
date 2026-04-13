// ─────────────────────────────────────────────────────────────
// useApi — React hook for making API calls with loading/error state
//
// NECƏ İŞLƏDİLİR:
//   const { data, loading, error, execute } = useApi(productsAPI.list);
//   useEffect(() => { execute({ categoryId: 2 }); }, []);
//
// REAL AppContext-ə keçid üçün bu hook-u istifadə edin.
// Mock AppContext funksiyaları real API çağırışları ilə əvəzlənəcək.
// ─────────────────────────────────────────────────────────────

import { useState, useCallback, useRef, useEffect } from 'react';

export function useApi(apiFn, { immediate = false, args = [] } = {}) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const execute = useCallback(async (...callArgs) => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFn(...callArgs);
      if (!mounted.current) return result;
      if (result.ok) {
        setData(result.data ?? result);
      } else {
        setError(result.error || 'Xəta baş verdi');
      }
      return result;
    } catch (err) {
      if (!mounted.current) return;
      setError(err.message || 'Şəbəkə xətası');
      return { ok: false, error: err.message };
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [apiFn]);

  useEffect(() => {
    if (immediate) execute(...args);
  }, []); // eslint-disable-line

  return { data, loading, error, execute, setData };
}

// Convenience: auto-fetch on mount
export function useFetch(apiFn, args = []) {
  return useApi(apiFn, { immediate: true, args });
}
