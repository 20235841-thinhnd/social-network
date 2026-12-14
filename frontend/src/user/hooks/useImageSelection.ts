import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ImageSelectionError,
  selectImageFile,
  type ImageSelection,
} from '../services/media/images';

const initialSelection = (url?: string): ImageSelection =>
  url ? { kind: 'saved', url } : { kind: 'empty' };

export function useImageSelection(initialUrl?: string) {
  const [selection, setSelection] = useState<ImageSelection>(() => initialSelection(initialUrl));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const activeRead = useRef<AbortController>();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      activeRead.current?.abort();
    };
  }, []);

  const select = useCallback(async (file?: File): Promise<boolean> => {
    if (!file || inFlight.current || !mounted.current) return false;
    inFlight.current = true;
    setPending(true);
    setError('');
    const controller = new AbortController();
    activeRead.current = controller;
    try {
      const next = await selectImageFile(file, controller.signal);
      if (!mounted.current || controller.signal.aborted) return false;
      setSelection(next);
      return true;
    } catch (failure) {
      if (mounted.current && !controller.signal.aborted) {
        setError(
          failure instanceof ImageSelectionError
            ? failure.message
            : 'Could not read this image. Your previous selection is still here. Please try again.'
        );
      }
      return false;
    } finally {
      inFlight.current = false;
      activeRead.current = undefined;
      if (mounted.current) setPending(false);
    }
  }, []);

  const remove = useCallback(() => {
    if (inFlight.current || !mounted.current) return;
    setSelection({ kind: 'removed' });
    setError('');
  }, []);
  const reset = useCallback((url?: string) => {
    if (inFlight.current || !mounted.current) return;
    setSelection(initialSelection(url));
    setError('');
  }, []);
  const clearError = useCallback(() => setError(''), []);
  const isRunning = useCallback(() => inFlight.current, []);
  const previewUrl =
    selection.kind === 'local'
      ? selection.previewUrl
      : selection.kind === 'saved'
        ? selection.url
        : undefined;

  return { selection, previewUrl, pending, error, select, remove, reset, clearError, isRunning };
}
