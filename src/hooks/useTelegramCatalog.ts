import { useCallback, useEffect, useState } from 'react';
import type { CatalogPayload } from '../types/store';

const CACHE_KEY = 'snp_group_catalog_snapshot_v1';

export function useTelegramCatalog() {
  const [catalog, setCatalog] = useState<CatalogPayload | null>(() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? (JSON.parse(raw) as CatalogPayload) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(() => !catalog);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CatalogPayload;
      setCatalog(data);
      setError(null);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota issues on restricted mobile browsers
      }
    } catch (err) {
      if (!catalog) {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить каталог');
      }
    } finally {
      setLoading(false);
    }
  }, [catalog]);

  useEffect(() => {
    void loadCatalog();

    // Real-time SSE channel sync: updates catalog silently when @snpgroupp changes
    const eventSource = new EventSource('/api/stream');
    eventSource.addEventListener('catalog', () => {
      void loadCatalog();
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadCatalog();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      eventSource.close();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadCatalog]);

  return { catalog, loading, error, reloadSilently: loadCatalog };
}
