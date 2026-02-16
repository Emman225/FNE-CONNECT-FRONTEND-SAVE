/**
 * Authentication Service
 * Gère l'authentification, l'inscription et la gestion des tokens
 */

import api, { setToken, removeToken, setStoredUser, getStoredUser, ApiResponse } from './api';

export interface LoginCredentials {
  identifier: string; // Email ou numéro de téléphone
  password: string;
}

export interface RegisterData {
  // Informations utilisateur (optionnels - générés depuis vendor_name)
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;

  // Informations optionnelles utilisateur
  gender?: 'male' | 'female' | 'other';
  date_of_birth?: string;

  // Informations entreprise (optional)
  company_name?: string;

  // Type de vendeur (required)
  vendor_type: 'B2B' | 'B2C' | 'B2F' | 'B2G';

  // Informations activité (optional)
  activity_type?: string;
  activity_description?: string;

  // Informations vendeur (selon vendor_type)
  vendor_ncc?: string | null;
  vendor_name: string; // Required - utilisé pour générer le nom utilisateur
  vendor_phone?: string | null;
  vendor_email?: string | null;

  // Personne de contact (optional)
  contact_name?: string | null;
  contact_function?: string | null;
  contact_phone?: string | null;

  // B2F spécifique
  currency?: string | null;
  exchange_rate?: string | null;

  // Acceptation du contrat (required)
  contract_accepted: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: string;
  roles?: Array<{ id: number; name: string }>;
  permissions?: string[];
  avatar?: string;
  avatar_url?: string;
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
  created_at?: string;
  last_login_at?: string;
}

// Helper to extract role from user object (handles both 'role' string and 'roles' array)
export const extractUserRole = (user: AuthUser): string | undefined => {
  if (user.role) {
    return user.role;
  }
  if (user.roles && user.roles.length > 0) {
    return user.roles[0].name;
  }
  return undefined;
};

export interface AuthResponse {
  success: boolean;
  message?: string;
  data?: {
    user: AuthUser;
    permissions?: string[];
    token: string;
    token_type: string;
    expires_in: number;
  };
  permissions?: string[];
  errors?: Record<string, string[]>;
}

export interface OtpData {
  phone: string;
  type: 'sms' | 'whatsapp';
}

export interface VerifyOtpData {
  phone: string;
  code: string;
}

export interface ForgotPasswordData {
  email: string;
}

export interface ResetPasswordData {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}

const authService = {
  /**
   * Connexion utilisateur (vendeur)
   */
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', credentials, false);

    if (response.success && response.data) {
      setToken(response.data.token);
      // Attach permissions to user before storing
      const userWithPerms = { ...response.data.user, permissions: response.data.permissions || [] };
      setStoredUser(userWithPerms);
      response.data.user = userWithPerms;
    }

    return response;
  },

  /**
   * Connexion admin
   */
  adminLogin: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/admin/login', credentials, false);

    if (response.success && response.data) {
      setToken(response.data.token);
      // Attach permissions to user before storing
      const userWithPerms = { ...response.data.user, permissions: response.data.permissions || [] };
      setStoredUser(userWithPerms);
      response.data.user = userWithPerms;
    }

    return response;
  },

  /**
   * Vérifier la disponibilité du téléphone/email
   */
  checkAvailability: async (data: { phone?: string; email?: string }): Promise<ApiResponse> => {
    try {
      return await api.post<ApiResponse>('/auth/check-availability', data, false);
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Erreur de vérification',
        errors: error.errors,
      };
    }
  },

  /**
   * Inscription vendeur
   */
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', data, false);

    if (response.success && response.data) {
      setToken(response.data.token);
      setStoredUser(response.data.user);
    }

    return response;
  },

  /**
   * Déconnexion
   */
  logout: async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } finally {
      removeToken();
    }
  },

  /**
   * Récupérer l'utilisateur courant
   */
  getCurrentUser: async (): Promise<AuthUser | null> => {
    try {
      const response = await api.get<ApiResponse<AuthUser> & { permissions?: string[] }>('/auth/me');
      if (response.success && response.data) {
        // Attach permissions from response to user object
        const userWithPerms = { ...response.data, permissions: (response as any).permissions || response.data.permissions || [] };
        setStoredUser(userWithPerms);
        return userWithPerms;
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Rafraîchir le token
   */
  refreshToken: async (): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/refresh');

    if (response.success && response.data) {
      setToken(response.data.token);
    }

    return response;
  },

  /**
   * Envoyer OTP
   */
  sendOtp: async (data: OtpData): Promise<ApiResponse> => {
    return api.post<ApiResponse>('/auth/otp/send', data, false);
  },

  /**
   * Vérifier OTP
   */
  verifyOtp: async (data: VerifyOtpData): Promise<ApiResponse> => {
    return api.post<ApiResponse>('/auth/otp/verify', data, false);
  },

  /**
   * Mot de passe oublié
   */
  forgotPassword: async (data: ForgotPasswordData): Promise<ApiResponse> => {
    return api.post<ApiResponse>('/auth/password/forgot', data, false);
  },

  /**
   * Réinitialiser le mot de passe
   */
  resetPassword: async (data: ResetPasswordData): Promise<ApiResponse> => {
    return api.post<ApiResponse>('/auth/password/reset', data, false);
  },

  /**
   * Récupérer l'utilisateur depuis le localStorage
   */
  getStoredUser: (): AuthUser | null => {
    return getStoredUser();
  },

  /**
   * Vérifier si l'utilisateur est authentifié
   */
  isAuthenticated: (): boolean => {
    return !!getStoredUser();
  },
};

export default authService;
