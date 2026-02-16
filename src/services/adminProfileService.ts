/**
 * Admin Profile Service
 * Gère le profil des utilisateurs admin (super_admin, admin, finance, compliance, support, auditor)
 */

import api, { ApiResponse } from './api';

export interface AdminProfile {
  id: number;
  name: string;
  first_name?: string;
  last_name?: string;
  email: string;
  phone?: string;
  avatar?: string;
  avatar_url?: string;
  gender?: 'male' | 'female' | 'other';
  date_of_birth?: string;
  status: 'active' | 'inactive' | 'suspended';
  user_type: string;
  roles: string[];
  permissions?: string[];
  email_verified: boolean;
  phone_verified: boolean;
  last_login_at?: string;
  created_at: string;
}

export interface UpdateAdminProfileData {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  gender?: 'male' | 'female' | 'other';
  date_of_birth?: string;
}

export interface ChangePasswordData {
  current_password: string;
  password: string;
  password_confirmation: string;
}

const adminProfileService = {
  /**
   * Récupérer le profil admin
   */
  getProfile: async (): Promise<AdminProfile> => {
    const response = await api.get<ApiResponse<AdminProfile>>('/admin/profile');
    return response.data!;
  },

  /**
   * Mettre à jour le profil admin
   */
  updateProfile: async (data: UpdateAdminProfileData): Promise<AdminProfile> => {
    const response = await api.put<ApiResponse<AdminProfile>>('/admin/profile', data);
    return response.data!;
  },

  /**
   * Changer le mot de passe
   */
  changePassword: async (data: ChangePasswordData): Promise<void> => {
    await api.put('/admin/profile/password', data);
  },

  /**
   * Uploader l'avatar
   */
  uploadAvatar: async (file: File): Promise<{ avatar: string; avatar_url: string }> => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await api.upload<ApiResponse<{ avatar: string; avatar_url: string }>>('/admin/profile/avatar', formData);
    return response.data!;
  },

  /**
   * Supprimer l'avatar
   */
  deleteAvatar: async (): Promise<void> => {
    await api.delete('/admin/profile/avatar');
  },
};

export default adminProfileService;
