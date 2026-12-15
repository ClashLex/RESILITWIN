import React, { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';

const ThemeContext = createContext({ theme: 'dark', appearance: 'system', setAppearance: () => {}, toggleTheme: () => {} });

function readPreference() {
  try {
    const theme = localStorage.getItem('dt-theme');
    if (theme === 'light' || theme === 'dark') return theme;
  } catch {}
  return null;
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readPreference);
  const [systemTheme, setSystemTheme] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  );
  const theme = preference ?? systemTheme;

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (preference) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference]);

  function setAppearance(value) {
    const next = value === 'system' ? null : value;
    if (next === null) setSystemTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    setPreference(next);
    try {
      if (next) localStorage.setItem('dt-theme', next);
      else localStorage.removeItem('dt-theme');
    } catch {}
  }

  const toggleTheme = () => setAppearance(theme === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, appearance: preference ?? 'system', setAppearance, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
