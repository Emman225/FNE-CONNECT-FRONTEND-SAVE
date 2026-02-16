/**
 * Invoice Service
 * Gère les factures, devis et proformas
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type InvoiceType = 'invoice' | 'quote' | 'proforma';
export type InvoiceStatus = 'draft' | 'pending' | 'sent' | 'paid' | 'partial' | 'overdue' | 'cancelled' | 'converted';

export interface InvoiceItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount?: number;
  discount_type?: 'percentage' | 'fixed';
  tax_rate?: number;
  total: number;
}

export interface InvoiceCustomTax {
  id?: string;
  name: string;
  rate: number;
  amount: number;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  method: string;
  transaction_ref?: string;
  status: 'pending' | 'confirmed' | 'rejected';
  paid_at?: string;
  confirmed_at?: string;
  notes?: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  type: InvoiceType;
  status: InvoiceStatus;

  // Client info
  client_id?: string;
  client?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    tax_id?: string;
  };

  // Vendor info
  vendor_id: string;
  vendor?: {
    id: string;
    account_number: string;
    company_name: string;
  };

  // Establishment
  establishment_id?: string;
  establishment?: {
    id: string;
    name: string;
    address?: string;
  };

  // Dates
  issue_date: string;
  due_date?: string;
  valid_until?: string;

  // Items
  items: InvoiceItem[];
  custom_taxes?: InvoiceCustomTax[];

  // Amounts
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_ttc: number;

  // Payment info
  paid_amount: number;
  remaining_amount: number;
  payments?: InvoicePayment[];

  // FNE info
  fne_number?: string;
  fne_qr_code?: string;
  fne_status?: 'pending' | 'certified' | 'failed';
  fne_certified_at?: string;

  // Commission
  commission_rate?: number;
  commission_amount?: number;
  commission_status?: 'pending' | 'paid';
  commission_paid_at?: string;

  // Meta
  payment_link?: string;
  payment_token?: string;
  notes?: string;
  terms?: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceFilters {
  type?: InvoiceType;
  status?: string;
  payment_status?: 'unpaid' | 'partial' | 'paid' | 'overdue';
  fne_certified?: boolean;
  client_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface InvoiceCreateData {
  type: InvoiceType;
  client_id?: string;
  client?: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    tax_id?: string;
  };
  establishment_id?: string;
  issue_date: string;
  due_date?: string;
  valid_until?: string;
  items: InvoiceItem[];
  custom_taxes?: InvoiceCustomTax[];
  discount_amount?: number;
  notes?: string;
  terms?: string;
}

export interface InvoiceStatistics {
  total_count: number;
  total_amount: number;
  by_status: {
    status: InvoiceStatus;
    count: number;
    amount: number;
  }[];
  by_type: {
    type: InvoiceType;
    count: number;
    amount: number;
  }[];
  overdue_count: number;
  overdue_amount: number;
  paid_this_month: number;
  pending_commissions: number;
}

const invoiceService = {
  /**
   * Récupérer la liste des factures/devis/proformas
   */
  getAll: async (filters: InvoiceFilters = {}): Promise<PaginatedResponse<Invoice>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Invoice> }>('/vendor/invoices', filters);
    return response.data;
  },

  /**
   * Récupérer une facture par ID
   */
  getById: async (id: string): Promise<Invoice> => {
    const response = await api.get<ApiResponse<Invoice>>(`/vendor/invoices/${id}`);
    return response.data!;
  },

  /**
   * Créer une nouvelle facture/devis/proforma
   * Supports file uploads for purchase_order_file and delivery_note_file
   */
  create: async (data: InvoiceCreateData & { purchaseOrderFile?: File; deliveryNoteFile?: File }): Promise<Invoice> => {
    // Check if we have files to upload
    const hasFiles = data.purchaseOrderFile || data.deliveryNoteFile;

    if (hasFiles) {
      // Use FormData for file uploads
      const formData = new FormData();

      // Add all data fields
      Object.entries(data).forEach(([key, value]) => {
        if (key === 'purchaseOrderFile' && value instanceof File) {
          formData.append('purchase_order_file', value);
        } else if (key === 'deliveryNoteFile' && value instanceof File) {
          formData.append('delivery_note_file', value);
        } else if (key === 'items' && Array.isArray(value)) {
          // Items array needs special handling
          value.forEach((item, index) => {
            Object.entries(item).forEach(([itemKey, itemValue]) => {
              formData.append(`items[${index}][${itemKey}]`, String(itemValue ?? ''));
            });
          });
        } else if (key === 'additional_taxes' && Array.isArray(value)) {
          value.forEach((tax, index) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`additional_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (key === 'total_taxes' && Array.isArray(value)) {
          value.forEach((tax, index) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`total_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (value !== undefined && value !== null && !(value instanceof File)) {
          // Handle booleans properly for FormData (Laravel expects "1" or "0")
          if (typeof value === 'boolean') {
            formData.append(key, value ? '1' : '0');
          } else {
            formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
          }
        }
      });

      const response = await api.upload<ApiResponse<Invoice>>('/vendor/invoices', formData);
      return response.data!;
    }

    // No files, use regular JSON POST
    const response = await api.post<ApiResponse<Invoice>>('/vendor/invoices', data);
    return response.data!;
  },

  /**
   * Mettre à jour une facture
   */
  update: async (id: string, data: Partial<InvoiceCreateData> & { purchaseOrderFile?: File | string; deliveryNoteFile?: File | string }): Promise<Invoice> => {
    const hasNewFiles = data.purchaseOrderFile instanceof File || data.deliveryNoteFile instanceof File;

    if (hasNewFiles) {
      // Use FormData with _method spoofing for Laravel PUT with file uploads
      const formData = new FormData();
      formData.append('_method', 'PUT');

      Object.entries(data).forEach(([key, value]) => {
        if (key === 'purchaseOrderFile' && value instanceof File) {
          formData.append('purchase_order_file', value);
        } else if (key === 'deliveryNoteFile' && value instanceof File) {
          formData.append('delivery_note_file', value);
        } else if (key === 'purchaseOrderFile' || key === 'deliveryNoteFile') {
          // Skip string file paths - backend keeps existing files
        } else if (key === 'items' && Array.isArray(value)) {
          value.forEach((item: any, index: number) => {
            Object.entries(item).forEach(([itemKey, itemValue]) => {
              formData.append(`items[${index}][${itemKey}]`, String(itemValue ?? ''));
            });
          });
        } else if (key === 'additional_taxes' && Array.isArray(value)) {
          value.forEach((tax: any, index: number) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`additional_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (key === 'total_taxes' && Array.isArray(value)) {
          value.forEach((tax: any, index: number) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`total_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (value !== undefined && value !== null && !(value instanceof File)) {
          if (typeof value === 'boolean') {
            formData.append(key, value ? '1' : '0');
          } else {
            formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
          }
        }
      });

      const response = await api.upload<ApiResponse<Invoice>>(`/vendor/invoices/${id}`, formData);
      return response.data!;
    }

    // No new files, use regular JSON PUT
    const response = await api.put<ApiResponse<Invoice>>(`/vendor/invoices/${id}`, data);
    return response.data!;
  },

  /**
   * Supprimer une facture (brouillon uniquement)
   */
  delete: async (id: string): Promise<void> => {
    await api.delete(`/vendor/invoices/${id}`);
  },

  /**
   * Envoyer un document au client par email (avec PDF optionnel généré côté frontend)
   */
  send: async (id: string, method: 'email' | 'sms' | 'whatsapp' = 'email', recipientEmail?: string, pdfBlob?: Blob): Promise<Invoice> => {
    if (pdfBlob) {
      const formData = new FormData();
      formData.append('method', method);
      if (recipientEmail) formData.append('recipient_email', recipientEmail);
      formData.append('pdf_file', pdfBlob, 'document.pdf');
      const response = await api.upload<ApiResponse<Invoice>>(`/vendor/invoices/${id}/send`, formData);
      return response.data!;
    }
    const response = await api.post<ApiResponse<Invoice>>(`/vendor/invoices/${id}/send`, { method, recipient_email: recipientEmail });
    return response.data!;
  },

  /**
   * Générer un lien de paiement
   */
  generatePaymentLink: async (id: string): Promise<{ link: string; token: string }> => {
    const response = await api.post<ApiResponse<{ link: string; token: string }>>(`/vendor/invoices/${id}/generate-payment-link`);
    return response.data!;
  },

  /**
   * Payer la commission d'une facture
   */
  payCommission: async (id: string, method: string, account_info?: string): Promise<Invoice> => {
    const response = await api.post<ApiResponse<Invoice>>(`/vendor/invoices/${id}/pay-commission`, { method, account_info });
    return response.data!;
  },

  /**
   * Finaliser un brouillon en payant la commission
   */
  finalize: async (id: string, commissionPayment: {
    payment_method: string;
    transaction_ref: string;
  }): Promise<Invoice> => {
    const response = await api.post<ApiResponse<Invoice>>(`/vendor/invoices/${id}/finalize`, {
      commission_payment_method: commissionPayment.payment_method,
      commission_transaction_ref: commissionPayment.transaction_ref,
    });
    return response.data!;
  },

  /**
   * Traiter le paiement d'une facture (met à jour le statut à paid_verifying)
   */
  processPayment: async (id: string, method: string, account_info?: string): Promise<Invoice> => {
    const response = await api.post<ApiResponse<Invoice>>(`/vendor/invoices/${id}/process-payment`, { method, account_info });
    return response.data!;
  },

  /**
   * Annuler une facture
   */
  cancel: async (id: string, reason?: string): Promise<Invoice> => {
    const response = await api.post<ApiResponse<Invoice>>(`/vendor/invoices/${id}/cancel`, { reason });
    return response.data!;
  },

  /**
   * Convertir un document (Devis → Proforma, Devis → Facture, Proforma → Facture)
   */
  convert: async (id: string, targetType: 'proforma' | 'invoice', commissionPayment?: {
    payment_method: string;
    transaction_ref: string;
  }): Promise<{ new_document: Invoice; source_document: Invoice }> => {
    const payload: Record<string, unknown> = { target_type: targetType };
    if (targetType === 'invoice' && commissionPayment) {
      payload.commission_payment_method = commissionPayment.payment_method;
      payload.commission_transaction_ref = commissionPayment.transaction_ref;
    }
    const response = await api.post<ApiResponse<{ new_document: Invoice; source_document: Invoice }>>(`/vendor/invoices/${id}/convert`, payload);
    return response.data!;
  },

  /**
   * Convertir un document (Admin) - pas de commission requise
   */
  adminConvert: async (id: string, targetType: 'proforma' | 'invoice'): Promise<{ new_document: Invoice; source_document: Invoice }> => {
    const response = await api.post<ApiResponse<{ new_document: Invoice; source_document: Invoice }>>(`/admin/invoices/${id}/convert`, { target_type: targetType });
    return response.data!;
  },

  /**
   * Récupérer les statistiques des factures
   */
  getStatistics: async (): Promise<InvoiceStatistics> => {
    const response = await api.get<ApiResponse<InvoiceStatistics>>('/vendor/invoices-statistics');
    return response.data!;
  },

  /**
   * Télécharger un document (facture/devis/proforma) en PDF
   */
  downloadPdf: async (id: string): Promise<void> => {
    await api.download(`/vendor/invoices/${id}/download-document`, `document-${id}.pdf`);
  },

  /**
   * Récupérer le PDF d'un document en tant que Blob (pour partage WhatsApp, etc.)
   */
  getPdfBlob: async (id: string, isAdmin: boolean = false): Promise<Blob> => {
    const endpoint = isAdmin
      ? `/admin/invoices/${id}/download-document`
      : `/vendor/invoices/${id}/download-document`;
    return api.downloadBlob(endpoint);
  },

  // ========== ADMIN ENDPOINTS ==========

  /**
   * [Admin] Créer une facture/devis/proforma pour la plateforme (sans commission)
   */
  adminCreate: async (data: InvoiceCreateData & { purchaseOrderFile?: File; deliveryNoteFile?: File }): Promise<Invoice> => {
    const hasFiles = data.purchaseOrderFile || data.deliveryNoteFile;

    if (hasFiles) {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (key === 'purchaseOrderFile' && value instanceof File) {
          formData.append('purchase_order_file', value);
        } else if (key === 'deliveryNoteFile' && value instanceof File) {
          formData.append('delivery_note_file', value);
        } else if (key === 'items' && Array.isArray(value)) {
          value.forEach((item, index) => {
            Object.entries(item).forEach(([itemKey, itemValue]) => {
              formData.append(`items[${index}][${itemKey}]`, String(itemValue ?? ''));
            });
          });
        } else if (key === 'additional_taxes' && Array.isArray(value)) {
          value.forEach((tax, index) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`additional_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (key === 'total_taxes' && Array.isArray(value)) {
          value.forEach((tax, index) => {
            Object.entries(tax).forEach(([taxKey, taxValue]) => {
              formData.append(`total_taxes[${index}][${taxKey}]`, String(taxValue ?? ''));
            });
          });
        } else if (value !== undefined && value !== null && !(value instanceof File)) {
          if (typeof value === 'boolean') {
            formData.append(key, value ? '1' : '0');
          } else {
            formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
          }
        }
      });

      const response = await api.upload<ApiResponse<Invoice>>('/admin/invoices', formData);
      return response.data!;
    }

    const response = await api.post<ApiResponse<Invoice>>('/admin/invoices', data);
    return response.data!;
  },

  /**
   * [Admin] Récupérer toutes les factures
   */
  adminGetAll: async (filters: InvoiceFilters & { vendor_id?: string } = {}): Promise<PaginatedResponse<Invoice>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Invoice> }>('/admin/invoices', filters);
    return response.data;
  },

  /**
   * [Admin] Récupérer une facture par ID
   */
  adminGetById: async (id: string): Promise<Invoice> => {
    const response = await api.get<ApiResponse<Invoice>>(`/admin/invoices/${id}`);
    return response.data!;
  },

  /**
   * [Admin] Récupérer les factures en attente de vérification FNE
   */
  getPendingVerification: async (): Promise<Invoice[]> => {
    const response = await api.get<ApiResponse<Invoice[]>>('/admin/invoices/pending-verification');
    return response.data || [];
  },

  /**
   * [Admin] Vérifier et certifier une facture
   */
  verifyAndCertify: async (id: string, action: 'approve' | 'reject' = 'approve', rejectionReason?: string, skipNotifications?: boolean): Promise<Invoice> => {
    const data: { action: string; rejection_reason?: string; skip_notifications?: boolean } = { action };
    if (action === 'reject' && rejectionReason) {
      data.rejection_reason = rejectionReason;
    }
    if (skipNotifications) {
      data.skip_notifications = true;
    }
    const response = await api.post<ApiResponse<Invoice>>(`/admin/invoices/${id}/verify`, data);
    return response.data!;
  },

  /**
   * [Admin] Réessayer la certification FNE
   */
  retryCertification: async (id: string): Promise<Invoice> => {
    const response = await api.post<ApiResponse<Invoice>>(`/admin/invoices/${id}/retry-certification`);
    return response.data!;
  },

  /**
   * [Admin] Statistiques globales des factures
   */
  adminGetStatistics: async (): Promise<InvoiceStatistics> => {
    const response = await api.get<ApiResponse<InvoiceStatistics>>('/admin/invoices/statistics');
    return response.data!;
  },

  /**
   * [Admin] Téléverser le fichier FNE officiel
   */
  uploadFneFile: async (id: string, file: File): Promise<Invoice> => {
    const formData = new FormData();
    formData.append('fne_file', file);
    const response = await api.upload<ApiResponse<Invoice>>(`/admin/invoices/${id}/upload-fne`, formData);
    return response.data!;
  },

  /**
   * [Admin] Télécharger le fichier FNE officiel
   */
  adminDownloadFneFile: async (id: string): Promise<void> => {
    await api.download(`/admin/invoices/${id}/download-fne`, `FNE-${id}.pdf`);
  },

  /**
   * [Admin] Télécharger un document (devis/proforma) en PDF
   */
  adminDownloadPdf: async (id: string): Promise<void> => {
    await api.download(`/admin/invoices/${id}/download-document`, `document-${id}.pdf`);
  },

  /**
   * [Admin] Envoyer un document par email (avec PDF optionnel généré côté frontend)
   */
  adminSend: async (id: string, method: 'email' | 'sms' | 'whatsapp' = 'email', recipientEmail?: string, pdfBlob?: Blob): Promise<Invoice> => {
    if (pdfBlob) {
      const formData = new FormData();
      formData.append('method', method);
      if (recipientEmail) formData.append('recipient_email', recipientEmail);
      formData.append('pdf_file', pdfBlob, 'document.pdf');
      const response = await api.upload<ApiResponse<Invoice>>(`/admin/invoices/${id}/send`, formData);
      return response.data!;
    }
    const response = await api.post<ApiResponse<Invoice>>(`/admin/invoices/${id}/send`, { method, recipient_email: recipientEmail });
    return response.data!;
  },

  /**
   * [Vendor] Télécharger le fichier FNE officiel
   */
  downloadFneFile: async (id: string): Promise<void> => {
    await api.download(`/vendor/invoices/${id}/download-fne`, `FNE-${id}.pdf`);
  },
};

export default invoiceService;
