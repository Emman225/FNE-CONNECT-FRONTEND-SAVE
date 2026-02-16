import { useState, useEffect } from 'react';
import profileService from '../services/profileService';
import publicSettingsService from '../services/publicSettingsService';

interface UseVendorCommissionResult {
  commissionRate: number;
  loading: boolean;
  error: Error | null;
  refresh: () => void;
}

/**
 * Hook pour récupérer le taux de commission du vendeur
 * Priorité :
 *   1. Taux spécifique du vendeur (profil vendeur) — stocké en décimal (ex: 0.15 pour 15%)
 *   2. Taux par défaut de la plateforme (admin config) — stocké en pourcentage (ex: 15 pour 15%)
 */
export function useVendorCommission(): UseVendorCommissionResult {
  const [commissionRate, setCommissionRate] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadCommissionRate = async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Taux spécifique du vendeur depuis son profil
      const profile = await profileService.getProfile();

      if (profile.vendor?.commission_rate !== undefined
          && profile.vendor.commission_rate !== null
          && profile.vendor.commission_rate > 0) {
        // commission_rate est déjà stocké en décimal (ex: 0.15 pour 15%)
        setCommissionRate(profile.vendor.commission_rate);
        return;
      }

      // 2. Taux par défaut configuré par l'admin (endpoint public /settings/commission)
      const commissionSettings = await publicSettingsService.getCommissionSettings();
      if (commissionSettings.default_commission_rate !== undefined
          && commissionSettings.default_commission_rate > 0) {
        // default_commission_rate est stocké en pourcentage (ex: 15 pour 15%)
        const rate = commissionSettings.default_commission_rate / 100;
        setCommissionRate(rate);
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Échec du chargement du taux de commission'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommissionRate();
  }, []);

  const refresh = () => {
    loadCommissionRate();
  };

  return {
    commissionRate,
    loading,
    error,
    refresh
  };
}

export default useVendorCommission;
