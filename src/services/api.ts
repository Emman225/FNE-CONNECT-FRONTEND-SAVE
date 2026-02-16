/**
 * API Client Service
 * Gestion centralisée des appels API avec axios
 */

// Configuration de base
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

// Types pour les réponses API
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number;
  to: number;
}

// Token management
const TOKEN_KEY = 'fne_token';
const USER_KEY = 'fne_user';

export const getToken = (): string | null => {
  return localStorage.getItem(TOKEN_KEY);
};

export const setToken = (token: string): void => {
  localStorage.setItem(TOKEN_KEY, token);
};

export const removeToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const getStoredUser = (): any | null => {
  const user = localStorage.getItem(USER_KEY);
  try {
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = (user: any): void => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

// Headers helper
const getHeaders = (includeAuth = true, isFormData = false): HeadersInit => {
  const headers: Record<string, string> = {
    'Accept': 'application/json',
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (includeAuth) {
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
};

// Error handler
class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

// Main API request function
async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  includeAuth = true,
  isFormData = false
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  const config: RequestInit = {
    ...options,
    headers: {
      ...getHeaders(includeAuth, isFormData),
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);

    // Handle 401 Unauthorized - only redirect if we were expecting auth
    if (response.status === 401 && includeAuth) {
      removeToken();
      window.location.href = '/auth/login';
      throw new ApiError('Session expirée. Veuillez vous reconnecter.', 401);
    }

    // Handle no content
    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(
        data.message || 'Une erreur est survenue',
        response.status,
        data.errors
      );
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    // Network error
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      throw new ApiError('Impossible de contacter le serveur. Vérifiez votre connexion.', 0);
    }

    throw new ApiError('Une erreur inattendue est survenue', 500);
  }
}

// API methods
export const api = {
  get: <T>(endpoint: string, params?: Record<string, any>, includeAuth = true): Promise<T> => {
    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }
    return request<T>(url, { method: 'GET' }, includeAuth);
  },

  post: <T>(endpoint: string, data?: any, includeAuth = true): Promise<T> => {
    return request<T>(
      endpoint,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      includeAuth
    );
  },

  put: <T>(endpoint: string, data?: any, includeAuth = true): Promise<T> => {
    return request<T>(
      endpoint,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      includeAuth
    );
  },

  patch: <T>(endpoint: string, data?: any, includeAuth = true): Promise<T> => {
    return request<T>(
      endpoint,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
      includeAuth
    );
  },

  delete: <T>(endpoint: string, includeAuth = true): Promise<T> => {
    return request<T>(endpoint, { method: 'DELETE' }, includeAuth);
  },

  upload: <T>(endpoint: string, formData: FormData, includeAuth = true): Promise<T> => {
    return request<T>(
      endpoint,
      {
        method: 'POST',
        body: formData,
      },
      includeAuth,
      true
    );
  },

  download: async (endpoint: string, filename: string): Promise<void> => {
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new ApiError('Erreur lors du téléchargement', response.status);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  /**
   * Download a file as Blob (for sharing via Web Share API, etc.)
   */
  downloadBlob: async (endpoint: string): Promise<Blob> => {
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new ApiError('Erreur lors du téléchargement', response.status);
    }

    return response.blob();
  },

  /**
   * Open a PDF in a new tab (with authentication)
   */
  openPdf: async (endpoint: string): Promise<void> => {
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new ApiError('Erreur lors du chargement du PDF', response.status);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    window.open(url, '_blank');
    // Note: We don't revoke the URL immediately so the new tab can load the PDF
    // The browser will clean it up when the tab is closed
  },
};

export { ApiError };
export default api;
