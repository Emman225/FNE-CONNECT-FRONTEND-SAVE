import { useState, useEffect } from 'react';
import publicSettingsService, { StampDutyBracket, DEFAULT_STAMP_DUTY_BRACKETS } from '../services/publicSettingsService';

interface UseStampDutyBracketsResult {
  brackets: StampDutyBracket[];
  loading: boolean;
  error: Error | null;
  calculateDuty: (amountTTC: number) => number;
  refresh: () => void;
}

/**
 * Hook to load and use stamp duty brackets
 */
export function useStampDutyBrackets(): UseStampDutyBracketsResult {
  const [brackets, setBrackets] = useState<StampDutyBracket[]>(DEFAULT_STAMP_DUTY_BRACKETS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadBrackets = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await publicSettingsService.getStampDutyBrackets();
      setBrackets(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load stamp duty brackets'));
      // Keep using default brackets on error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrackets();
  }, []);

  const calculateDuty = (amountTTC: number): number => {
    return publicSettingsService.calculateStampDuty(amountTTC, brackets);
  };

  const refresh = () => {
    publicSettingsService.clearCache();
    loadBrackets();
  };

  return {
    brackets,
    loading,
    error,
    calculateDuty,
    refresh
  };
}

export default useStampDutyBrackets;
