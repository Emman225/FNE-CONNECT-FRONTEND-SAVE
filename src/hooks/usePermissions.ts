import { useMemo, useCallback } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { ResourceType, ActionType } from '../types/permissions';
import { userRoles } from '../types/roles';

/**
 * Hook pour vérifier les permissions granulaires de l'utilisateur connecté.
 * Super admin bypass automatique.
 * Lookup via Set pour performance O(1).
 */
export const usePermissions = () => {
    const { user } = useAuth();

    const permissions = useMemo(() => user?.permissions || [], [user?.permissions]);
    const permissionSet = useMemo(() => new Set(permissions), [permissions]);
    const isSuperAdmin = user?.role === userRoles.SUPER_ADMIN;

    const hasPermission = useCallback(
        (resource: ResourceType, action: ActionType): boolean => {
            if (isSuperAdmin) return true;
            return permissionSet.has(`${resource}.${action}`);
        },
        [isSuperAdmin, permissionSet]
    );

    const canView = useCallback(
        (resource: ResourceType): boolean => hasPermission(resource, 'view'),
        [hasPermission]
    );

    const canCreate = useCallback(
        (resource: ResourceType): boolean => hasPermission(resource, 'create'),
        [hasPermission]
    );

    const canEdit = useCallback(
        (resource: ResourceType): boolean => hasPermission(resource, 'edit'),
        [hasPermission]
    );

    const canDelete = useCallback(
        (resource: ResourceType): boolean => hasPermission(resource, 'delete'),
        [hasPermission]
    );

    const canExport = useCallback(
        (resource: ResourceType): boolean => hasPermission(resource, 'export'),
        [hasPermission]
    );

    return {
        permissions,
        hasPermission,
        canView,
        canCreate,
        canEdit,
        canDelete,
        canExport,
    };
};
