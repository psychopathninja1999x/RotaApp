import { useSettings } from '@/contexts/settings-context';

/** Use app-wide theme from settings (light/dark) on web. */
export function useColorScheme(): 'light' | 'dark' {
  const { theme } = useSettings();
  return theme;
}
