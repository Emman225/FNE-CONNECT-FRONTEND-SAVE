/**
 * Settings Admin Service
 * Gère les paramètres globaux de la plateforme
 */

import api, { ApiResponse } from './api';

export interface Setting {
  id: string;
  key: string;
  value: any;
  type: 'string' | 'number' | 'boolean' | 'json';
  group: string;
  description?: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommissionSettings {
  default_commission_rate: number;
  minimum_commission: number;
  maximum_commission: number | null;
  commission_payment_required: boolean;
}

export interface FneSettings {
  api_url: string;
  api_enabled: boolean;
  auto_certify: boolean;
  retry_on_failure: boolean;
  max_retries: number;
}

export interface PlatformSettings {
  platform_name: string;
  platform_email: string;
  platform_phone: string;
  support_email: string;
  currency: string;
  timezone: string;
  date_format: string;
  maintenance_mode: boolean;
}

const settingsAdminService = {
  /**
   * Récupérer tous les paramètres
   */
  getAll: async (): Promise<Setting[]> => {
    const response = await api.get<ApiResponse<Setting[]>>('/admin/settings');
    return response.data || [];
  },

  /**
   * Récupérer un paramètre par clé
   */
  getByKey: async (key: string): Promise<Setting> => {
    const response = await api.get<ApiResponse<Setting>>(`/admin/settings/${key}`);
    return response.data!;
  },

  /**
   * Créer ou mettre à jour un paramètre
   */
  set: async (key: string, value: any, type?: string, group?: string): Promise<Setting> => {
    const response = await api.post<ApiResponse<Setting>>('/admin/settings', { key, value, type, group });
    return response.data!;
  },

  /**
   * Récupérer les paramètres de commission
   */
  getCommissionSettings: async (): Promise<CommissionSettings> => {
    const response = await api.get<ApiResponse<CommissionSettings>>('/admin/settings/commission');
    return response.data!;
  },

  /**
   * Mettre à jour les paramètres de commission
   */
  updateCommissionSettings: async (data: Partial<CommissionSettings>): Promise<CommissionSettings> => {
    const response = await api.put<ApiResponse<CommissionSettings>>('/admin/settings/commission', data);
    return response.data!;
  },

  /**
   * Récupérer les paramètres FNE
   */
  getFneSettings: async (): Promise<FneSettings> => {
    const response = await api.get<ApiResponse<FneSettings>>('/admin/settings/fne');
    return response.data!;
  },

  /**
   * Mise à jour en bloc
   */
  bulkUpdate: async (settings: Record<string, any>): Promise<void> => {
    await api.post('/admin/settings/bulk', { settings });
  },

  /**
   * Vider le cache
   */
  clearCache: async (): Promise<void> => {
    await api.post('/admin/settings/clear-cache');
  },
};

export default settingsAdminService;
