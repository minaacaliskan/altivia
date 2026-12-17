import { useEffect, useState } from 'react';

/** Değer değişince `delay` ms sakinleşmesini bekler; yazarken her tuşta istek atılmasın diye. */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
