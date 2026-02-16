/**
 * Payment Simulation Page
 * Page de simulation de paiement CinetPay (développement uniquement)
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Check, X, Loader, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';

const PaymentSimulatePage: React.FC = () => {
  const { transactionId } = useParams<{ transactionId: string }>();
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<'pending' | 'success' | 'failed'>('pending');

  const handleSimulateSuccess = async () => {
    if (!transactionId) return;

    try {
      setProcessing(true);

      // Call the simulation endpoint
      await api.post(`/webhooks/simulate-payment`, {
        transaction_id: transactionId,
        action: 'success',
      }, false);

      setStatus('success');
      toast.success('Paiement simulé avec succès!');

      // Redirect after 2 seconds
      setTimeout(() => {
        navigate('/dashboard/subscription');
      }, 2000);
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de la simulation');
    } finally {
      setProcessing(false);
    }
  };

  const handleSimulateFailure = async () => {
    if (!transactionId) return;

    try {
      setProcessing(true);

      await api.post(`/webhooks/simulate-payment`, {
        transaction_id: transactionId,
        action: 'failure',
        reason: 'Paiement refusé par le client',
      }, false);

      setStatus('failed');
      toast.error('Paiement simulé comme échoué');

      // Redirect after 2 seconds
      setTimeout(() => {
        navigate('/dashboard/subscription');
      }, 2000);
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de la simulation');
    } finally {
      setProcessing(false);
    }
  };

  if (status === 'success') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F0FDF4',
      }}>
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            backgroundColor: '#00BA71',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem',
          }}>
            <Check size={40} color="white" />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem', color: '#166534' }}>
            Paiement Réussi!
          </h1>
          <p style={{ color: '#15803D' }}>
            Votre abonnement a été activé. Redirection en cours...
          </p>
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FEF2F2',
      }}>
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            backgroundColor: '#DC3545',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem',
          }}>
            <X size={40} color="white" />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem', color: '#991B1B' }}>
            Paiement Échoué
          </h1>
          <p style={{ color: '#B91C1C' }}>
            Le paiement a été refusé. Redirection en cours...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F3F4F6',
      padding: '1rem',
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        boxShadow: '0 10px 40px rgba(0, 0, 0, 0.1)',
        maxWidth: '400px',
        width: '100%',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          backgroundColor: '#00BA71',
          color: 'white',
          padding: '1.5rem',
          textAlign: 'center',
        }}>
          <CreditCard size={40} style={{ marginBottom: '0.5rem' }} />
          <h1 style={{ fontSize: '1.25rem', fontWeight: '600', margin: 0 }}>
            Simulation CinetPay
          </h1>
          <p style={{ fontSize: '0.875rem', opacity: 0.9, margin: '0.5rem 0 0' }}>
            Mode Développement
          </p>
        </div>

        {/* Content */}
        <div style={{ padding: '1.5rem' }}>
          <div style={{
            backgroundColor: '#FFF3CD',
            border: '1px solid #FFC107',
            borderRadius: '8px',
            padding: '1rem',
            marginBottom: '1.5rem',
          }}>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#856404' }}>
              Ceci est une page de simulation de paiement pour le développement.
              En production, vous serez redirigé vers la vraie interface CinetPay.
            </p>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>
              Transaction ID:
            </p>
            <p style={{
              fontFamily: 'monospace',
              fontSize: '0.875rem',
              backgroundColor: '#F3F4F6',
              padding: '0.5rem',
              borderRadius: '4px',
              wordBreak: 'break-all',
            }}>
              {transactionId}
            </p>
          </div>

          <p style={{ textAlign: 'center', marginBottom: '1.5rem', color: '#6B7280' }}>
            Choisissez le résultat de la simulation:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button
              onClick={handleSimulateSuccess}
              disabled={processing}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '1rem',
                backgroundColor: '#00BA71',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '1rem',
                fontWeight: '600',
                cursor: processing ? 'not-allowed' : 'pointer',
                opacity: processing ? 0.7 : 1,
              }}
            >
              {processing ? <Loader size={20} className="animate-spin" /> : <Check size={20} />}
              Simuler Paiement Réussi
            </button>

            <button
              onClick={handleSimulateFailure}
              disabled={processing}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '1rem',
                backgroundColor: '#DC3545',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '1rem',
                fontWeight: '600',
                cursor: processing ? 'not-allowed' : 'pointer',
                opacity: processing ? 0.7 : 1,
              }}
            >
              {processing ? <Loader size={20} className="animate-spin" /> : <X size={20} />}
              Simuler Paiement Échoué
            </button>

            <button
              onClick={() => navigate('/dashboard/subscription')}
              disabled={processing}
              style={{
                padding: '0.75rem',
                backgroundColor: 'transparent',
                color: '#6B7280',
                border: '1px solid #E5E7EB',
                borderRadius: '8px',
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}
            >
              Annuler et retourner
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentSimulatePage;
