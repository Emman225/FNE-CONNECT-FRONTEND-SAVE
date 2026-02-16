/**
 * Vendor Admin Service
 * Gère la gestion des vendeurs par les administrateurs
 */

import api, { ApiResponse, PaginatedResponse } from './api';
import { VendorDocument } from './profileService';

export type VendorStatus = 'active' | 'pending' | 'suspended' | 'blocked';
export type KycStatus = 'pending' | 'incomplete' | 'approved' | 'rejected';

export interface Vendor {
  id: string;
  account_number: string;
  company_name: string;
  trade_name?: string;
  company_type: 'individual' | 'company';
  tax_id?: string;
  registration_number?: string;
  address?: string;
  city?: string;
  country?: string;
  status: VendorStatus;
  kyc_status: KycStatus;
  balance: number;
  commission_rate?: number;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
  establishments_count?: number;
  invoices_count?: number;
  total_revenue?: number;
  total_commissions?: number;
  created_at: string;
  updated_at: string;
}

export interface VendorFilters {
  status?: VendorStatus;
  kyc_status?: KycStatus;
  search?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export interface VendorStatistics {
  total_vendors: number;
  active_vendors: number;
  pending_vendors: number;
  suspended_vendors: number;
  rejected_vendors: number;
  kyc_pending: number;
  kyc_verified: number;
  total_balance: number;
  new_this_month: number;
}

const vendorAdminService = {
  /**
   * Récupérer la liste des vendeurs
   */
  getAll: async (filters: VendorFilters = {}): Promise<PaginatedResponse<Vendor>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Vendor> }>('/admin/vendors', filters);
    return response.data;
  },

  /**
   * Récupérer un vendeur par ID
   */
  getById: async (id: string): Promise<Vendor> => {
    const response = await api.get<ApiResponse<Vendor>>(`/admin/vendors/${id}`);
    return response.data!;
  },

  /**
   * Mettre à jour le statut d'un vendeur
   */
  updateStatus: async (id: string, status: VendorStatus, reason?: string): Promise<Vendor> => {
    const response = await api.put<ApiResponse<Vendor>>(`/admin/vendors/${id}/status`, { status, reason });
    return response.data!;
  },

  /**
   * Mettre à jour le statut KYC
   */
  updateKycStatus: async (id: string, kyc_status: KycStatus, reason?: string): Promise<Vendor> => {
    const response = await api.put<ApiResponse<Vendor>>(`/admin/vendors/${id}/kyc-status`, { kyc_status, reason });
    return response.data!;
  },

  /**
   * Mettre à jour les paramètres d'un vendeur
   */
  updateSettings: async (id: string, settings: Record<string, any>): Promise<void> => {
    await api.put(`/admin/vendors/${id}/settings`, settings);
  },

  /**
   * Récupérer les documents KYC d'un vendeur
   */
  getDocuments: async (id: string): Promise<VendorDocument[]> => {
    const response = await api.get<ApiResponse<VendorDocument[]>>(`/admin/vendors/${id}/documents`);
    return response.data || [];
  },

  /**
   * Vérifier un document KYC
   */
  verifyDocument: async (vendorId: string, documentId: string, status: 'verified' | 'rejected', reason?: string): Promise<VendorDocument> => {
    const response = await api.put<ApiResponse<VendorDocument>>(`/admin/vendors/${vendorId}/documents/${documentId}/verify`, {
      status,
      rejection_reason: reason,
    });
    return response.data!;
  },

  /**
   * Récupérer les statistiques des vendeurs
   */
  getStatistics: async (): Promise<VendorStatistics> => {
    const response = await api.get<ApiResponse<VendorStatistics>>('/admin/vendors/statistics');
    return response.data!;
  },

  /**
   * Supprimer un vendeur
   */
  delete: async (id: string): Promise<void> => {
    await api.delete(`/admin/vendors/${id}`);
  },

  /**
   * Créer un abonnement d'essai pour un vendeur
   */
  createTrialSubscription: async (id: string, days: number = 30): Promise<void> => {
    await api.post(`/admin/vendors/${id}/trial-subscription`, { days });
  },
};

export default vendorAdminService;
