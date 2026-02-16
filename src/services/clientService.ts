/**
 * Client Service
 * Gère les clients des vendeurs et admins
 */

import api, { ApiResponse, PaginatedResponse } from './api';

export interface Client {
  id: string;
  vendor_id: string;
  name: string;
  type?: string;
  first_name?: string;
  last_name?: string;
  company_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  ncc?: string;
  tax_id?: string;
  tax_regime?: string;
  registration_number?: string;
  rccm?: string;
  currency?: string;
  contact_person?: string;
  notes?: string;
  is_active?: boolean;
  total_invoices?: number;
  total_amount?: number;
  last_invoice_date?: string;
  created_at: string;
  updated_at: string;
  vendor?: {
    id: string;
    company_name: string;
    user?: {
      name: string;
      email: string;
    };
  };
}

export interface ClientFilters {
  search?: string;
  page?: number;
  per_page?: number;
  vendor_id?: string;
}

export interface ClientCreateData {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  tax_id?: string;
  registration_number?: string;
  contact_person?: string;
  notes?: string;
}

export interface ClientStatistics {
  total_clients?: number;
  total?: number;
  new_this_month: number;
  active_clients?: number;
  active?: number;
  top_clients?: {
    id: string;
    name: string;
    total_amount: number;
  }[];
}

// Helper to determine the base path based on current URL
const getBasePath = (): string => {
  const isAdminRoute = window.location.pathname.startsWith('/admin');
  return isAdminRoute ? '/admin' : '/vendor';
};

const clientService = {
  /**
   * Récupérer la liste des clients
   */
  getAll: async (filters: ClientFilters = {}): Promise<PaginatedResponse<Client>> => {
    const basePath = getBasePath();
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Client> }>(`${basePath}/clients`, filters);
    return response.data;
  },

  /**
   * Récupérer un client par ID
   */
  getById: async (id: string): Promise<Client> => {
    const basePath = getBasePath();
    const response = await api.get<ApiResponse<Client>>(`${basePath}/clients/${id}`);
    return response.data!;
  },

  /**
   * Créer un nouveau client
   */
  create: async (data: ClientCreateData): Promise<Client> => {
    const basePath = getBasePath();
    const response = await api.post<ApiResponse<Client>>(`${basePath}/clients`, data);
    return response.data!;
  },

  /**
   * Mettre à jour un client
   */
  update: async (id: string, data: Partial<ClientCreateData>): Promise<Client> => {
    const basePath = getBasePath();
    const response = await api.put<ApiResponse<Client>>(`${basePath}/clients/${id}`, data);
    return response.data!;
  },

  /**
   * Supprimer un client
   */
  delete: async (id: string): Promise<void> => {
    const basePath = getBasePath();
    await api.delete(`${basePath}/clients/${id}`);
  },

  /**
   * Récupérer les factures d'un client
   */
  getInvoices: async (id: string, filters: { page?: number; per_page?: number } = {}): Promise<PaginatedResponse<any>> => {
    const response = await api.get<{ success: boolean; data: PaginatedResponse<any> }>(`/vendor/clients/${id}/invoices`, filters);
    return response.data;
  },

  /**
   * Récupérer les statistiques clients
   */
  getStatistics: async (): Promise<ClientStatistics> => {
    const basePath = getBasePath();
    const endpoint = basePath === '/admin' ? '/admin/clients/statistics' : '/vendor/clients-statistics';
    const response = await api.get<ApiResponse<ClientStatistics>>(endpoint);
    return response.data!;
  },

  /**
   * Rechercher des clients
   */
  search: async (query: string): Promise<Client[]> => {
    const basePath = getBasePath();
    const response = await api.get<{ success: boolean; data: PaginatedResponse<Client> }>(`${basePath}/clients`, { search: query, per_page: 20 });
    // Extract the array from paginated response
    return response.data?.data || [];
  },
};

export default clientService;
