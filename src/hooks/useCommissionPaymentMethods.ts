import { useState, useEffect } from 'react';
import publicSettingsService, { CommissionPaymentMethod, DEFAULT_COMMISSION_PAYMENT_METHODS } from '../services/publicSettingsService';

interface UseCommissionPaymentMethodsResult {
  methods: CommissionPaymentMethod[];
  loading: boolean;
  error: Error | null;
  refresh: () => void;
}

/**
 * Hook to load commission payment methods from API
 */
export function useCommissionPaymentMethods(): UseCommissionPaymentMethodsResult {
  const [methods, setMethods] = useState<CommissionPaymentMethod[]>(DEFAULT_COMMISSION_PAYMENT_METHODS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadMethods = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await publicSettingsService.getCommissionPaymentMethods();
      setMethods(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load payment methods'));
      // Keep using default methods on error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMethods();
  }, []);

  const refresh = () => {
    publicSettingsService.clearCache();
    loadMethods();
  };

  return {
    methods,
    loading,
    error,
    refresh
  };
}

export default useCommissionPaymentMethods;
