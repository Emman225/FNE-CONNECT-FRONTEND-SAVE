/**
 * Payout Service
 * Gère les demandes de reversement (retrait) des vendeurs
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type PayoutStatus =
  | 'pending'
  | 'pending_finance'
  | 'pending_admin'
  | 'approved'
  | 'processing'
  | 'completed'
  | 'rejected_finance'
  | 'rejected_admin'
  | 'cancelled';

export type PayoutMethod = 'wave' | 'orange_money' | 'mtn_momo' | 'moov_money' | 'bank_transfer';

export interface PayoutValidation {
  role: string;
  user_id: string;
  user_name: string;
  action: 'approved' | 'rejected';
  timestamp: string;
  comments?: string;
  reason?: string;
}

export interface Payout {
  id: string;
  reference: string;
  vendor_id: string;

  // Vendor info
  vendor?: {
    id: string;
    account_number: string;
    company_name: string;
    user?: {
      name: string;
      email: string;
    };
  };

  // Invoice info (optional - linked invoice)
  invoice_id?: string;
  invoice?: {
    id: string;
    invoice_number: string;
  };

  // Amounts
  gross_amount: number;
  commission_amount: number;
  net_amount: number;

  // Method
  method: PayoutMethod;
  account_info: string;

  // Status
  status: PayoutStatus;

  // Validation workflow
  finance_validation?: PayoutValidation;
  admin_validation?: PayoutValidation;

  // Timestamps
  processed_at?: string;
  completed_at?: string;

  // Meta
  vendor_notes?: string;
  admin_notes?: string;
  vendor_balance_after?: number;
  created_at: string;
  updated_at: string;
}

export interface PayoutFilters {
  status?: PayoutStatus;
  method?: PayoutMethod;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface PayoutCreateData {
  amount: number;
  method: PayoutMethod;
  account_number: string;
  account_holder_name?: string;
  bank_name?: string;
  notes?: string;
}

export interface PayoutStatistics {
  total_payouts: number;
  total_amount: number;
  pending_count: number;
  pending_amount: number;
  completed_count: number;
  completed_amount: number;
  rejected_count: number;
  by_status: {
    status: PayoutStatus;
    count: number;
    amount: number;
  }[];
  by_method: {
    method: PayoutMethod;
    count: number;
    amount: number;
  }[];
}

const payoutService = {
  // ========== VENDOR ENDPOINTS ==========

  /**
   * Récupérer la liste des demandes de reversement
   */
  getAll: async (filters: PayoutFilters = {}): Promise<PaginatedResponse<Payout>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Payout> }>('/vendor/payouts', filters);
    return response.data;
  },

  /**
   * Récupérer une demande par ID
   */
  getById: async (id: string): Promise<Payout> => {
    const response = await api.get<ApiResponse<Payout>>(`/vendor/payouts/${id}`);
    return response.data!;
  },

  /**
   * Créer une demande de reversement
   */
  create: async (data: PayoutCreateData): Promise<Payout> => {
    const response = await api.post<ApiResponse<Payout>>('/vendor/payouts', data);
    return response.data!;
  },

  /**
   * Annuler une demande de reversement
   */
  cancel: async (id: string): Promise<Payout> => {
    const response = await api.post<ApiResponse<Payout>>(`/vendor/payouts/${id}/cancel`);
    return response.data!;
  },

  /**
   * Récupérer les statistiques des reversements
   */
  getStatistics: async (): Promise<PayoutStatistics> => {
    const response = await api.get<ApiResponse<PayoutStatistics>>('/vendor/payouts-statistics');
    return response.data!;
  },

  /**
   * [Vendor] Télécharger le reçu de reversement en PDF
   */
  vendorDownloadReceipt: async (id: string, reference: string): Promise<void> => {
    await api.download(`/vendor/payouts/${id}/receipt/download`, `Recu_Reversement_${reference}.pdf`);
  },

  /**
   * [Vendor] Ouvrir le reçu PDF dans un nouvel onglet (pour impression)
   */
  vendorOpenReceiptPdf: async (id: string): Promise<void> => {
    await api.openPdf(`/vendor/payouts/${id}/receipt/stream`);
  },

  // ========== ADMIN ENDPOINTS ==========

  /**
   * [Admin] Récupérer toutes les demandes de reversement
   */
  adminGetAll: async (filters: PayoutFilters & { vendor_id?: string } = {}): Promise<PaginatedResponse<Payout>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Payout> }>('/admin/payouts', filters);
    return response.data;
  },

  /**
   * [Admin] Récupérer une demande par ID
   */
  adminGetById: async (id: string): Promise<Payout> => {
    const response = await api.get<ApiResponse<Payout>>(`/admin/payouts/${id}`);
    return response.data!;
  },

  /**
   * [Admin] Récupérer les demandes en attente de validation finance
   */
  getPendingFinance: async (): Promise<Payout[]> => {
    const response = await api.get<ApiResponse<Payout[]>>('/admin/payouts/pending-finance');
    return response.data || [];
  },

  /**
   * [Admin] Récupérer les demandes en attente de validation admin
   */
  getPendingAdmin: async (): Promise<Payout[]> => {
    const response = await api.get<ApiResponse<Payout[]>>('/admin/payouts/pending-admin');
    return response.data || [];
  },

  /**
   * [Finance] Valider/Rejeter une demande (niveau finance)
   */
  financeValidation: async (id: string, action: 'approve' | 'reject', comments?: string, reason?: string): Promise<Payout> => {
    const response = await api.post<ApiResponse<Payout>>(`/admin/payouts/${id}/finance-validation`, {
      action,
      notes: reason || comments, // Backend uses 'notes' for both
    });
    return response.data!;
  },

  /**
   * [Admin] Valider/Rejeter une demande (niveau admin)
   */
  adminValidation: async (id: string, action: 'approve' | 'reject', comments?: string, reason?: string): Promise<Payout> => {
    const response = await api.post<ApiResponse<Payout>>(`/admin/payouts/${id}/admin-validation`, {
      action,
      notes: reason || comments, // Backend uses 'notes' for both
    });
    return response.data!;
  },

  /**
   * [Admin] Marquer comme traité
   */
  markProcessed: async (id: string, notes?: string): Promise<Payout> => {
    const response = await api.post<ApiResponse<Payout>>(`/admin/payouts/${id}/mark-processed`, { notes });
    return response.data!;
  },

  /**
   * [Admin] Statistiques globales
   */
  adminGetStatistics: async (): Promise<PayoutStatistics> => {
    const response = await api.get<ApiResponse<PayoutStatistics>>('/admin/payouts/statistics');
    return response.data!;
  },

  // ========== PAYOUT RECEIPT (PDF & EMAIL) ==========

  /**
   * [Admin] Télécharger le reçu de reversement en PDF
   */
  downloadReceipt: async (id: string, reference: string): Promise<void> => {
    await api.download(`/admin/payouts/${id}/receipt/download`, `Recu_Reversement_${reference}.pdf`);
  },

  /**
   * [Admin] Ouvrir le reçu PDF dans un nouvel onglet (pour impression)
   */
  openReceiptPdf: async (id: string): Promise<void> => {
    await api.openPdf(`/admin/payouts/${id}/receipt/stream`);
  },

  /**
   * [Admin] Envoyer le reçu de reversement par email au vendeur
   */
  sendReceiptEmail: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.post<ApiResponse<{ success: boolean; message: string }>>(`/admin/payouts/${id}/receipt/send-email`);
    return response.data || { success: true, message: 'Email envoyé' };
  },
};

export default payoutService;
