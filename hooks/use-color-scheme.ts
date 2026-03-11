import { useSettings } from '@/contexts/settings-context';

/** Use app-wide theme from settings (light/dark). */
export function useColorScheme(): 'light' | 'dark' {
  const { theme } = useSettings();
  return theme;
}
