/**
 * CinetPay Service
 * Service de paiement Mobile Money via CinetPay
 *
 * IMPORTANT: Ce service utilise des données de simulation pour le développement.
 * En production, les appels seront redirigés vers l'API CinetPay réelle.
 *
 * Documentation CinetPay: https://docs.cinetpay.com
 */

import api, { ApiResponse } from './api';

// Configuration CinetPay (simulation)
export const CINETPAY_CONFIG = {
  apiKey: 'SIMULATION_API_KEY',
  siteId: 'SIMULATION_SITE_ID',
  notifyUrl: `${window.location.origin}/api/webhooks/cinetpay`,
  returnUrl: `${window.location.origin}/payment/callback`,
  cancelUrl: `${window.location.origin}/payment/cancel`,
  mode: 'SIMULATION', // 'SIMULATION' | 'PRODUCTION'
};

// Types de paiement supportés
export type CinetPayChannel = 'MOBILE_MONEY' | 'CREDIT_CARD' | 'WALLET';
export type CinetPayOperator = 'OM' | 'MOMO' | 'WAVE' | 'MOOV' | 'FLOOZ';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'ACCEPTED'
  | 'REFUSED'
  | 'CANCELLED'
  | 'ERROR';

export interface CinetPayPaymentData {
  amount: number;
  currency: string;
  description: string;
  customer_name: string;
  customer_email?: string;
  customer_phone: string;
  channel: CinetPayChannel;
  operator?: CinetPayOperator;
  metadata?: Record<string, any>;
}

export interface CinetPayPaymentResponse {
  code: string;
  message: string;
  data: {
    payment_token: string;
    payment_url: string;
    transaction_id: string;
    status: PaymentStatus;
  };
}

export interface CinetPayStatusResponse {
  code: string;
  message: string;
  data: {
    transaction_id: string;
    status: PaymentStatus;
    amount: number;
    currency: string;
    operator: string;
    payment_date?: string;
    metadata?: Record<string, any>;
  };
}

// Simulation helper
const simulateDelay = () => new Promise(resolve => setTimeout(resolve, 1500));

const generateTransactionId = () => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `CP_${timestamp}_${random}`.toUpperCase();
};

