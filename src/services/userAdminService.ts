/**
 * User Admin Service
 * Gère les utilisateurs administrateurs
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export type AdminRole = 'super_admin' | 'admin' | 'finance' | 'compliance' | 'support' | 'auditor';
export type UserStatus = 'active' | 'inactive' | 'suspended';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AdminRole;
  status: UserStatus;
  last_login_at?: string;
  created_at: string;
  updated_at: string;
}

export interface UserFilters {
  role?: AdminRole;
  status?: UserStatus;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface UserCreateData {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  role: AdminRole;
}

export interface UserUpdateData {
  name?: string;
  email?: string;
  phone?: string;
  role?: AdminRole;
  password?: string;
  password_confirmation?: string;
}

export interface RoleInfo {
  value: AdminRole;
  label: string;
  description: string;
  permissions: string[];
}

const userAdminService = {
  /**
   * Récupérer la liste des utilisateurs
   */
  getAll: async (filters: UserFilters = {}): Promise<PaginatedResponse<AdminUser>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<AdminUser> }>('/admin/users', filters);
    return response.data;
  },

  /**
   * Récupérer les administrateurs uniquement
   */
  getAdmins: async (filters: UserFilters = {}): Promise<PaginatedResponse<AdminUser>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<AdminUser> }>('/admin/users/admins', filters);
    return response.data;
  },

  /**
   * Récupérer un utilisateur par ID
   */
  getById: async (id: string): Promise<AdminUser> => {
    const response = await api.get<ApiResponse<AdminUser>>(`/admin/users/${id}`);
    return response.data!;
  },

  /**
   * Créer un nouvel utilisateur
   */
  create: async (data: UserCreateData): Promise<AdminUser> => {
    const response = await api.post<ApiResponse<AdminUser>>('/admin/users', data);
    return response.data!;
  },

  /**
   * Mettre à jour un utilisateur
   */
  update: async (id: string, data: UserUpdateData): Promise<AdminUser> => {
    const response = await api.put<ApiResponse<AdminUser>>(`/admin/users/${id}`, data);
    return response.data!;
  },

  /**
   * Supprimer un utilisateur
   */
  delete: async (id: string): Promise<void> => {
    await api.delete(`/admin/users/${id}`);
  },

  /**
   * Mettre à jour le statut d'un utilisateur
   */
  updateStatus: async (id: string, status: UserStatus): Promise<AdminUser> => {
    const response = await api.put<ApiResponse<AdminUser>>(`/admin/users/${id}/status`, { status });
    return response.data!;
  },

  /**
   * Récupérer les rôles disponibles
   */
  getRoles: async (): Promise<RoleInfo[]> => {
    const response = await api.get<ApiResponse<RoleInfo[]>>('/admin/users/roles');
    return response.data || [];
  },
};

export default userAdminService;
