/**
 * Establishment Service
 * Gère les établissements et points de vente du vendeur
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export interface PointOfSale {
  id: string;
  establishment_id: string;
  name: string;
  code?: string;
  type?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Establishment {
  id: string;
  vendor_id: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  tax_id?: string;
  registration_number?: string;
  is_main: boolean;
  is_active: boolean;
  point_of_sales?: PointOfSale[];
  created_at: string;
  updated_at: string;
}

export interface EstablishmentFilters {
  search?: string;
  is_active?: boolean;
  page?: number;
  per_page?: number;
}

export interface EstablishmentCreateData {
  name: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  tax_id?: string;
  registration_number?: string;
  is_main?: boolean;
}

export interface PointOfSaleCreateData {
  name: string;
  code?: string;
  type?: string;
  is_active?: boolean;
}

const establishmentService = {
  /**
   * Récupérer la liste des établissements
   */
  getAll: async (filters: EstablishmentFilters = {}): Promise<PaginatedResponse<Establishment>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Establishment> }>('/vendor/establishments', filters);
    return response.data;
  },

  /**
   * Récupérer un établissement par ID
   */
  getById: async (id: string): Promise<Establishment> => {
    const response = await api.get<ApiResponse<Establishment>>(`/vendor/establishments/${id}`);
    return response.data!;
  },

  /**
   * Créer un nouvel établissement
   */
  create: async (data: EstablishmentCreateData): Promise<Establishment> => {
    const response = await api.post<ApiResponse<Establishment>>('/vendor/establishments', data);
    return response.data!;
  },

  /**
   * Mettre à jour un établissement
   */
  update: async (id: string, data: Partial<EstablishmentCreateData>): Promise<Establishment> => {
    const response = await api.put<ApiResponse<Establishment>>(`/vendor/establishments/${id}`, data);
    return response.data!;
  },

  /**
   * Supprimer un établissement
   */
  delete: async (id: string): Promise<void> => {
    await api.delete(`/vendor/establishments/${id}`);
  },

  /**
   * Définir comme établissement principal
   */
  setAsMain: async (id: string): Promise<Establishment> => {
    const response = await api.post<ApiResponse<Establishment>>(`/vendor/establishments/${id}/set-main`);
    return response.data!;
  },

  // ========== POINTS OF SALE ==========

  /**
   * Récupérer les points de vente d'un établissement
   */
  getPointOfSales: async (establishmentId: string): Promise<PointOfSale[]> => {
    const response = await api.get<ApiResponse<PointOfSale[]>>(`/vendor/establishments/${establishmentId}/pos`);
    return response.data || [];
  },

  /**
   * Créer un point de vente
   */
  createPointOfSale: async (establishmentId: string, data: PointOfSaleCreateData): Promise<PointOfSale> => {
    const response = await api.post<ApiResponse<PointOfSale>>(`/vendor/establishments/${establishmentId}/pos`, data);
    return response.data!;
  },

  /**
   * Mettre à jour un point de vente
   */
  updatePointOfSale: async (establishmentId: string, posId: string, data: Partial<PointOfSaleCreateData>): Promise<PointOfSale> => {
    const response = await api.put<ApiResponse<PointOfSale>>(`/vendor/establishments/${establishmentId}/pos/${posId}`, data);
    return response.data!;
  },

  /**
   * Supprimer un point de vente
   */
  deletePointOfSale: async (establishmentId: string, posId: string): Promise<void> => {
    await api.delete(`/vendor/establishments/${establishmentId}/pos/${posId}`);
  },
};

export default establishmentService;
