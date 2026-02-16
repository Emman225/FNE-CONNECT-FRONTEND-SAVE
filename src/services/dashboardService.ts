/**
 * Dashboard Service
 * Gère les données du tableau de bord vendeur et admin
 */

import api, { ApiResponse } from './api';

// Types pour le dashboard vendeur
export interface VendorDashboardStats {
  balance: number;
  pending_balance: number;
  total_invoices: number;
  pending_invoices: number;
  paid_invoices: number;
  overdue_invoices: number;
  total_revenue: number;
  total_commissions: number;
  pending_payouts: number;
  clients_count: number;
}

export interface RevenueDataPoint {
  date: string;
  month?: string;
  revenue: number;
  commissions: number;
  invoices_count: number;
}

export interface RevenueAnalytics {
  period: string;
  total_revenue: number;
  total_commissions: number;
  total_invoices: number;
  growth_rate: number;
  data: RevenueDataPoint[];
}

export interface ActivityItem {
  id: string;
  type: 'invoice' | 'payment' | 'payout' | 'client' | 'commission';
  title: string;
  description: string;
  amount?: number;
  status?: string;
  created_at: string;
}

export interface TopClient {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  total_invoices: number;
  total_amount: number;
  last_invoice_date?: string;
}

export interface PaymentMethodBreakdown {
  method: string;
  label: string;
  count: number;
  amount: number;
  percentage: number;
}

// Types pour le dashboard admin
export interface AdminDashboardStats {
  total_vendors: number;
  active_vendors: number;
  pending_vendors: number;
  suspended_vendors: number;
  total_invoices: number;
  total_revenue: number;
  total_commissions: number;
  pending_payouts: number;
  pending_payouts_amount: number;
  pending_verifications: number;
}

export interface TopVendor {
  id: string;
  account_number: string;
  company_name: string;
  total_invoices: number;
  total_revenue: number;
  total_commissions: number;
  status: string;
}

export interface PendingAction {
  type: 'payout' | 'kyc' | 'fne_verification' | 'compliance';
  count: number;
  priority: 'high' | 'medium' | 'low';
  label: string;
  route: string;
}

