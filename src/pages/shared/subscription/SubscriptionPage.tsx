/**
 * Subscription Management Page
 * Page de gestion et renouvellement d'abonnement
 */

import React, { useState, useEffect } from 'react';
import { RefreshCw, CreditCard, Calendar, AlertTriangle, Check, Clock, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import subscriptionService, {
  Subscription,
  SubscriptionPlan,
  PaymentMethod,
  PAYMENT_METHODS
} from '../../../services/subscriptionService';

interface SubscriptionData {
  current_subscription: Subscription | null;
  has_active_subscription: boolean;
  days_until_expiry: number | null;
  can_renew: boolean;
  subscription_history: Subscription[];
  available_plans: Record<string, SubscriptionPlan>;
}

const SubscriptionPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | ''>('');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [pendingTransaction, setPendingTransaction] = useState<string | null>(null);

  useEffect(() => {
    loadSubscriptionData();
  }, []);

  const loadSubscriptionData = async () => {
    try {
      setLoading(true);
      const response = await subscriptionService.getSubscriptionStatus();
      if (response.success) {
        setData(response.data);
      }
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const handleRenew = async () => {
    if (!selectedPlan || !selectedPaymentMethod || !paymentPhone) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }

    if (paymentPhone.length < 10) {
      toast.error('Numéro de téléphone invalide');
      return;
    }

    try {
      setProcessing(true);

      const response = await subscriptionService.renew({
        plan_type: selectedPlan as 'mensuel' | 'annuel',
        payment_method: selectedPaymentMethod,
        payment_phone: paymentPhone,
      });

      if (response.success) {
        toast.success('Paiement initié avec succès');
        setPendingTransaction(response.data.transaction_id);

        // If simulation mode, show simulate button
        if (response.data.simulation_mode) {
          toast('Mode simulation: Cliquez sur "Simuler le paiement" pour tester', {
            icon: 'ℹ️',
            duration: 5000,
          });
        } else {
          // Redirect to payment URL
          if (response.data.payment_url) {
            window.open(response.data.payment_url, '_blank');
          }
        }

        setShowRenewModal(false);
      }
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors du renouvellement');
    } finally {
      setProcessing(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!pendingTransaction) return;

    try {
      setProcessing(true);
      await subscriptionService.simulatePaymentSuccess(pendingTransaction);
      toast.success('Paiement simulé avec succès!');
      setPendingTransaction(null);
      loadSubscriptionData();
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de la simulation');
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!pendingTransaction) return;

    try {
      const response = await subscriptionService.checkPaymentStatus(pendingTransaction);
      if (response.success) {
        if (response.data.status === 'completed') {
          toast.success('Paiement confirmé!');
          setPendingTransaction(null);
          loadSubscriptionData();
        } else if (response.data.status === 'failed') {
          toast.error('Paiement échoué: ' + (response.data.message || 'Erreur inconnue'));
          setPendingTransaction(null);
        } else {
          toast('Paiement en cours de traitement...', { icon: '⏳' });
        }
      }
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de la vérification');
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Chargement...</p>
      </div>
    );
  }

  const currentSub = data?.current_subscription;
  const plans = data?.available_plans || {};

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.5rem' }}>
          Mon Abonnement
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Gérez votre abonnement FNE Connect et renouvelez-le quand vous le souhaitez.
        </p>
      </div>

      {/* Pending Transaction Alert */}
      {pendingTransaction && (
        <div style={{
          backgroundColor: '#FFF3CD',
          border: '1px solid #FFC107',
          borderRadius: 'var(--radius-md)',
          padding: '1rem 1.5rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Clock size={24} color="#856404" />
            <div>
              <p style={{ fontWeight: '600', color: '#856404', margin: 0 }}>
                Paiement en attente
              </p>
              <p style={{ fontSize: '0.875rem', color: '#856404', margin: 0 }}>
                Transaction: {pendingTransaction}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              onClick={handleCheckPaymentStatus}
              className="btn btn-light"
              style={{ fontSize: '0.875rem' }}
            >
              Vérifier le statut
            </button>
            <button
              onClick={handleSimulatePayment}
              disabled={processing}
              className="btn btn-primary"
              style={{ fontSize: '0.875rem' }}
            >
              {processing ? 'Simulation...' : 'Simuler le paiement'}
            </button>
          </div>
        </div>
      )}

      {/* Current Subscription Card */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        padding: '1.5rem',
        marginBottom: '2rem',
      }}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CreditCard size={20} />
          Abonnement Actuel
        </h2>

        {currentSub ? (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
              <div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Plan</p>
                <p style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-main)' }}>{currentSub.plan_name}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Statut</p>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.25rem 0.75rem',
                  borderRadius: '999px',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  backgroundColor: subscriptionService.getStatusInfo(currentSub.status).color + '15',
                  color: subscriptionService.getStatusInfo(currentSub.status).color,
                }}>
                  <Check size={14} />
                  {subscriptionService.getStatusInfo(currentSub.status).label}
                </span>
              </div>
              <div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Date d'expiration</p>
                <p style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-main)' }}>
                  {new Date(currentSub.ends_at).toLocaleDateString('fr-FR')}
                </p>
              </div>
              <div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Jours restants</p>
                <p style={{
                  fontSize: '1.125rem',
                  fontWeight: '600',
                  color: data?.days_until_expiry && data.days_until_expiry <= 7 ? '#DC3545' : 'var(--text-main)'
                }}>
                  {data?.days_until_expiry || 0} jours
                </p>
              </div>
            </div>

            {/* Expiry Warning */}
            {data?.days_until_expiry && data.days_until_expiry <= 7 && (
              <div style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}>
                <AlertTriangle size={20} color="#DC3545" />
                <p style={{ margin: 0, color: '#991B1B', fontSize: '0.875rem' }}>
                  Votre abonnement expire bientôt. Renouvelez-le maintenant pour éviter toute interruption de service.
                </p>
              </div>
            )}

            {/* Renew Button */}
            {data?.can_renew && (
              <button
                onClick={() => setShowRenewModal(true)}
                className="btn btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <RefreshCw size={18} />
                Renouveler mon abonnement
              </button>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <AlertTriangle size={48} color="#FFA500" style={{ marginBottom: '1rem' }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>
              Aucun abonnement actif
            </h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              Vous n'avez pas d'abonnement actif. Souscrivez maintenant pour accéder à toutes les fonctionnalités.
            </p>
            <button
              onClick={() => setShowRenewModal(true)}
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <CreditCard size={18} />
              Souscrire à un abonnement
            </button>
          </div>
        )}
      </div>

      {/* Subscription History */}
      {data?.subscription_history && data.subscription_history.length > 0 && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          padding: '1.5rem',
        }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={20} />
            Historique des abonnements
          </h2>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Plan</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Montant</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Période</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Statut</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Paiement</th>
                </tr>
              </thead>
              <tbody>
                {data.subscription_history.map((sub) => (
                  <tr key={sub.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                      {sub.plan_name}
                      {sub.is_renewal && <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--primary)' }}>(Renouvellement)</span>}
                    </td>
                    <td style={{ padding: '0.75rem', fontSize: '0.875rem', fontWeight: '500' }}>
                      {subscriptionService.formatPrice(sub.amount)}
                    </td>
                    <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                      {new Date(sub.starts_at).toLocaleDateString('fr-FR')} - {new Date(sub.ends_at).toLocaleDateString('fr-FR')}
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: subscriptionService.getStatusInfo(sub.status).color + '15',
                        color: subscriptionService.getStatusInfo(sub.status).color,
                      }}>
                        {subscriptionService.getStatusInfo(sub.status).label}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: subscriptionService.getPaymentStatusInfo(sub.payment_status).color + '15',
                        color: subscriptionService.getPaymentStatusInfo(sub.payment_status).color,
                      }}>
                        {subscriptionService.getPaymentStatusInfo(sub.payment_status).label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Renew Modal */}
      {showRenewModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem',
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: 'var(--radius-lg)',
            maxWidth: '600px',
            width: '100%',
            maxHeight: '90vh',
            overflow: 'auto',
          }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '600', margin: 0 }}>
                {currentSub ? 'Renouveler mon abonnement' : 'Choisir un abonnement'}
              </h2>
            </div>

            <div style={{ padding: '1.5rem' }}>
              {/* Plan Selection */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.75rem', fontWeight: '500' }}>
                  Choisissez votre formule
                </label>
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {Object.entries(plans).map(([key, plan]) => (
                    <div
                      key={key}
                      onClick={() => setSelectedPlan(key)}
                      style={{
                        border: selectedPlan === key ? '2px solid var(--primary)' : '2px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        padding: '1rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        backgroundColor: selectedPlan === key ? 'rgba(0, 186, 113, 0.05)' : 'white',
                        position: 'relative',
                      }}
                    >
                      {plan.recommended && (
                        <span style={{
                          position: 'absolute',
                          top: '-10px',
                          right: '10px',
                          backgroundColor: 'var(--primary)',
                          color: 'white',
                          padding: '0.125rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: '500',
                        }}>
                          Recommandé
                        </span>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <p style={{ fontWeight: '600', marginBottom: '0.25rem' }}>{plan.name}</p>
                          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                            {plan.duration_months} mois
                          </p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--primary)' }}>
                            {subscriptionService.formatPrice(plan.price)}
                          </p>
                          {plan.savings && (
                            <p style={{ fontSize: '0.75rem', color: 'var(--success)' }}>
                              Économisez {subscriptionService.formatPrice(plan.savings)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Method Selection */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.75rem', fontWeight: '500' }}>
                  Méthode de paiement
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                  {PAYMENT_METHODS.map((method) => (
                    <div
                      key={method.code}
                      onClick={() => setSelectedPaymentMethod(method.code)}
                      style={{
                        border: selectedPaymentMethod === method.code ? '2px solid var(--primary)' : '2px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        padding: '0.75rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        backgroundColor: selectedPaymentMethod === method.code ? 'rgba(0, 186, 113, 0.05)' : 'white',
                      }}
                    >
                      <span style={{ fontSize: '1.25rem' }}>{method.icon}</span>
                      <span style={{ fontWeight: '500' }}>{method.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Phone Number */}
              {selectedPaymentMethod && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Numéro de téléphone pour le paiement
                  </label>
                  <input
                    type="tel"
                    value={paymentPhone}
                    onChange={(e) => setPaymentPhone(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Ex: 0707000000"
                    className="input-field"
                    style={{ width: '100%' }}
                  />
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    Le montant sera débité de ce numéro.
                  </p>
                </div>
              )}
            </div>

            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              gap: '1rem',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => setShowRenewModal(false)}
                className="btn btn-light"
              >
                Annuler
              </button>
              <button
                onClick={handleRenew}
                disabled={!selectedPlan || !selectedPaymentMethod || !paymentPhone || processing}
                className="btn btn-primary"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  opacity: (!selectedPlan || !selectedPaymentMethod || !paymentPhone || processing) ? 0.5 : 1,
                }}
              >
                {processing ? 'Traitement...' : (
                  <>
                    Payer {selectedPlan && subscriptionService.formatPrice(plans[selectedPlan]?.price || 0)}
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionPage;
