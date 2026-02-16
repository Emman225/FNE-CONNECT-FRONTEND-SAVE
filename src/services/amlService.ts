/**
 * AML Alert Service
 * Gère les alertes de conformité AML (Anti-Money Laundering)
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type AmlAlertType =
  | 'transaction_suspecte'
  | 'kyc_incomplete'
  | 'rapid_movement'
  | 'high_volume'
  | 'unusual_pattern'
  | 'threshold_exceeded'
  | 'blacklist_match'
  | 'pep_match';

export type AmlAlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AmlAlertStatus = 'pending' | 'reviewing' | 'reviewed' | 'escalated' | 'closed';

export type AmlAlertResolution = 'false_positive' | 'legitimate' | 'suspicious' | 'reported_centif';

export interface AmlAlert {
  id: string;
  vendor_id: string;
  reference: string;
  type: AmlAlertType;
  description: string;
  amount: number;
  severity: AmlAlertSeverity;
  status: AmlAlertStatus;
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  resolution?: AmlAlertResolution;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;

  // Relations
  vendor?: {
    id: string;
    company_name: string;
    account_number: string;
    user?: {
      name: string;
      email: string;
    };
  };
  reviewer?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AmlAlertFilters {
  status?: AmlAlertStatus;
  severity?: AmlAlertSeverity;
  type?: AmlAlertType;
  vendor_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export interface AmlAlertStatistics {
  total_alerts: number;
  pending_count: number;
  reviewed_count: number;
  high_severity_count: number;
  vendors_monitored: number;
  by_status: {
    status: AmlAlertStatus;
    count: number;
  }[];
  by_severity: {
    severity: AmlAlertSeverity;
    count: number;
  }[];
  by_type: {
    type: AmlAlertType;
    count: number;
  }[];
  by_resolution: {
    resolution: AmlAlertResolution;
    count: number;
  }[];
  monthly: {
    month: string;
    count: number;
  }[];
  recent_alerts: AmlAlert[];
}

export interface CreateAmlAlertData {
  vendor_id: string;
  type: AmlAlertType;
  description: string;
  amount?: number;
  severity: AmlAlertSeverity;
  metadata?: Record<string, unknown>;
}

export interface ReviewAmlAlertData {
  resolution: AmlAlertResolution;
  notes?: string;
}

export interface AmlSettings {
  aml_monitoring_enabled: boolean;
  daily_threshold: number;
  weekly_threshold: number;
  monthly_threshold: number;
  single_transaction_threshold: number;
  enabled?: boolean;
}

const amlService = {
  /**
   * Récupérer la liste des alertes AML
   */
  getAll: async (filters: AmlAlertFilters = {}): Promise<PaginatedResponse<AmlAlert>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<AmlAlert> }>('/admin/aml-alerts', filters);
    return response.data;
  },

  /**
   * Récupérer une alerte AML par ID
   */
  getById: async (id: string): Promise<AmlAlert> => {
    const response = await api.get<ApiResponse<AmlAlert>>(`/admin/aml-alerts/${id}`);
    return response.data!;
  },

  /**
   * Récupérer les statistiques AML
   */
  getStatistics: async (): Promise<AmlAlertStatistics> => {
    const response = await api.get<ApiResponse<AmlAlertStatistics>>('/admin/aml-alerts/statistics');
    return response.data!;
  },

  /**
   * Récupérer les paramètres AML (seuils)
   */
  getSettings: async (): Promise<AmlSettings> => {
    const response = await api.get<ApiResponse<AmlSettings>>('/admin/aml-alerts/settings');
    return response.data!;
  },

  /**
   * Créer une alerte AML manuelle
   */
  create: async (data: CreateAmlAlertData): Promise<AmlAlert> => {
    const response = await api.post<ApiResponse<AmlAlert>>('/admin/aml-alerts', data);
    return response.data!;
  },

  /**
   * Examiner une alerte AML
   */
  review: async (id: string, data: ReviewAmlAlertData): Promise<AmlAlert> => {
    const response = await api.post<ApiResponse<AmlAlert>>(`/admin/aml-alerts/${id}/review`, data);
    return response.data!;
  },

  /**
   * Escalader une alerte AML
   */
  escalate: async (id: string, notes?: string): Promise<AmlAlert> => {
    const response = await api.post<ApiResponse<AmlAlert>>(`/admin/aml-alerts/${id}/escalate`, { notes });
    return response.data!;
  },

  /**
   * Clôturer une alerte AML
   */
  close: async (id: string, notes?: string): Promise<AmlAlert> => {
    const response = await api.post<ApiResponse<AmlAlert>>(`/admin/aml-alerts/${id}/close`, { notes });
    return response.data!;
  },

  /**
   * Bloquer le compte vendeur associé à une alerte AML
   */
  blockVendor: async (id: string, notes: string): Promise<{ alert: AmlAlert; vendor: unknown }> => {
    const response = await api.post<ApiResponse<{ alert: AmlAlert; vendor: unknown }>>(`/admin/aml-alerts/${id}/block-vendor`, { notes });
    return response.data!;
  },

  /**
   * Générer un rapport CENTIF
   */
  generateCentifReport: async (params: {
    start_date: string;
    end_date: string;
    include_resolved?: boolean;
  }): Promise<{ url?: string; data?: Blob }> => {
    const response = await api.post<ApiResponse<{ url?: string }>>('/admin/aml-alerts/centif-report', params);
    return response.data || {};
  },

  // Helper functions
  getTypeLabel: (type: AmlAlertType): string => {
    const labels: Record<AmlAlertType, string> = {
      transaction_suspecte: 'Transaction Suspecte',
      kyc_incomplete: 'KYC Incomplet',
      rapid_movement: 'Mouvement Rapide',
      high_volume: 'Volume Élevé',
      unusual_pattern: 'Comportement Inhabituel',
      threshold_exceeded: 'Seuil Dépassé',
      blacklist_match: 'Correspondance Liste Noire',
      pep_match: 'Correspondance PEP',
    };
    return labels[type] || type;
  },

  getSeverityLabel: (severity: AmlAlertSeverity): string => {
    const labels: Record<AmlAlertSeverity, string> = {
      low: 'Faible',
      medium: 'Moyen',
      high: 'Élevé',
      critical: 'Critique',
    };
    return labels[severity] || severity;
  },

  getStatusLabel: (status: AmlAlertStatus): string => {
    const labels: Record<AmlAlertStatus, string> = {
      pending: 'En attente',
      reviewing: 'En cours d\'examen',
      reviewed: 'Examiné',
      escalated: 'Escaladé',
      closed: 'Clôturé',
    };
    return labels[status] || status;
  },

  getResolutionLabel: (resolution: AmlAlertResolution): string => {
    const labels: Record<AmlAlertResolution, string> = {
      false_positive: 'Faux Positif',
      legitimate: 'Légitime',
      suspicious: 'Suspect',
      reported_centif: 'Signalé CENTIF',
    };
    return labels[resolution] || resolution;
  },
};

export default amlService;