const dashboardService = {
  // ========== VENDOR DASHBOARD ==========

  /**
   * Récupérer les statistiques du tableau de bord vendeur
   */
  getVendorStats: async (): Promise<VendorDashboardStats> => {
    interface BackendVendorStats {
      balance: {
        total: number;
        pending: number;
        available: number;
      };
      invoices: {
        total: number;
        draft: number;
        pending: number;
        certified: number;
        paid: number;
        unpaid: number; // Factures certifiées non payées par les clients
        total_amount: number;
      };
      payments: {
        total: number;
        confirmed: number;
        pending: number;
        total_amount: number;
      };
      clients: {
        total: number;
        active: number;
      };
      payouts: {
        total: number;
        pending: number;
        completed: number;
        total_withdrawn: number;
      };
      commissions: {
        total_paid: number;
      };
    }
    const response = await api.get<ApiResponse<BackendVendorStats>>('/vendor/dashboard');
    const data = response.data;

    if (!data) {
      return {
        balance: 0,
        pending_balance: 0,
        total_invoices: 0,
        pending_invoices: 0,
        paid_invoices: 0,
        overdue_invoices: 0,
        total_revenue: 0,
        total_commissions: 0,
        pending_payouts: 0,
        clients_count: 0,
      };
    }

    // Transform backend nested structure to frontend flat structure
    return {
      balance: data.balance?.available || data.balance?.total || 0,
      pending_balance: data.balance?.pending || 0,
      total_invoices: data.invoices?.total || 0,
      pending_invoices: data.invoices?.unpaid || 0, // Factures certifiées non payées
      paid_invoices: data.invoices?.paid || 0,
      overdue_invoices: 0, // Not provided by backend yet
      total_revenue: data.payments?.total_amount || 0,
      total_commissions: data.commissions?.total_paid || 0,
      pending_payouts: data.payouts?.pending || 0,
      clients_count: data.clients?.total || 0,
    };
  },

  /**
   * Récupérer les analytics de revenus
   */
  getRevenueAnalytics: async (period: 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<RevenueAnalytics> => {
    interface BackendRevenueItem {
      period: string;
      count?: number;
      total?: number;
    }
    interface BackendVendorRevenueAnalytics {
      invoices: BackendRevenueItem[];
      payments: BackendRevenueItem[];
    }
    const response = await api.get<ApiResponse<BackendVendorRevenueAnalytics>>('/vendor/dashboard/revenue', { period });
    const data = response.data;

    if (!data) {
      return {
        period,
        total_revenue: 0,
        total_commissions: 0,
        total_invoices: 0,
        growth_rate: 0,
        data: [],
      };
    }

    // Calculate totals from payments (confirmed payments represent actual revenue)
    const totalRevenue = data.payments?.reduce((sum, p) => sum + (Number(p.total) || 0), 0) || 0;
    const totalInvoices = data.invoices?.reduce((sum, i) => sum + (Number(i.count) || 0), 0) || 0;

    // Transform to expected format - merge by period
    const periodMap = new Map<string, RevenueDataPoint>();

    data.invoices?.forEach(item => {
      periodMap.set(item.period, {
        date: item.period,
        month: item.period,
        revenue: 0,
        commissions: 0,
        invoices_count: Number(item.count) || 0,
      });
    });

    data.payments?.forEach(item => {
      const existing = periodMap.get(item.period);
      if (existing) {
        existing.revenue = Number(item.total) || 0;
      } else {
        periodMap.set(item.period, {
          date: item.period,
          month: item.period,
          revenue: Number(item.total) || 0,
          commissions: 0,
          invoices_count: 0,
        });
      }
    });

    // Calculate growth rate (compare last two periods)
    const sortedData = Array.from(periodMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    let growthRate = 0;
    if (sortedData.length >= 2) {
      const current = sortedData[sortedData.length - 1].revenue;
      const previous = sortedData[sortedData.length - 2].revenue;
      if (previous > 0) {
        growthRate = ((current - previous) / previous) * 100;
      }
    }

    return {
      period,
      total_revenue: totalRevenue,
      total_commissions: 0, // Not provided separately
      total_invoices: totalInvoices,
      growth_rate: growthRate,
      data: sortedData,
    };
  },

  /**
   * Récupérer l'activité récente
   */
  getRecentActivity: async (limit = 10): Promise<ActivityItem[]> => {
    interface BackendActivityItem {
      type: 'invoice' | 'payment' | 'payout';
      data: {
        id: string;
        invoice_number?: string;
        reference?: string;
        total_ttc?: number;
        amount?: number;
        net_amount?: number;
        status?: string;
        client?: {
          name?: string;
        };
      };
      created_at: string;
    }
    const response = await api.get<ApiResponse<BackendActivityItem[]>>('/vendor/dashboard/activity', { limit });
    const data = response.data || [];

    // Transform backend structure to frontend structure
    return data.map((item, index) => {
      let title = '';
      let description = '';
      let amount: number | undefined;

      switch (item.type) {
        case 'invoice':
          title = 'Nouvelle facture';
          description = item.data.invoice_number || '';
          if (item.data.client?.name) {
            description += ` - ${item.data.client.name}`;
          }
          amount = item.data.total_ttc;
          break;
        case 'payment':
          title = 'Paiement reçu';
          description = item.data.reference || '';
          amount = item.data.amount;
          break;
        case 'payout':
          title = 'Retrait effectué';
          description = item.data.reference || '';
          amount = item.data.net_amount;
          break;
        default:
          title = 'Activité';
          description = '';
      }

      return {
        id: item.data.id || String(index),
        type: item.type,
        title,
        description,
        amount,
        status: item.data.status,
        created_at: item.created_at,
      };
    });
  },

  /**
   * Récupérer les meilleurs clients
   */
  getTopClients: async (limit = 5): Promise<TopClient[]> => {
    const response = await api.get<ApiResponse<TopClient[]>>('/vendor/dashboard/top-clients', { limit });
    return response.data || [];
  },

  /**
   * Récupérer la répartition des méthodes de paiement
   */
  getPaymentMethods: async (): Promise<PaymentMethodBreakdown[]> => {
    const response = await api.get<ApiResponse<PaymentMethodBreakdown[]>>('/vendor/dashboard/payment-methods');
    return response.data || [];
  },

  // ========== ADMIN DASHBOARD ==========

  /**
   * Récupérer les statistiques admin
   */
  getAdminStats: async (): Promise<AdminDashboardStats> => {
    interface BackendAdminStats {
      vendors: {
        total: number;
        active: number;
        pending: number;
        new_this_month: number;
      };
      invoices: {
        total: number;
        pending_verification: number;
        certified: number;
        total_amount: number;
      };
      payments: {
        total: number;
        total_amount: number;
        this_month: number;
      };
      commissions: {
        total: number;
        this_month: number;
        unpaid: number;
      };
      payouts: {
        pending_finance: number;
        pending_admin: number;
        total_pending_amount: number;
        total_completed: number;
      };
    }
    const response = await api.get<ApiResponse<BackendAdminStats>>('/admin/dashboard');
    const data = response.data;

    if (!data) {
      return {
        total_vendors: 0,
        active_vendors: 0,
        pending_vendors: 0,
        suspended_vendors: 0,
        total_invoices: 0,
        total_revenue: 0,
        total_commissions: 0,
        pending_payouts: 0,
        pending_payouts_amount: 0,
        pending_verifications: 0,
      };
    }

    // Transform backend nested structure to frontend flat structure
    return {
      total_vendors: data.vendors?.total || 0,
      active_vendors: data.vendors?.active || 0,
      pending_vendors: data.vendors?.pending || 0,
      suspended_vendors: 0, // Not provided by backend
      total_invoices: data.invoices?.total || 0,
      total_revenue: data.invoices?.total_amount || 0,
      total_commissions: data.commissions?.total || 0,
      pending_payouts: (data.payouts?.pending_finance || 0) + (data.payouts?.pending_admin || 0),
      pending_payouts_amount: data.payouts?.total_pending_amount || 0,
      pending_verifications: data.invoices?.pending_verification || 0,
    };
  },

  /**
   * Récupérer les analytics de revenus globaux
   */
  getAdminRevenueAnalytics: async (period: 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<RevenueAnalytics> => {
    interface BackendRevenueItem {
      period: string;
      count?: number;
      total?: number;
    }
    interface BackendRevenueAnalytics {
      invoices: BackendRevenueItem[];
      commissions: BackendRevenueItem[];
      payouts: BackendRevenueItem[];
    }
    const response = await api.get<ApiResponse<BackendRevenueAnalytics>>('/admin/dashboard/revenue', { period });
    const data = response.data;

    if (!data) {
      return {
        period,
        total_revenue: 0,
        total_commissions: 0,
        total_invoices: 0,
        growth_rate: 0,
        data: [],
      };
    }

    // Calculate totals
    const totalRevenue = data.invoices?.reduce((sum, i) => sum + (Number(i.total) || 0), 0) || 0;
    const totalCommissions = data.commissions?.reduce((sum, c) => sum + (Number(c.total) || 0), 0) || 0;
    const totalInvoices = data.invoices?.reduce((sum, i) => sum + (Number(i.count) || 0), 0) || 0;

    // Transform to expected format - merge by period
    const periodMap = new Map<string, RevenueDataPoint>();

    data.invoices?.forEach(item => {
      periodMap.set(item.period, {
        date: item.period,
        month: item.period,
        revenue: Number(item.total) || 0,
        commissions: 0,
        invoices_count: Number(item.count) || 0,
      });
    });

    data.commissions?.forEach(item => {
      const existing = periodMap.get(item.period);
      if (existing) {
        existing.commissions = Number(item.total) || 0;
      } else {
        periodMap.set(item.period, {
          date: item.period,
          month: item.period,
          revenue: 0,
          commissions: Number(item.total) || 0,
          invoices_count: 0,
        });
      }
    });

    return {
      period,
      total_revenue: totalRevenue,
      total_commissions: totalCommissions,
      total_invoices: totalInvoices,
      growth_rate: 0, // Not calculated by backend
      data: Array.from(periodMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    };
  },

  /**
   * Récupérer les meilleurs vendeurs
   */
  getTopVendors: async (limit = 10): Promise<TopVendor[]> => {
    interface BackendVendor {
      id: string;
      account_number?: string;
      company_name: string;
      status: string;
      invoice_count?: number;
      total_revenue?: number;
      user?: {
        name: string;
        email: string;
      };
    }
    interface BackendTopVendors {
      by_revenue: BackendVendor[];
      by_invoices: BackendVendor[];
    }
    const response = await api.get<ApiResponse<BackendTopVendors>>('/admin/dashboard/top-vendors', { limit });
    const data = response.data;

    if (!data || !data.by_revenue) return [];

    // Transform and return vendors sorted by revenue
    return data.by_revenue.map((v: BackendVendor) => ({
      id: v.id,
      account_number: v.account_number || 'N/A',
      company_name: v.company_name,
      total_invoices: v.invoice_count || 0,
      total_revenue: v.total_revenue || 0,
      total_commissions: 0, // Not provided by backend
      status: v.status,
    }));
  },

  /**
   * Récupérer les actions en attente
   */
  getPendingActions: async (): Promise<PendingAction[]> => {
    interface BackendPendingActions {
      kyc_pending: number;
      vendors_pending: number;
      invoices_pending_verification: number;
      payouts_pending_finance: number;
      payouts_pending_admin: number;
      payments_pending: number;
      total: number;
    }
    const response = await api.get<ApiResponse<BackendPendingActions>>('/admin/dashboard/pending-actions');
    const data = response.data;

    if (!data) return [];

    // Transform backend object to frontend array format
    const actions: PendingAction[] = [];

    if (data.kyc_pending > 0 || data.vendors_pending > 0) {
      actions.push({
        type: 'kyc',
        count: data.kyc_pending + data.vendors_pending,
        priority: data.kyc_pending > 5 ? 'high' : 'medium',
        label: 'Validations KYC',
        route: '/admin/dashboard/vendors',
      });
    }

    if (data.invoices_pending_verification > 0) {
      actions.push({
        type: 'fne_verification',
        count: data.invoices_pending_verification,
        priority: data.invoices_pending_verification > 10 ? 'high' : 'medium',
        label: 'Vérifications FNE',
        route: '/admin/dashboard/fne-verification',
      });
    }

    const totalPayouts = data.payouts_pending_finance + data.payouts_pending_admin;
    if (totalPayouts > 0) {
      actions.push({
        type: 'payout',
        count: totalPayouts,
        priority: totalPayouts > 5 ? 'high' : 'medium',
        label: 'Reversements en attente',
        route: '/admin/dashboard/payouts',
      });
    }

    return actions;
  },

  /**
   * Récupérer l'activité récente de la plateforme
   */
  getAdminRecentActivity: async (limit = 20): Promise<ActivityItem[]> => {
    const response = await api.get<ApiResponse<ActivityItem[]>>('/admin/dashboard/activity', { limit });
    return response.data || [];
  },
};

export default dashboardService;