const cinetpayService = {
  /**
   * Initialiser un paiement via CinetPay
   * En mode simulation, retourne des données fictives
   */
  initiatePayment: async (data: CinetPayPaymentData): Promise<CinetPayPaymentResponse> => {
    if (CINETPAY_CONFIG.mode === 'SIMULATION') {
      await simulateDelay();

      const transactionId = generateTransactionId();
      const paymentToken = `SIM_${transactionId}`;

      // Simuler le stockage du paiement
      const pendingPayments = JSON.parse(localStorage.getItem('cinetpay_pending') || '{}');
      pendingPayments[transactionId] = {
        ...data,
        transaction_id: transactionId,
        status: 'PENDING',
        created_at: new Date().toISOString(),
      };
      localStorage.setItem('cinetpay_pending', JSON.stringify(pendingPayments));

      return {
        code: '201',
        message: 'Transaction initiée avec succès',
        data: {
          payment_token: paymentToken,
          payment_url: `${window.location.origin}/payment/cinetpay-sim/${paymentToken}`,
          transaction_id: transactionId,
          status: 'PENDING',
        },
      };
    }

    // Production: appel réel à l'API
    const response = await api.post<CinetPayPaymentResponse>('/payments/cinetpay/initiate', data);
    return response;
  },

  /**
   * Vérifier le statut d'un paiement
   */
  checkPaymentStatus: async (transactionId: string): Promise<CinetPayStatusResponse> => {
    if (CINETPAY_CONFIG.mode === 'SIMULATION') {
      await simulateDelay();

      const pendingPayments = JSON.parse(localStorage.getItem('cinetpay_pending') || '{}');
      const payment = pendingPayments[transactionId];

      if (!payment) {
        return {
          code: '404',
          message: 'Transaction non trouvée',
          data: {
            transaction_id: transactionId,
            status: 'ERROR',
            amount: 0,
            currency: 'XOF',
            operator: '',
          },
        };
      }

      return {
        code: '00',
        message: 'Succès',
        data: {
          transaction_id: transactionId,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          operator: payment.operator || 'WAVE',
          payment_date: payment.paid_at,
          metadata: payment.metadata,
        },
      };
    }

    // Production: appel réel à l'API
    const response = await api.get<CinetPayStatusResponse>(`/payments/cinetpay/status/${transactionId}`);
    return response;
  },

  /**
   * Simuler la confirmation d'un paiement (pour les tests)
   */
  simulatePaymentSuccess: async (transactionId: string): Promise<CinetPayStatusResponse> => {
    if (CINETPAY_CONFIG.mode !== 'SIMULATION') {
      throw new Error('Cette fonction est uniquement disponible en mode simulation');
    }

    await simulateDelay();

    const pendingPayments = JSON.parse(localStorage.getItem('cinetpay_pending') || '{}');
    const payment = pendingPayments[transactionId];

    if (!payment) {
      throw new Error('Transaction non trouvée');
    }

    // Mettre à jour le statut
    payment.status = 'ACCEPTED';
    payment.paid_at = new Date().toISOString();
    pendingPayments[transactionId] = payment;
    localStorage.setItem('cinetpay_pending', JSON.stringify(pendingPayments));

    // Notifier le backend (simulation)
    try {
      await api.post('/pay/webhooks/payment', {
        cpm_trans_id: transactionId,
        cpm_site_id: CINETPAY_CONFIG.siteId,
        cpm_trans_status: 'ACCEPTED',
        cpm_amount: payment.amount,
        cpm_currency: payment.currency,
        cpm_phone_prefixe: payment.customer_phone?.substring(0, 3),
        cel_phone_num: payment.customer_phone,
        cpm_payment_date: payment.paid_at,
        cpm_custom: payment.metadata ? JSON.stringify(payment.metadata) : '',
      }, false);
    } catch (e) {
      console.warn('Webhook notification failed (simulation):', e);
    }

    return {
      code: '00',
      message: 'Paiement accepté',
      data: {
        transaction_id: transactionId,
        status: 'ACCEPTED',
        amount: payment.amount,
        currency: payment.currency,
        operator: payment.operator || 'WAVE',
        payment_date: payment.paid_at,
        metadata: payment.metadata,
      },
    };
  },

  /**
   * Simuler l'échec d'un paiement (pour les tests)
   */
  simulatePaymentFailure: async (transactionId: string, reason?: string): Promise<CinetPayStatusResponse> => {
    if (CINETPAY_CONFIG.mode !== 'SIMULATION') {
      throw new Error('Cette fonction est uniquement disponible en mode simulation');
    }

    await simulateDelay();

    const pendingPayments = JSON.parse(localStorage.getItem('cinetpay_pending') || '{}');
    const payment = pendingPayments[transactionId];

    if (!payment) {
      throw new Error('Transaction non trouvée');
    }

    // Mettre à jour le statut
    payment.status = 'REFUSED';
    payment.failure_reason = reason || 'Paiement refusé par le client';
    pendingPayments[transactionId] = payment;
    localStorage.setItem('cinetpay_pending', JSON.stringify(pendingPayments));

    return {
      code: '01',
      message: reason || 'Paiement refusé',
      data: {
        transaction_id: transactionId,
        status: 'REFUSED',
        amount: payment.amount,
        currency: payment.currency,
        operator: payment.operator || 'WAVE',
      },
    };
  },

  /**
   * Récupérer la liste des opérateurs disponibles
   */
  getAvailableOperators: (): { code: CinetPayOperator; name: string; logo: string }[] => {
    return [
      { code: 'WAVE', name: 'Wave', logo: '/assets/payment/wave.png' },
      { code: 'OM', name: 'Orange Money', logo: '/assets/payment/orange-money.png' },
      { code: 'MOMO', name: 'MTN Mobile Money', logo: '/assets/payment/mtn-momo.png' },
      { code: 'MOOV', name: 'Moov Money', logo: '/assets/payment/moov.png' },
      { code: 'FLOOZ', name: 'Flooz', logo: '/assets/payment/flooz.png' },
    ];
  },

  /**
   * Nettoyer les paiements en simulation
   */
  clearSimulationData: (): void => {
    localStorage.removeItem('cinetpay_pending');
  },

  /**
   * Vérifier si on est en mode simulation
   */
  isSimulationMode: (): boolean => {
    return CINETPAY_CONFIG.mode === 'SIMULATION';
  },
};

export default cinetpayService;
