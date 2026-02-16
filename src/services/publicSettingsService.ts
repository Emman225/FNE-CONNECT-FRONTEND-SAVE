/**
 * Public Settings Service
 * Fetches public platform settings without authentication
 */

import api, { ApiResponse } from './api';

export interface StampDutyBracket {
  min: number;
  max: number | null; // null = Infinity
  duty: number;
}

export interface TaxSettings {
  tva_rate: number;
  apply_tva_by_default: boolean;
  airsi_rate: number;
  apply_airsi_by_default: boolean;
}

export interface CommissionPaymentMethod {
  id: string;
  name: string;
  icon: string;
  color: string;
  label: string;
  placeholder: string;
  enabled: boolean;
}

// Default tax settings (used as fallback)
export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  tva_rate: 18,
  apply_tva_by_default: true,
  airsi_rate: 1,
  apply_airsi_by_default: true
};

// Default stamp duty brackets (used as fallback)
export const DEFAULT_STAMP_DUTY_BRACKETS: StampDutyBracket[] = [
  { min: 0, max: 5000, duty: 0 },
  { min: 5001, max: 50000, duty: 200 },
  { min: 50001, max: 100000, duty: 500 },
  { min: 100001, max: 500000, duty: 1000 },
  { min: 500001, max: 1000000, duty: 2000 },
  { min: 1000001, max: null, duty: 5000 }
];

// Default commission payment methods (used as fallback)
export const DEFAULT_COMMISSION_PAYMENT_METHODS: CommissionPaymentMethod[] = [
  { id: 'wave', name: 'Wave', icon: 'smartphone', color: '#00D9B7', label: 'Numéro Wave', placeholder: '+225 XX XX XX XX', enabled: true },
  { id: 'orange_money', name: 'Orange Money', icon: 'smartphone', color: '#FF6600', label: 'Numéro Orange', placeholder: '+225 XX XX XX XX', enabled: true },
  { id: 'mtn_momo', name: 'MTN MoMo', icon: 'smartphone', color: '#FFCC00', label: 'Numéro MTN', placeholder: '+225 XX XX XX XX', enabled: true },
  { id: 'moov_money', name: 'Moov Money', icon: 'smartphone', color: '#0066CC', label: 'Numéro Moov', placeholder: '+225 XX XX XX XX', enabled: true },
  { id: 'card', name: 'Carte Bancaire', icon: 'credit-card', color: '#6366F1', label: 'Numéro de carte', placeholder: '1234 5678 9012 3456', enabled: true },
];

// Cache for stamp duty brackets
let cachedBrackets: StampDutyBracket[] | null = null;
let bracketsCacheTimestamp: number = 0;

// Cache for tax settings
let cachedTaxSettings: TaxSettings | null = null;
let taxCacheTimestamp: number = 0;

export interface CommissionSettings {
  default_commission_rate: number;
  minimum_commission: number;
  maximum_commission: number | null;
  commission_payment_required: boolean;
}

// Default commission settings (used as fallback)
export const DEFAULT_COMMISSION_SETTINGS: CommissionSettings = {
  default_commission_rate: 2.5,
  minimum_commission: 0,
  maximum_commission: null,
  commission_payment_required: true
};

// Cache for commission payment methods
let cachedPaymentMethods: CommissionPaymentMethod[] | null = null;
let paymentMethodsCacheTimestamp: number = 0;

// Cache for commission settings
let cachedCommissionSettings: CommissionSettings | null = null;
let commissionSettingsCacheTimestamp: number = 0;

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const publicSettingsService = {
  /**
   * Get stamp duty brackets from API or cache
   */
  getStampDutyBrackets: async (): Promise<StampDutyBracket[]> => {
    // Check if cache is still valid
    const now = Date.now();
    if (cachedBrackets && (now - bracketsCacheTimestamp) < CACHE_DURATION) {
      return cachedBrackets;
    }

    try {
      const response = await api.get<ApiResponse<StampDutyBracket[]>>('/settings/stamp-duty-brackets');
      if (response.data && Array.isArray(response.data)) {
        cachedBrackets = response.data;
        bracketsCacheTimestamp = now;
        return cachedBrackets;
      }
    } catch (error) {
      console.warn('Failed to fetch stamp duty brackets, using defaults:', error);
    }

    // Return defaults if API fails
    return DEFAULT_STAMP_DUTY_BRACKETS;
  },

  /**
   * Get tax settings from API or cache
   */
  getTaxSettings: async (): Promise<TaxSettings> => {
    // Check if cache is still valid
    const now = Date.now();
    if (cachedTaxSettings && (now - taxCacheTimestamp) < CACHE_DURATION) {
      return cachedTaxSettings;
    }

    try {
      const response = await api.get<ApiResponse<TaxSettings>>('/settings/tax-settings');
      if (response.data) {
        cachedTaxSettings = response.data;
        taxCacheTimestamp = now;
        return cachedTaxSettings;
      }
    } catch (error) {
      console.warn('Failed to fetch tax settings, using defaults:', error);
    }

    // Return defaults if API fails
    return DEFAULT_TAX_SETTINGS;
  },

  /**
   * Get commission payment methods from API or cache
   */
  getCommissionPaymentMethods: async (): Promise<CommissionPaymentMethod[]> => {
    // Check if cache is still valid
    const now = Date.now();
    if (cachedPaymentMethods && (now - paymentMethodsCacheTimestamp) < CACHE_DURATION) {
      return cachedPaymentMethods;
    }

    try {
      const response = await api.get<ApiResponse<CommissionPaymentMethod[]>>('/settings/commission-payment-methods');
      if (response.data && Array.isArray(response.data)) {
        cachedPaymentMethods = response.data;
        paymentMethodsCacheTimestamp = now;
        return cachedPaymentMethods;
      }
    } catch (error) {
      console.warn('Failed to fetch commission payment methods, using defaults:', error);
    }

    // Return defaults if API fails
    return DEFAULT_COMMISSION_PAYMENT_METHODS;
  },

  /**
   * Récupérer les paramètres de commission depuis l'API publique
   */
  getCommissionSettings: async (): Promise<CommissionSettings> => {
    const now = Date.now();
    if (cachedCommissionSettings && (now - commissionSettingsCacheTimestamp) < CACHE_DURATION) {
      return cachedCommissionSettings;
    }

    try {
      const response = await api.get<ApiResponse<CommissionSettings>>('/settings/commission');
      if (response.data) {
        cachedCommissionSettings = response.data;
        commissionSettingsCacheTimestamp = now;
        return cachedCommissionSettings;
      }
    } catch (error) {
      console.warn('Impossible de récupérer les paramètres de commission, utilisation des valeurs par défaut:', error);
    }

    return DEFAULT_COMMISSION_SETTINGS;
  },

  /**
   * Clear the cache
   */
  clearCache: () => {
    cachedBrackets = null;
    bracketsCacheTimestamp = 0;
    cachedTaxSettings = null;
    taxCacheTimestamp = 0;
    cachedPaymentMethods = null;
    paymentMethodsCacheTimestamp = 0;
    cachedCommissionSettings = null;
    commissionSettingsCacheTimestamp = 0;
  },

  /**
   * Calculate stamp duty for a given amount
   */
  calculateStampDuty: (amountTTC: number, brackets: StampDutyBracket[]): number => {
    for (const bracket of brackets) {
      const max = bracket.max ?? Infinity;
      if (amountTTC >= bracket.min && amountTTC <= max) {
        return bracket.duty;
      }
    }
    return 0;
  }
};

export default publicSettingsService;
