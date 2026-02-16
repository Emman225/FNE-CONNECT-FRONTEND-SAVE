/**
 * Types et constantes pour le système de permissions granulaires (RBAC)
 */

// 15 ressources
export type ResourceType =
    | 'dashboard'
    | 'clients'
    | 'invoices'
    | 'quotes'
    | 'proformas'
    | 'payments'
    | 'commissions'
    | 'payouts'
    | 'compliance_aml'
    | 'vendors'
    | 'users'
    | 'profiles'
    | 'settings'
    | 'reports'
    | 'fne_verification';

// 5 actions
export type ActionType = 'view' | 'create' | 'edit' | 'delete' | 'export';

// Permission string format: "resource.action"
export type PermissionString = `${ResourceType}.${ActionType}`;

// Labels FR pour les ressources
export const RESOURCE_LABELS: Record<ResourceType, string> = {
    dashboard: 'Tableau de bord',
    clients: 'Clients',
    invoices: 'Factures',
    quotes: 'Devis',
    proformas: 'Proformas',
    payments: 'Paiements',
    commissions: 'Commissions',
    payouts: 'Reversements',
    compliance_aml: 'Conformité AML',
    vendors: 'Vendeurs',
    users: 'Utilisateurs',
    profiles: 'Profils & Droits',
    settings: 'Configuration',
    reports: 'Reporting',
    fne_verification: 'Vérification FNE',
};

// Labels FR pour les actions
export const ACTION_LABELS: Record<ActionType, string> = {
    view: 'Voir',
    create: 'Créer',
    edit: 'Modifier',
    delete: 'Supprimer',
    export: 'Exporter',
};

// Actions disponibles par ressource
export const RESOURCE_ACTIONS: Record<ResourceType, ActionType[]> = {
    dashboard: ['view'],
    clients: ['view', 'create', 'edit', 'delete', 'export'],
    invoices: ['view', 'create', 'edit', 'delete', 'export'],
    quotes: ['view', 'create', 'edit', 'delete', 'export'],
    proformas: ['view', 'create', 'edit', 'delete', 'export'],
    payments: ['view', 'create', 'edit', 'delete', 'export'],
    commissions: ['view', 'create', 'edit', 'delete', 'export'],
    payouts: ['view', 'create', 'edit', 'delete', 'export'],
    compliance_aml: ['view', 'create', 'edit', 'delete', 'export'],
    vendors: ['view', 'create', 'edit', 'delete', 'export'],
    users: ['view', 'create', 'edit', 'delete', 'export'],
    profiles: ['view', 'create', 'edit', 'delete', 'export'],
    settings: ['view', 'create', 'edit', 'delete', 'export'],
    reports: ['view', 'create', 'edit', 'delete', 'export'],
    fne_verification: ['view', 'create', 'edit', 'delete', 'export'],
};

// Toutes les ressources dans l'ordre d'affichage
export const ALL_RESOURCES: ResourceType[] = [
    'dashboard',
    'clients',
    'invoices',
    'quotes',
    'proformas',
    'payments',
    'commissions',
    'payouts',
    'compliance_aml',
    'vendors',
    'users',
    'profiles',
    'settings',
    'reports',
    'fne_verification',
];

// Toutes les actions
export const ALL_ACTIONS: ActionType[] = ['view', 'create', 'edit', 'delete', 'export'];

// Matrice de permissions (resource → action → boolean)
export type PermissionMatrix = Record<string, Record<string, boolean>>;

// Profil (= Rôle Spatie côté backend)
export interface Profile {
    id: number;
    name: string;
    description: string | null;
    is_default: boolean;
    permissions_count: number;
    users_count: number;
    permissions?: string[];
    matrix?: PermissionMatrix;
    created_at: string;
    updated_at: string;
}

// Réponse API pour la liste des permissions groupées
export interface PermissionsConfig {
    resources: Array<{
        key: string;
        label: string;
        actions: string[];
    }>;
    actions: string[];
    action_labels: Record<string, string>;
}

// Helper: toutes les permissions d'une ressource
const allActions = (resource: ResourceType): string[] =>
    RESOURCE_ACTIONS[resource].map(a => `${resource}.${a}`);

// Helper: permissions spécifiques
const perm = (resource: ResourceType, actions: ActionType[]): string[] =>
    actions.map(a => `${resource}.${a}`);

/**
 * Permissions par défaut pour chaque rôle prédéfini.
 * Utilisé pour pré-remplir la matrice quand le backend n'a pas encore
 * été seedé ou quand on crée un profil basé sur un rôle existant.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
    super_admin: ALL_RESOURCES.flatMap(r => allActions(r)),

    admin: ALL_RESOURCES.flatMap(r => allActions(r)).filter(p => p !== 'profiles.delete'),

    finance: [
        ...perm('dashboard', ['view']),
        ...perm('invoices', ['view', 'export']),
        ...perm('payments', ['view', 'export']),
        ...perm('commissions', ['view', 'export']),
        ...perm('payouts', ['view', 'edit', 'export']),
        ...perm('reports', ['view', 'export']),
        ...perm('fne_verification', ['view']),
    ],

    compliance: [
        ...perm('dashboard', ['view']),
        ...allActions('compliance_aml'),
        ...perm('vendors', ['view', 'edit']),
        ...perm('reports', ['view', 'export']),
    ],

    support: [
        ...perm('dashboard', ['view']),
        ...perm('vendors', ['view']),
    ],

    auditor: [
        ...ALL_RESOURCES.map(r => `${r}.view`),
        'reports.export',
    ],

    vendor: [
        ...perm('dashboard', ['view']),
        ...allActions('clients'),
        ...allActions('invoices'),
        ...allActions('quotes'),
        ...allActions('proformas'),
        ...perm('payments', ['view', 'create']),
        ...perm('commissions', ['view']),
        ...perm('payouts', ['view', 'create']),
    ],
};
