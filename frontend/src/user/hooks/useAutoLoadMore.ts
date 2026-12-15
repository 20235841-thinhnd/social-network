import { useEffect, useRef } from 'react';

interface AutoLoadOptions {
  ready: boolean;
  enabled: boolean;
  busy: boolean;
  hasError: boolean;
  progress: number;
  loadMore: () => Promise<void>;
}

export function useAutoLoadMore(options: AutoLoadOptions) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    if (
      observerRef.current ||
      !options.ready ||
      !options.enabled ||
      options.busy ||
      options.hasError
    )
      return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver !== 'function') return;
    let visible = false;
    let consumed = false;
    let lastRequestedProgress: number | undefined;
    const observer = new IntersectionObserver(
      entries => {
        if (observerRef.current !== observer) return;
        const entry = entries.filter(item => item.target === sentinel).at(-1);
        if (!entry) return;
        const current = latest.current;
        if (!entry.isIntersecting) {
          visible = false;
          // Rearm on a real exit, including an exit during an in-flight request.
          // A later idle reentry can then load once, even after a same-size refresh.
          consumed = false;
          lastRequestedProgress = undefined;
          return;
        }
        const entering = !visible;
        visible = true;
        if (
          !entering ||
          consumed ||
          !current.enabled ||
          current.busy ||
          current.hasError ||
          lastRequestedProgress === current.progress
        )
          return;
        consumed = true;
        lastRequestedProgress = current.progress;
        void current.loadMore();
      },
      { rootMargin: '160px 0px', threshold: 0 }
    );
    observerRef.current = observer;
    observer.observe(sentinel);
  }, [options.ready, options.enabled, options.busy, options.hasError]);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, []);

  return sentinelRef;
}
