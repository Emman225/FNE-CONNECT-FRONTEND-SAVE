import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { UserRole, userRoles, isAdminRole, isSuperAdminRole } from '../types/roles';
import authService, { AuthUser as ApiUser, extractUserRole } from '../services/authService';
import { getStoredUser, removeToken, getToken } from '../services/api';

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    permissions?: string[];
    phone?: string;
    vendor_id?: string;
    vendor?: {
        id: string;
        account_number: string;
        company_name: string;
        company_type: string;
        status: string;
        kyc_status: string;
        balance: number;
    };
    statut_compte?: string;
    date_creation?: string;
    date_derniere_connexion?: string;
    avatar?: string;
    avatarUrl?: string;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    login: (identifier: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
    hasRole: (role: UserRole) => boolean;
    hasAnyRole: (roles: UserRole[]) => boolean;
    isAdmin: () => boolean;
    isSuperAdmin: () => boolean;
    isVendor: () => boolean;
    setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Map backend role to frontend role
const mapRole = (backendRole: string | undefined): UserRole => {
    if (!backendRole) {
        return userRoles.VENDOR;
    }
    const roleMap: Record<string, UserRole> = {
        'vendor': userRoles.VENDOR,
        'super_admin': userRoles.SUPER_ADMIN,
        'admin': userRoles.ADMIN,
        'finance': userRoles.FINANCE,
        'compliance': userRoles.COMPLIANCE,
        'support': userRoles.SUPPORT,
        'auditor': userRoles.AUDITOR,
    };
    return roleMap[backendRole.toLowerCase()] || userRoles.VENDOR;
};

// Convert API user to frontend user
const mapApiUserToUser = (apiUser: ApiUser): User => {
    const roleFromApi = extractUserRole(apiUser);
    return {
        id: apiUser.id,
        name: apiUser.name,
        email: apiUser.email,
        phone: apiUser.phone,
        role: mapRole(roleFromApi),
        permissions: apiUser.permissions || [],
        vendor_id: apiUser.vendor_id,
        vendor: apiUser.vendor,
        statut_compte: 'actif',
        date_creation: apiUser.created_at,
        date_derniere_connexion: apiUser.last_login_at,
        avatar: apiUser.avatar,
        avatarUrl: apiUser.avatar_url,
    };
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Initialize user from stored data
    useEffect(() => {
        const initializeAuth = async () => {
            const token = getToken();
            const storedUser = getStoredUser();

            if (token && storedUser) {
                // Convert stored API user to frontend user
                setUser(mapApiUserToUser(storedUser));

                // Optionally verify token is still valid
                try {
                    const freshUser = await authService.getCurrentUser();
                    if (freshUser) {
                        setUser(mapApiUserToUser(freshUser));
                    } else {
                        // Token invalid, clear everything
                        removeToken();
                        setUser(null);
                    }
                } catch (error) {
                    console.warn('Failed to verify token, using stored user');
                }
            }
            setIsLoading(false);
        };

        initializeAuth();
    }, []);

    /**
     * Login function - handles both vendor and admin login
     * @param identifier - Email ou numéro de téléphone
     * @param password - Mot de passe
     */
    const login = useCallback(async (identifier: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> => {
        try {
            setIsLoading(true);

            // Try vendor login first with identifier (email or phone)
            let response;

            // First try vendor login
            try {
                response = await authService.login({ identifier, password });
            } catch (vendorError: any) {
                // If vendor login fails with unauthorized, try admin login
                if (vendorError.status === 401 || vendorError.status === 403) {
                    try {
                        response = await authService.adminLogin({ identifier, password });
                    } catch (adminError: any) {
                        return {
                            success: false,
                            error: adminError.message || 'Identifiant ou mot de passe incorrect',
                        };
                    }
                } else {
                    return {
                        success: false,
                        error: vendorError.message || 'Identifiant ou mot de passe incorrect',
                    };
                }
            }

            if (response.success && response.data) {
                const authenticatedUser = mapApiUserToUser(response.data.user);
                setUser(authenticatedUser);
                return { success: true, user: authenticatedUser };
            }

            return {
                success: false,
                error: response.message || 'Identifiant ou mot de passe incorrect',
            };
        } catch (error: any) {
            return {
                success: false,
                error: error.message || 'Une erreur est survenue lors de la connexion',
            };
        } finally {
            setIsLoading(false);
        }
    }, []);

    /**
     * Logout function
     */
    const logout = useCallback(async () => {
        try {
            await authService.logout();
        } catch (error) {
            console.warn('Logout API call failed:', error);
        } finally {
            setUser(null);
            removeToken();
        }
    }, []);

    /**
     * Refresh user data from API
     */
    const refreshUser = useCallback(async () => {
        try {
            const freshUser = await authService.getCurrentUser();
            if (freshUser) {
                setUser(mapApiUserToUser(freshUser));
            }
        } catch (error) {
            console.error('Failed to refresh user:', error);
        }
    }, []);

    /**
     * Check if user has a specific role
     */
    const hasRole = useCallback((role: UserRole): boolean => {
        return user?.role === role;
    }, [user]);

    /**
     * Check if user has any of the specified roles
     */
    const hasAnyRole = useCallback((roles: UserRole[]): boolean => {
        return user ? roles.includes(user.role) : false;
    }, [user]);

    /**
     * Check if user is an admin (any admin role including super_admin)
     */
    const isAdmin = useCallback((): boolean => {
        return user ? isAdminRole(user.role) : false;
    }, [user]);

    /**
     * Check if user is a super admin (has full access to everything)
     */
    const isSuperAdmin = useCallback((): boolean => {
        return user ? isSuperAdminRole(user.role) : false;
    }, [user]);

    /**
     * Check if user is a vendor
     */
    const isVendor = useCallback((): boolean => {
        return user?.role === userRoles.VENDOR;
    }, [user]);

    return (
        <AuthContext.Provider
            value={{
                user,
                isLoading,
                login,
                logout,
                refreshUser,
                hasRole,
                hasAnyRole,
                isAdmin,
                isSuperAdmin,
                isVendor,
                setUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
