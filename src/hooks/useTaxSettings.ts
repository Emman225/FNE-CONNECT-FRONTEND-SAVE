import { useState, useEffect } from 'react';
import publicSettingsService, { TaxSettings, DEFAULT_TAX_SETTINGS } from '../services/publicSettingsService';

interface UseTaxSettingsResult {
  settings: TaxSettings;
  loading: boolean;
  error: Error | null;
  refresh: () => void;
}

/**
 * Hook to load and use tax settings (TVA, AIRSI rates)
 */
export function useTaxSettings(): UseTaxSettingsResult {
  const [settings, setSettings] = useState<TaxSettings>(DEFAULT_TAX_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await publicSettingsService.getTaxSettings();
      setSettings(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load tax settings'));
      // Keep using default settings on error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const refresh = () => {
    publicSettingsService.clearCache();
    loadSettings();
  };

  return {
    settings,
    loading,
    error,
    refresh
  };
}

export default useTaxSettings;
