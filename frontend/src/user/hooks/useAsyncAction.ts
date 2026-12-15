import { useCallback, useRef, useState } from 'react';
import { getErrorMessage } from '../services/api/apiClient';

// The ref closes the gap before React renders the disabled button.
export function useAsyncAction() {
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (action: () => Promise<unknown>, fallbackMessage: string) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await action();
      return true;
    } catch (failure) {
      setError(getErrorMessage(failure, fallbackMessage));
      return false;
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, []);

  const clearError = useCallback(() => setError(''), []);
  const isRunning = useCallback(() => inFlight.current, []);
  return { run, pending, error, clearError, isRunning };
}
