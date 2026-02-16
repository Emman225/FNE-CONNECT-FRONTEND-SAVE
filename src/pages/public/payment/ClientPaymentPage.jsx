import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  CreditCard,
  ArrowLeft,
  Download,
  RefreshCw,
  Smartphone
} from 'lucide-react';
import Spinner from '../../../components/ui/Spinner';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import paymentService from '../../../services/paymentService';
import cinetpayService, { CINETPAY_CONFIG } from '../../../services/cinetpayService';

// Payment status helpers
const getPaymentStatusColor = (status) => {
  const colors = {
    paid: '#10B981',
    partial: '#F59E0B',
    pending: '#3B82F6',
    overdue: '#EF4444'
  };
  return colors[status] || colors.pending;
};

const getPaymentStatusLabel = (status) => {
  const labels = {
    paid: 'Payée',
    partial: 'Partiellement payée',
    pending: 'En attente de paiement',
    overdue: 'En retard'
  };
  return labels[status] || 'En attente';
};

const getPaymentMethodLabel = (method) => {
  const labels = {
    wave: 'Wave',
    orange_money: 'Orange Money',
    mtn_momo: 'MTN Mobile Money',
    moov_money: 'Moov Money',
    bank_transfer: 'Virement bancaire',
    cash: 'Espèces',
    check: 'Chèque',
    cinetpay: 'CinetPay'
  };
  return labels[method] || method;
};

const ClientPaymentPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  // State
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [processing, setProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState(null);

  // Load invoice from API
  const loadInvoice = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await paymentService.getInvoiceByToken(token);

      // Transform invoice data for display
      const transformedInvoice = {
        id: data.id,
        invoiceNumber: data.invoice_number,
        vendorName: data.vendor?.company_name || 'Vendeur',
        vendorEmail: data.vendor?.user?.email,
        vendorPhone: data.vendor?.user?.phone,
        clientName: data.client?.name || 'Client',
        clientEmail: data.client?.email,
        clientPhone: data.client?.phone,
        totalAmount: data.total_ttc,
        paymentInfo: {
          totalAmount: data.total_ttc,
          paidAmount: data.paid_amount || 0,
          remainingAmount: data.remaining_amount || data.total_ttc,
          paymentStatus: data.paid_amount >= data.total_ttc
            ? 'paid'
            : data.paid_amount > 0
              ? 'partial'
              : 'pending',
          paymentCount: data.payments?.length || 0,
          payments: (data.payments || []).map(p => ({
            id: p.id,
            amount: p.amount,
            method: p.method,
            accountNumber: p.account_number,
            transactionRef: p.transaction_ref,
            status: p.status,
            paidAt: p.paid_at || p.created_at
          })),
          lastPaymentDate: data.payments?.length > 0
            ? data.payments[data.payments.length - 1].created_at
            : null
        },
        items: data.items || [],
        issueDate: data.issue_date,
        dueDate: data.due_date
      };

      setInvoice(transformedInvoice);
      setPaymentAmount(String(transformedInvoice.paymentInfo.remainingAmount));
    } catch (err) {
      setError(err.message || 'Facture introuvable ou lien expiré');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  // Available payment methods
  const paymentMethods = cinetpayService.getAvailableOperators();

  // Handle payment initiation
  const handleInitiatePayment = async () => {
    if (!selectedMethod || !phoneNumber) {
      alert('Veuillez sélectionner une méthode de paiement et entrer votre numéro');
      return;
    }

    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0 || amount > invoice.paymentInfo.remainingAmount) {
      alert('Montant invalide');
      return;
    }

    try {
      setProcessing(true);
      setPaymentStatus(null);

      // Initiate payment via CinetPay
      const response = await cinetpayService.initiatePayment({
        amount: amount,
        currency: 'XOF',
        description: `Paiement facture ${invoice.invoiceNumber}`,
        customer_name: invoice.clientName,
        customer_email: invoice.clientEmail,
        customer_phone: phoneNumber,
        channel: 'MOBILE_MONEY',
        operator: selectedMethod,
        metadata: {
          invoice_id: invoice.id,
          token: token
        }
      });

      if (response.code === '201') {
        setPaymentStatus({
          type: 'pending',
          message: 'Paiement initié. Vérifiez votre téléphone pour confirmer.',
          transactionId: response.data.transaction_id
        });

        // If in simulation mode, show simulation options
        if (CINETPAY_CONFIG.mode === 'SIMULATION') {
          // Auto-simulate success after 3 seconds for demo
          setTimeout(async () => {
            try {
              await cinetpayService.simulatePaymentSuccess(response.data.transaction_id);
              setPaymentStatus({
                type: 'success',
                message: 'Paiement effectué avec succès !',
                transactionId: response.data.transaction_id
              });
              // Reload invoice to show updated payment
              setTimeout(() => {
                loadInvoice();
                setShowPaymentForm(false);
              }, 2000);
            } catch (e) {
              // Error handled silently
            }
          }, 3000);
        } else {
          // In production, poll for status
          pollPaymentStatus(response.data.transaction_id);
        }
      } else {
        setPaymentStatus({
          type: 'error',
          message: response.message || 'Erreur lors de l\'initiation du paiement'
        });
      }
    } catch (err) {
      setPaymentStatus({
        type: 'error',
        message: err.message || 'Erreur lors du paiement'
      });
    } finally {
      setProcessing(false);
    }
  };

  // Poll payment status
  const pollPaymentStatus = async (transactionId, attempts = 0) => {
    if (attempts >= 30) {
      setPaymentStatus({
        type: 'timeout',
        message: 'Délai d\'attente dépassé. Veuillez vérifier votre historique de paiements.'
      });
      return;
    }

    try {
      const response = await cinetpayService.checkPaymentStatus(transactionId);

      if (response.data.status === 'ACCEPTED') {
        setPaymentStatus({
          type: 'success',
          message: 'Paiement effectué avec succès !',
          transactionId
        });
        setTimeout(() => {
          loadInvoice();
          setShowPaymentForm(false);
        }, 2000);
      } else if (response.data.status === 'REFUSED' || response.data.status === 'CANCELLED') {
        setPaymentStatus({
          type: 'error',
          message: 'Paiement refusé ou annulé'
        });
      } else {
        // Still pending, poll again
        setTimeout(() => pollPaymentStatus(transactionId, attempts + 1), 2000);
      }
    } catch (err) {
      // Error handled silently
    }
  };

  // Download invoice
  const handleDownload = async () => {
    try {
      await paymentService.downloadInvoice(token);
    } catch (err) {
      alert('Erreur lors du téléchargement');
    }
  };

  // Loading state
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem'
      }}>
        <Card style={{ padding: '3rem', textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <Spinner size="lg" color="primary" />
          </div>
          <p style={{ color: 'var(--text-secondary)' }}>Chargement de votre facture...</p>
        </Card>
      </div>
    );
  }

  // Error state
  if (error || !invoice) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem'
      }}>
        <Card style={{ padding: '3rem', textAlign: 'center', maxWidth: '500px' }}>
          <AlertCircle size={64} color="#EF4444" style={{ margin: '0 auto 1.5rem' }} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--danger)' }}>
            {error || 'Facture introuvable'}
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
            Le lien de paiement est invalide ou a expiré. Veuillez contacter le vendeur pour obtenir un nouveau lien.
          </p>
          <Button onClick={() => navigate('/')} variant="secondary">
            <ArrowLeft size={18} />
            Retour à l'accueil
          </Button>
        </Card>
      </div>
    );
  }

  const { paymentInfo } = invoice;
  const statusColor = getPaymentStatusColor(paymentInfo.paymentStatus);
  const statusLabel = getPaymentStatusLabel(paymentInfo.paymentStatus);
  const isPaid = paymentInfo.paymentStatus === 'paid';

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '2rem'
    }}>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{
          textAlign: 'center',
          color: 'white',
          marginBottom: '2rem'
        }}>
          <FileText size={48} style={{ margin: '0 auto 1rem' }} />
          <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>
            Paiement de Facture
          </h1>
          <p style={{ fontSize: '1.125rem', opacity: 0.9 }}>
            Facture N° {invoice.invoiceNumber}
          </p>

          {/* Simulation Mode Indicator */}
          {CINETPAY_CONFIG.mode === 'SIMULATION' && (
            <div style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              padding: '0.5rem 1rem',
              borderRadius: '2rem',
              display: 'inline-block',
              marginTop: '1rem',
              fontSize: '0.875rem'
            }}>
              Mode Simulation - Les paiements sont simulés
            </div>
          )}
        </div>

        {/* Invoice Summary Card */}
        <Card style={{ padding: '2rem', marginBottom: '2rem' }}>
          {/* Status Badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            borderRadius: 'var(--radius-full)',
            backgroundColor: `${statusColor}15`,
            border: `2px solid ${statusColor}`,
            marginBottom: '1.5rem'
          }}>
            {isPaid ? (
              <CheckCircle2 size={18} color={statusColor} />
            ) : (
              <Clock size={18} color={statusColor} />
            )}
            <span style={{ fontWeight: '600', color: statusColor }}>
              {statusLabel}
            </span>
          </div>

          {/* Vendor Info */}
          <div style={{ marginBottom: '2rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
              Vendeur
            </p>
            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--primary)' }}>
              {invoice.vendorName}
            </p>
          </div>

          {/* Client Info */}
          <div style={{ marginBottom: '2rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
              Facturé à
            </p>
            <p style={{ fontSize: '1.125rem', fontWeight: '600' }}>
              {invoice.clientName}
            </p>
            {invoice.clientEmail && (
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                {invoice.clientEmail}
              </p>
            )}
          </div>

          {/* Payment Summary */}
          <div style={{
            background: 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)',
            padding: '1.5rem',
            borderRadius: 'var(--radius-lg)',
            marginBottom: '2rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Montant total</span>
              <span style={{ fontWeight: '600', fontSize: '1.125rem' }}>
                {formatCurrency(paymentInfo.totalAmount)}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Déjà payé</span>
              <span style={{ fontWeight: '600', color: 'var(--success)' }}>
                {formatCurrency(paymentInfo.paidAmount)}
              </span>
            </div>
            <div style={{
              height: '1px',
              backgroundColor: 'var(--border-color)',
              margin: '1rem 0'
            }}></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '1.125rem', fontWeight: '600' }}>
                Reste à payer
              </span>
              <span style={{
                fontSize: '1.75rem',
                fontWeight: '800',
                color: isPaid ? 'var(--success)' : 'var(--primary)'
              }}>
                {formatCurrency(paymentInfo.remainingAmount)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '1rem' }}>
            {!isPaid && (
              <Button
                onClick={() => setShowPaymentForm(true)}
                style={{
                  flex: 1,
                  padding: '1rem',
                  fontSize: '1.125rem',
                  fontWeight: '700',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                }}
              >
                <CreditCard size={20} />
                Effectuer un paiement
              </Button>
            )}

            <Button
              onClick={handleDownload}
              variant="secondary"
              style={{ padding: '1rem' }}
            >
              <Download size={20} />
            </Button>
          </div>

          {isPaid && (
            <div style={{
              textAlign: 'center',
              padding: '1.5rem',
              backgroundColor: '#F0FDF4',
              borderRadius: 'var(--radius-lg)',
              border: '2px solid var(--success)',
              marginTop: '1rem'
            }}>
              <CheckCircle2 size={48} color="var(--success)" style={{ margin: '0 auto 1rem' }} />
              <p style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--success)' }}>
                Facture entièrement payée
              </p>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                Merci pour votre paiement !
              </p>
            </div>
          )}
        </Card>

        {/* Payment History */}
        {paymentInfo.payments.length > 0 && (
          <Card style={{ padding: '2rem' }}>
            <h3 style={{
              fontSize: '1.25rem',
              fontWeight: '700',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <Clock size={20} />
              Historique des paiements ({paymentInfo.paymentCount})
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {paymentInfo.payments.map((payment) => (
                <div
                  key={payment.id}
                  style={{
                    padding: '1.25rem',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-lg)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: payment.status === 'confirmed' ? '#F0FDF4' : 'white'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                      <CheckCircle2 size={18} color="var(--success)" />
                      <span style={{ fontWeight: '700', fontSize: '1.125rem' }}>
                        {formatCurrency(payment.amount)}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                      {getPaymentMethodLabel(payment.method)} {payment.accountNumber ? `- ${payment.accountNumber}` : ''}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {format(new Date(payment.paidAt), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                    </p>
                    {payment.transactionRef && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'monospace', marginTop: '0.25rem' }}>
                        Réf: {payment.transactionRef}
                      </p>
                    )}
                  </div>

                  <div style={{
                    padding: '0.5rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: payment.status === 'confirmed' ? 'var(--success)' : '#F59E0B',
                    color: 'white',
                    fontSize: '0.75rem',
                    fontWeight: '600'
                  }}>
                    {payment.status === 'confirmed' ? 'Confirmé' : 'En attente'}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Footer */}
        <div style={{
          textAlign: 'center',
          color: 'white',
          marginTop: '2rem',
          fontSize: '0.875rem',
          opacity: 0.8
        }}>
          <p>Propulsé par FNE Connect</p>
          <p style={{ marginTop: '0.5rem' }}>
            Des questions? Contactez {invoice.vendorName}
          </p>
        </div>
      </div>

      {/* Payment Form Modal */}
      {showPaymentForm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <Card style={{ padding: '2rem', maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Smartphone size={24} />
              Paiement Mobile Money
            </h3>

            {/* Payment Status */}
            {paymentStatus && (
              <div style={{
                padding: '1rem',
                borderRadius: 'var(--radius-lg)',
                marginBottom: '1.5rem',
                backgroundColor: paymentStatus.type === 'success' ? '#F0FDF4'
                  : paymentStatus.type === 'error' ? '#FEF2F2'
                  : '#FEF3C7',
                border: `1px solid ${paymentStatus.type === 'success' ? '#10B981'
                  : paymentStatus.type === 'error' ? '#EF4444'
                  : '#F59E0B'}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {paymentStatus.type === 'success' && <CheckCircle2 size={20} color="#10B981" />}
                  {paymentStatus.type === 'error' && <AlertCircle size={20} color="#EF4444" />}
                  {paymentStatus.type === 'pending' && <Spinner size="sm" color="current" />}
                  <span style={{ fontWeight: '600' }}>{paymentStatus.message}</span>
                </div>
              </div>
            )}

            {/* Amount */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                Montant à payer (FCFA)
              </label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                max={paymentInfo.remainingAmount}
                className="input"
                style={{ width: '100%', padding: '0.75rem' }}
              />
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                Maximum: {formatCurrency(paymentInfo.remainingAmount)}
              </p>
            </div>

            {/* Payment Methods */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                Méthode de paiement
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                {paymentMethods.map((method) => (
                  <button
                    key={method.code}
                    onClick={() => setSelectedMethod(method.code)}
                    style={{
                      padding: '1rem',
                      border: selectedMethod === method.code ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: selectedMethod === method.code ? 'var(--primary-lighter)' : 'white',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.2s'
                    }}
                  >
                    <Smartphone size={24} color={selectedMethod === method.code ? 'var(--primary)' : 'var(--text-muted)'} />
                    <span style={{ fontSize: '0.875rem', fontWeight: '500' }}>{method.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Phone Number */}
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                Numéro de téléphone
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="07 XX XX XX XX"
                className="input"
                style={{ width: '100%', padding: '0.75rem' }}
              />
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '1rem' }}>
              <Button
                onClick={() => {
                  setShowPaymentForm(false);
                  setPaymentStatus(null);
                }}
                variant="secondary"
                style={{ flex: 1 }}
                disabled={processing}
              >
                Annuler
              </Button>
              <Button
                onClick={handleInitiatePayment}
                style={{ flex: 1 }}
                disabled={processing || !selectedMethod || !phoneNumber}
              >
                {processing ? (
                  <>
                    <Spinner size="sm" color="white" />
                    Traitement...
                  </>
                ) : (
                  <>
                    <CreditCard size={18} />
                    Payer {formatCurrency(parseFloat(paymentAmount) || 0)}
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ClientPaymentPage;
