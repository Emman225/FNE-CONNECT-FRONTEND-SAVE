/**
 * Commission Service
 * Gère les commissions sur les factures
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type CommissionStatus = 'pending' | 'paid' | 'overdue';

export interface Commission {
  id: string;
  invoice_id: string;
  vendor_id: string;

  // Invoice reference
  invoice?: {
    id: string;
    invoice_number: string;
    total_ttc: number;
    client?: {
      id: string;
      name: string;
    };
  };

  // Commission details
  rate: number;
  amount: number;
  status: CommissionStatus;

  // Payment info
  payment_method?: string;
  payment_reference?: string;
  paid_at?: string;

  // Meta
  due_date?: string;
  created_at: string;
  updated_at: string;
}

export interface CommissionFilters {
  status?: CommissionStatus;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface CommissionStatistics {
  total_commissions: number;
  total_paid: number;
  total_pending: number;
  total_overdue: number;
  average_rate: number;
  by_month: {
    month: string;
    amount: number;
    count: number;
  }[];
}

const commissionService = {
  /**
   * Récupérer la liste des commissions
   */
  getAll: async (filters: CommissionFilters = {}): Promise<PaginatedResponse<Commission>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Commission> }>('/vendor/commissions', filters);
    return response.data;
  },

  /**
   * Récupérer une commission par ID
   */
  getById: async (id: string): Promise<Commission> => {
    const response = await api.get<ApiResponse<Commission>>(`/vendor/commissions/${id}`);
    return response.data!;
  },

  /**
   * Récupérer les statistiques des commissions
   */
  getStatistics: async (): Promise<CommissionStatistics> => {
    const response = await api.get<ApiResponse<CommissionStatistics>>('/vendor/commissions-statistics');
    return response.data!;
  },

  // ==========================================
  // Admin Methods
  // ==========================================

  /**
   * Récupérer toutes les commissions (Admin)
   */
  adminGetAll: async (filters: CommissionFilters & { vendor_id?: string } = {}): Promise<PaginatedResponse<Commission>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Commission> }>('/admin/commissions', filters);
    return response.data;
  },

  /**
   * Récupérer une commission par ID (Admin)
   */
  adminGetById: async (id: string): Promise<Commission> => {
    const response = await api.get<ApiResponse<Commission>>(`/admin/commissions/${id}`);
    return response.data!;
  },

  /**
   * Récupérer les statistiques des commissions (Admin)
   */
  adminGetStatistics: async (): Promise<CommissionStatistics> => {
    const response = await api.get<ApiResponse<CommissionStatistics>>('/admin/commissions/statistics');
    return response.data!;
  },
};

export default commissionService;
