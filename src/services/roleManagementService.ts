/**
 * Role Management Service
 * Gère les profils (rôles) et leurs permissions via l'API backend
 */

import api, { ApiResponse } from './api';
import { Profile, PermissionsConfig } from '../types/permissions';

const roleManagementService = {
    /**
     * Récupérer tous les profils
     */
    getAll: async (): Promise<Profile[]> => {
        const response = await api.get<ApiResponse<Profile[]>>('/admin/roles');
        return response.data || [];
    },

    /**
     * Récupérer un profil par ID (avec permissions et matrice)
     */
    getById: async (id: number): Promise<Profile> => {
        const response = await api.get<ApiResponse<Profile>>(`/admin/roles/${id}`);
        return {
            ...response.data!,
            permissions: response.data?.permissions || [],
            permissions_count: response.data?.permissions_count ?? (response.data?.permissions?.length || 0),
        };
    },

    /**
     * Créer un nouveau profil
     */
    create: async (data: { name: string; description?: string; permissions?: string[] }): Promise<Profile> => {
        const response = await api.post<ApiResponse<Profile>>('/admin/roles', data);
        return response.data!;
    },

    /**
     * Modifier un profil (nom, description)
     */
    update: async (id: number, data: { name?: string; description?: string; permissions?: string[] }): Promise<Profile> => {
        const response = await api.put<ApiResponse<Profile>>(`/admin/roles/${id}`, data);
        return response.data!;
    },

    /**
     * Supprimer un profil
     */
    delete: async (id: number): Promise<void> => {
        await api.delete(`/admin/roles/${id}`);
    },

    /**
     * Récupérer la configuration des permissions (ressources + actions groupées)
     */
    getPermissions: async (): Promise<PermissionsConfig> => {
        const response = await api.get<ApiResponse<PermissionsConfig>>('/admin/permissions');
        return response.data!;
    },

    /**
     * Mettre à jour les permissions d'un profil en lot
     */
    updatePermissions: async (id: number, permissions: string[]): Promise<Profile> => {
        const response = await api.put<ApiResponse<Profile>>(`/admin/roles/${id}/permissions`, { permissions });
        return response.data!;
    },
};

export default roleManagementService;
