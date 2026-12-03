import { useState } from 'react';
export function useTheme() {
  const [dark, setDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );
  return { dark, toggle: () => setDark((value) => !value) };
}
