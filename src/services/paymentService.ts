/**
 * Payment Service
 * Gère les paiements reçus sur les factures
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type PaymentMethod = 'wave' | 'orange_money' | 'mtn_momo' | 'moov_money' | 'bank_transfer' | 'cash' | 'check' | 'cinetpay';
export type PaymentStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface Payment {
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
      phone?: string;
    };
  };

  // Payment details
  amount: number;
  method: PaymentMethod;
  account_number?: string;
  transaction_ref?: string;

  // Status
  status: PaymentStatus;

  // Timestamps
  paid_at?: string;
  confirmed_at?: string;
  confirmed_by?: string;
  rejected_at?: string;
  rejected_by?: string;
  rejection_reason?: string;

  // Meta
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentFilters {
  status?: PaymentStatus;
  method?: PaymentMethod;
  invoice_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface PaymentCreateData {
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  account_number?: string;
  transaction_ref?: string;
  paid_at?: string;
  notes?: string;
}

export interface AdminPaymentCreateData {
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  payer_name?: string;
  payer_phone?: string;
  transaction_ref?: string;
  notes?: string;
  auto_confirm?: boolean;
}

export interface PaymentStatistics {
  total_received: number;
  total_pending: number;
  total_confirmed: number;
  total_rejected: number;
  by_method: {
    method: PaymentMethod;
    count: number;
    amount: number;
  }[];
  by_status: {
    status: PaymentStatus;
    count: number;
    amount: number;
  }[];
  recent_payments: Payment[];
}

const paymentService = {
  /**
   * Récupérer la liste des paiements (Vendor)
   */
  getAll: async (filters: PaymentFilters = {}): Promise<PaginatedResponse<Payment>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Payment> }>('/vendor/payments', filters);
    return response.data;
  },

  /**
   * Récupérer un paiement par ID (Vendor)
   */
  getById: async (id: string): Promise<Payment> => {
    const response = await api.get<ApiResponse<Payment>>(`/vendor/payments/${id}`);
    return response.data!;
  },

  // ========== ADMIN METHODS ==========

  /**
   * Récupérer la liste des paiements (Admin)
   */
  adminGetAll: async (filters: PaymentFilters = {}): Promise<PaginatedResponse<Payment>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Payment> }>('/admin/payments', filters);
    return response.data;
  },

  /**
   * Récupérer un paiement par ID (Admin)
   */
  adminGetById: async (id: string): Promise<Payment> => {
    const response = await api.get<ApiResponse<Payment>>(`/admin/payments/${id}`);
    return response.data!;
  },

  /**
   * Récupérer les statistiques des paiements (Admin)
   */
  adminGetStatistics: async (): Promise<PaymentStatistics> => {
    const response = await api.get<ApiResponse<PaymentStatistics>>('/admin/payments-statistics');
    return response.data!;
  },

  /**
   * Enregistrer un paiement reçu d'un client (Admin)
   * Utilisé quand un client paie hors ligne et l'admin doit l'enregistrer
   */
  adminCreate: async (data: AdminPaymentCreateData): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>('/admin/payments', data);
    return response.data!;
  },

  /**
   * Confirmer un paiement en attente (Admin)
   */
  adminConfirm: async (id: string, notes?: string): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>(`/admin/payments/${id}/confirm`, { notes });
    return response.data!;
  },

  /**
   * Rejeter un paiement (Admin)
   */
  adminReject: async (id: string, reason: string): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>(`/admin/payments/${id}/reject`, { reason });
    return response.data!;
  },

  /**
   * Enregistrer un paiement manuel
   */
  create: async (data: PaymentCreateData): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>('/vendor/payments', data);
    return response.data!;
  },

  /**
   * Confirmer un paiement
   */
  confirm: async (id: string, notes?: string): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>(`/vendor/payments/${id}/confirm`, { notes });
    return response.data!;
  },

  /**
   * Rejeter un paiement
   */
  reject: async (id: string, reason: string): Promise<Payment> => {
    const response = await api.post<ApiResponse<Payment>>(`/vendor/payments/${id}/reject`, { reason });
    return response.data!;
  },

  /**
   * Récupérer les statistiques des paiements
   */
  getStatistics: async (): Promise<PaymentStatistics> => {
    const response = await api.get<ApiResponse<PaymentStatistics>>('/vendor/payments-statistics');
    return response.data!;
  },

  // ========== PUBLIC PAYMENT (Client side) ==========

  /**
   * Récupérer une facture par token de paiement
   */
  getInvoiceByToken: async (token: string): Promise<any> => {
    const response = await api.get<ApiResponse<any>>(`/pay/${token}`, {}, false);
    return response.data!;
  },

  /**
   * Initier un paiement (côté client)
   */
  initiatePayment: async (token: string, method: PaymentMethod, account_number?: string): Promise<any> => {
    const response = await api.post<ApiResponse<any>>(`/pay/${token}/initiate`, { method, account_number }, false);
    return response.data!;
  },

  /**
   * Vérifier le statut d'un paiement
   */
  checkPaymentStatus: async (paymentId: string): Promise<{ status: string; message: string }> => {
    const response = await api.get<ApiResponse<{ status: string; message: string }>>(`/pay/status/${paymentId}`, {}, false);
    return response.data!;
  },

  /**
   * Télécharger la facture (côté client)
   */
  downloadInvoice: async (token: string): Promise<void> => {
    await api.download(`/pay/${token}/download`, `facture.pdf`);
  },
};

export default paymentService;
