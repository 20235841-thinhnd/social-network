import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={label} title={label}>
      {isDark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
