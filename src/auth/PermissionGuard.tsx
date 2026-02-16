import React, { ReactNode } from 'react';
import { usePermissions } from '../hooks/usePermissions';
import { ResourceType, ActionType } from '../types/permissions';

interface PermissionGuardProps {
    resource: ResourceType;
    action: ActionType;
    children: ReactNode;
    fallback?: ReactNode;
}

/**
 * Composant inline pour conditionner l'affichage selon les permissions.
 *
 * Usage:
 * <PermissionGuard resource="invoices" action="create">
 *   <button>Nouvelle Facture</button>
 * </PermissionGuard>
 */
const PermissionGuard: React.FC<PermissionGuardProps> = ({
    resource,
    action,
    children,
    fallback = null,
}) => {
    const { hasPermission } = usePermissions();

    if (!hasPermission(resource, action)) {
        return <>{fallback}</>;
    }

    return <>{children}</>;
};

export default PermissionGuard;
