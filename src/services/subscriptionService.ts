/**
 * Subscription Service
 * Gestion des abonnements et paiements CinetPay
 */

import api, { ApiResponse } from './api';

// Types
export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration_months: number;
  features: string[];
  savings?: number;
  recommended?: boolean;
}

export interface Subscription {
  id: string;
  vendor_id: string;
  plan_type: string;
  plan_name: string;
  amount: number;
  currency: string;
  starts_at: string;
  ends_at: string;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  payment_method: string | null;
  payment_phone: string | null;
  transaction_id: string | null;
  payment_status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
  paid_at: string | null;
  is_renewal: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionStatusResponse {
  success: boolean;
  data: {
    current_subscription: Subscription | null;
    has_active_subscription: boolean;
    days_until_expiry: number | null;
    can_renew: boolean;
    subscription_history: Subscription[];
    available_plans: Record<string, SubscriptionPlan>;
  };
}

export interface PaymentInitResponse {
  success: boolean;
  message: string;
  data: {
    subscription_id: string;
    transaction_id: string;
    payment_url: string;
    payment_token: string;
    amount: number;
    plan: SubscriptionPlan;
    simulation_mode: boolean;
    new_end_date?: string;
  };
}

export interface PaymentStatusResponse {
  success: boolean;
  data: {
    transaction_id: string;
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
    subscription_id: string;
    message: string | null;
  };
}

export type PaymentMethod = 'orange_money' | 'mtn_money' | 'wave' | 'moov_money';

export interface SubscribeRequest {
  plan_type: 'mensuel' | 'annuel';
  payment_method: PaymentMethod;
  payment_phone: string;
}

// Payment method display info
export const PAYMENT_METHODS: { code: PaymentMethod; name: string; icon: string }[] = [
  { code: 'wave', name: 'Wave', icon: '🌊' },
  { code: 'orange_money', name: 'Orange Money', icon: '🟠' },
  { code: 'mtn_money', name: 'MTN Money', icon: '🟡' },
  { code: 'moov_money', name: 'Moov Money', icon: '🔵' },
];

const subscriptionService = {
  /**
   * Get current subscription status and available plans
   */
  getSubscriptionStatus: async (): Promise<SubscriptionStatusResponse> => {
    return api.get<SubscriptionStatusResponse>('/vendor/subscription');
  },

  /**
   * Get available subscription plans
   */
  getPlans: async (): Promise<ApiResponse<Record<string, SubscriptionPlan>>> => {
    return api.get<ApiResponse<Record<string, SubscriptionPlan>>>('/vendor/subscription/plans');
  },

  /**
   * Subscribe to a new plan
   */
  subscribe: async (data: SubscribeRequest): Promise<PaymentInitResponse> => {
    return api.post<PaymentInitResponse>('/vendor/subscription/subscribe', data);
  },

  /**
   * Renew subscription
   */
  renew: async (data: SubscribeRequest): Promise<PaymentInitResponse> => {
    return api.post<PaymentInitResponse>('/vendor/subscription/renew', data);
  },

  /**
   * Check payment status
   */
  checkPaymentStatus: async (transactionId: string): Promise<PaymentStatusResponse> => {
    return api.get<PaymentStatusResponse>(`/vendor/subscription/payment-status/${transactionId}`);
  },

  /**
   * Cancel pending subscription
   */
  cancelSubscription: async (subscriptionId: string): Promise<ApiResponse> => {
    return api.post<ApiResponse>(`/vendor/subscription/${subscriptionId}/cancel`);
  },

  /**
   * Simulate payment success (development only)
   */
  simulatePaymentSuccess: async (transactionId: string): Promise<ApiResponse> => {
    return api.post<ApiResponse>(`/vendor/subscription/simulate-success/${transactionId}`);
  },

  /**
   * Format payment method code to display name
   */
  getPaymentMethodName: (code: PaymentMethod | string): string => {
    const method = PAYMENT_METHODS.find(m => m.code === code);
    return method?.name || code;
  },

  /**
   * Format price in FCFA
   */
  formatPrice: (amount: number): string => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount) + ' FCFA';
  },

  /**
   * Calculate days remaining until expiry
   */
  getDaysRemaining: (endDate: string): number => {
    const end = new Date(endDate);
    const now = new Date();
    const diffTime = end.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  },

  /**
   * Check if subscription is expiring soon (within 7 days)
   */
  isExpiringSoon: (endDate: string): boolean => {
    const daysRemaining = subscriptionService.getDaysRemaining(endDate);
    return daysRemaining > 0 && daysRemaining <= 7;
  },

  /**
   * Get subscription status display info
   */
  getStatusInfo: (status: string): { label: string; color: string } => {
    switch (status) {
      case 'active':
        return { label: 'Actif', color: '#00BA71' };
      case 'pending':
        return { label: 'En attente', color: '#FFA500' };
      case 'expired':
        return { label: 'Expiré', color: '#DC3545' };
      case 'cancelled':
        return { label: 'Annulé', color: '#6C757D' };
      default:
        return { label: status, color: '#6C757D' };
    }
  },

  /**
   * Get payment status display info
   */
  getPaymentStatusInfo: (status: string): { label: string; color: string } => {
    switch (status) {
      case 'completed':
        return { label: 'Payé', color: '#00BA71' };
      case 'pending':
        return { label: 'En attente', color: '#FFA500' };
      case 'processing':
        return { label: 'En cours', color: '#17A2B8' };
      case 'failed':
        return { label: 'Échoué', color: '#DC3545' };
      case 'refunded':
        return { label: 'Remboursé', color: '#6C757D' };
      default:
        return { label: status, color: '#6C757D' };
    }
  },
};

export default subscriptionService;
