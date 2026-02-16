/**
 * Profile Service
 * Gère le profil, les paramètres et les documents du vendeur
 */

import api, { ApiResponse } from './api';

export interface VendorProfile {
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    first_name?: string;
    last_name?: string;
    avatar?: string;
  };
  vendor: {
    id: string;
    account_number: string;
    company_name: string;
    company_type: 'individual' | 'company';
    activity_type?: string;
    activity_description?: string;
    tax_id?: string;
    trade_register?: string;
    address?: string;
    city?: string;
    country?: string;
    website?: string;
    logo?: string;
    status: 'active' | 'pending' | 'suspended' | 'rejected';
    kyc_status: 'pending' | 'submitted' | 'verified' | 'rejected' | 'incomplete';
    balance: number;
    default_currency?: string;
    commission_rate?: number;
    created_at: string;
    establishments?: any[];
    documents?: any[];
  };
}

export interface VendorSettings {
  invoice_prefix?: string;
  invoice_notes?: string;
  invoice_terms?: string;
  default_tax_rate?: number;
  default_due_days?: number;
  email_notifications: boolean;
  sms_notifications: boolean;
  auto_send_invoice: boolean;
  fne_api_key?: string;
  fne_api_enabled: boolean;
}

export interface VendorDocument {
  id: string;
  type: string;
  name: string;
  file_url: string;
  status: 'pending' | 'verified' | 'rejected';
  verified_at?: string;
  verified_by?: string;
  rejection_reason?: string;
  expires_at?: string;
  created_at: string;
}

export interface UpdateProfileData {
  name?: string;
  email?: string;
  phone?: string;
}

export interface UpdateCompanyData {
  company_name?: string;
  company_type?: 'individual' | 'company';
  tax_id?: string;
  trade_register?: string;
  activity_type?: string;
  activity_description?: string;
  address?: string;
  city?: string;
  country?: string;
  website?: string;
}

export interface ChangePasswordData {
  current_password: string;
  password: string;
  password_confirmation: string;
}

const profileService = {
  /**
   * Récupérer le profil complet
   */
  getProfile: async (): Promise<VendorProfile> => {
    const response = await api.get<ApiResponse<VendorProfile>>('/vendor/profile');
    return response.data!;
  },

  /**
   * Mettre à jour les informations personnelles
   */
  updateProfile: async (data: UpdateProfileData): Promise<VendorProfile> => {
    const response = await api.put<ApiResponse<VendorProfile>>('/vendor/profile', data);
    return response.data!;
  },

  /**
   * Mettre à jour les informations entreprise
   */
  updateCompany: async (data: UpdateCompanyData): Promise<VendorProfile> => {
    const response = await api.put<ApiResponse<VendorProfile>>('/vendor/profile/company', data);
    return response.data!;
  },

  /**
   * Changer le mot de passe
   */
  changePassword: async (data: ChangePasswordData): Promise<void> => {
    await api.put('/vendor/profile/password', data);
  },

  /**
   * Récupérer les paramètres
   */
  getSettings: async (): Promise<VendorSettings> => {
    const response = await api.get<ApiResponse<VendorSettings>>('/vendor/profile/settings');
    return response.data!;
  },

  /**
   * Mettre à jour les paramètres
   */
  updateSettings: async (data: Partial<VendorSettings>): Promise<VendorSettings> => {
    const response = await api.put<ApiResponse<VendorSettings>>('/vendor/profile/settings', data);
    return response.data!;
  },

  /**
   * Mettre à jour la clé API FNE
   */
  updateFneApiKey: async (api_key: string): Promise<void> => {
    await api.put('/vendor/profile/fne-api-key', { api_key });
  },

  /**
   * Récupérer les documents KYC
   */
  getDocuments: async (): Promise<VendorDocument[]> => {
    const response = await api.get<ApiResponse<VendorDocument[]>>('/vendor/documents');
    return response.data || [];
  },

  /**
   * Uploader un document
   */
  uploadDocument: async (type: string, file: File): Promise<VendorDocument> => {
    const formData = new FormData();
    formData.append('type', type);
    formData.append('file', file);
    const response = await api.upload<ApiResponse<VendorDocument>>('/vendor/documents', formData);
    return response.data!;
  },

  /**
   * Supprimer un document
   */
  deleteDocument: async (id: string): Promise<void> => {
    await api.delete(`/vendor/documents/${id}`);
  },

  /**
   * Uploader les documents KYC (inscription)
   */
  uploadKycDocuments: async (documents: {
    cniRecto?: File;
    cniVerso?: File;
    cniSelfie?: File;
    justificatifDomicile?: File;
  }): Promise<VendorDocument[]> => {
    const formData = new FormData();

    if (documents.cniRecto) {
      formData.append('cniRecto', documents.cniRecto);
    }
    if (documents.cniVerso) {
      formData.append('cniVerso', documents.cniVerso);
    }
    if (documents.cniSelfie) {
      formData.append('cniSelfie', documents.cniSelfie);
    }
    if (documents.justificatifDomicile) {
      formData.append('justificatifDomicile', documents.justificatifDomicile);
    }

    const response = await api.upload<ApiResponse<VendorDocument[]>>('/vendor/documents/kyc', formData);
    return response.data || [];
  },

  /**
   * Uploader le logo
   */
  uploadLogo: async (file: File): Promise<{ logo_url: string }> => {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.upload<ApiResponse<{ logo_url: string }>>('/vendor/profile/logo', formData);
    return response.data!;
  },

  /**
   * Supprimer le logo
   */
  deleteLogo: async (): Promise<void> => {
    await api.delete('/vendor/profile/logo');
  },

  /**
   * Uploader l'avatar
   */
  uploadAvatar: async (file: File): Promise<{ avatar_url: string }> => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await api.upload<ApiResponse<{ avatar_url: string }>>('/vendor/profile/avatar', formData);
    return response.data!;
  },

  /**
   * Supprimer l'avatar
   */
  deleteAvatar: async (): Promise<void> => {
    await api.delete('/vendor/profile/avatar');
  },
};

export default profileService;
