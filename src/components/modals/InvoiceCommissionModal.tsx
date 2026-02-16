import React, { useState, useEffect } from 'react';
import Button from '../ui/Button';
import { X, Wallet, Smartphone, Landmark, CreditCard, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { formatCurrency } from '../../utils/financialUtils';
import type { InvoiceFormData } from '../../types/invoice.types';
import { useCommissionPaymentMethods } from '../../hooks/useCommissionPaymentMethods';
import invoiceService from '../../services/invoiceService';

interface InvoiceCommissionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPaymentSuccess: (paymentMethod: string, transactionRef: string) => void;
    invoice: InvoiceFormData;
    commissionRate: number; // Required - loaded from vendor profile
    invoiceId?: string; // For API call when finalizing draft
}

// Map icon names to components
const getIconComponent = (iconName: string) => {
    switch (iconName) {
        case 'smartphone':
            return <Smartphone size={24} />;
        case 'credit-card':
            return <CreditCard size={24} />;
        case 'landmark':
            return <Landmark size={24} />;
        default:
            return <Smartphone size={24} />;
    }
};

const InvoiceCommissionModal: React.FC<InvoiceCommissionModalProps> = ({
    isOpen,
    onClose,
    onPaymentSuccess,
    invoice,
    commissionRate,
    invoiceId
}) => {
    const { methods: paymentMethods, loading: loadingMethods } = useCommissionPaymentMethods();
    const [selectedMethod, setSelectedMethod] = useState('');
    const [accountInfo, setAccountInfo] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);

    // Set default selected method when methods load
    useEffect(() => {
        if (paymentMethods.length > 0 && !selectedMethod) {
            setSelectedMethod(paymentMethods[0].id);
        }
    }, [paymentMethods, selectedMethod]);

    if (!isOpen) return null;

    // Calcul de la commission
    const invoiceTotal = invoice.totals.totalTTC;
    const commissionAmount = invoiceTotal * commissionRate;

    const handlePayment = async () => {
        if (!accountInfo.trim()) {
            alert('Veuillez renseigner les informations du compte.');
            return;
        }

        setIsProcessing(true);

        try {
            // Generate transaction reference
            const transactionRef = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

            // If we have an invoice ID, call the API to finalize
            if (invoiceId) {
                await invoiceService.finalize(invoiceId, {
                    payment_method: selectedMethod,
                    transaction_ref: transactionRef
                });
            }

            onPaymentSuccess(selectedMethod, transactionRef);
        } catch (error) {
            console.error('Payment error:', error);
            alert('Erreur lors du traitement du paiement. Veuillez réessayer.');
        } finally {
            setIsProcessing(false);
        }
    };

    const currentMethod = paymentMethods.find(m => m.id === selectedMethod);

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
            animation: 'fadeIn 0.2s ease-out'
        }}>
            <div
                style={{
                    backgroundColor: 'white',
                    borderRadius: 'var(--radius-xl)',
                    maxWidth: '600px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    boxShadow: 'var(--shadow-xl)',
                    position: 'relative',
                    border: '1px solid var(--border-color)',
                    animation: 'slideUp 0.3s ease-out'
                }}
            >
                {/* Header */}
                <div style={{
                    padding: '2rem',
                    borderBottom: '1px solid var(--border-color)',
                    position: 'sticky',
                    top: 0,
                    backgroundColor: 'white',
                    zIndex: 1,
                    textAlign: 'center'
                }}>
                    <button
                        onClick={onClose}
                        disabled={isProcessing}
                        style={{
                            position: 'absolute',
                            top: '1.25rem',
                            right: '1.25rem',
                            background: 'var(--bg-main)',
                            border: 'none',
                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                            padding: '0.5rem',
                            borderRadius: '50%',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s',
                            opacity: isProcessing ? 0.5 : 1
                        }}
                    >
                        <X size={18} />
                    </button>

                    <div style={{
                        width: '72px',
                        height: '72px',
                        borderRadius: '20px',
                        background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1.25rem',
                        transform: 'rotate(-5deg)',
                        boxShadow: '0 8px 16px rgba(245, 158, 11, 0.3)'
                    }}>
                        <Wallet size={36} color="white" />
                    </div>

                    <h2 style={{
                        fontSize: '1.5rem',
                        fontWeight: '800',
                        color: 'var(--text-main)',
                        letterSpacing: '-0.025em',
                        marginBottom: '0.5rem'
                    }}>
                        Commission FNE Connect
                    </h2>

                    <p style={{
                        color: 'var(--text-secondary)',
                        fontSize: '0.9375rem',
                        lineHeight: '1.5'
                    }}>
                        Payez la commission pour générer et envoyer votre facture
                    </p>
                </div>

                {/* Content */}
                <div style={{ padding: '2rem' }}>
                    {/* Alert Info */}
                    <div style={{
                        backgroundColor: '#FEF3C7',
                        border: '1px solid #F59E0B',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1rem',
                        marginBottom: '2rem',
                        display: 'flex',
                        alignItems: 'start',
                        gap: '0.75rem'
                    }}>
                        <AlertCircle size={20} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                            <p style={{ fontSize: '0.875rem', color: '#92400E', lineHeight: '1.5', margin: 0 }}>
                                La commission est payée <strong>une seule fois</strong> lors de la génération de la facture.
                                Elle permet de couvrir les frais de plateforme et de transaction.
                            </p>
                        </div>
                    </div>

                    {/* Invoice & Commission Details */}
                    <div style={{
                        backgroundColor: 'var(--bg-main)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.5rem',
                        marginBottom: '2rem',
                        border: '1px solid var(--border-color)'
                    }}>
                        <h3 style={{
                            fontSize: '0.875rem',
                            fontWeight: '700',
                            marginBottom: '1rem',
                            color: 'var(--text-secondary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em'
                        }}>
                            Détails de la Commission
                        </h3>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>Client</span>
                                <span style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '0.9375rem' }}>
                                    {invoice.clientInfo.clientName}
                                </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>Montant facture</span>
                                <span style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '0.9375rem' }}>
                                    {formatCurrency(invoiceTotal, invoice.clientInfo.currency)}
                                </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>Taux de commission</span>
                                <span style={{
                                    fontWeight: '600',
                                    color: '#D97706',
                                    fontSize: '0.9375rem',
                                    backgroundColor: '#FEF3C7',
                                    padding: '0.25rem 0.75rem',
                                    borderRadius: 'var(--radius-sm)'
                                }}>
                                    {(commissionRate * 100).toFixed(1)}%
                                </span>
                            </div>

                            <div style={{
                                borderTop: '2px solid var(--border-color)',
                                marginTop: '0.5rem',
                                paddingTop: '1rem',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <span style={{ fontWeight: '700', color: 'var(--text-main)', fontSize: '1rem' }}>
                                    Commission à payer
                                </span>
                                <span style={{
                                    fontSize: '1.5rem',
                                    fontWeight: '800',
                                    color: '#D97706',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem'
                                }}>
                                    {formatCurrency(commissionAmount, invoice.clientInfo.currency)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Payment Method Selection */}
                    <div style={{ marginBottom: '2rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.875rem',
                            fontWeight: '700',
                            marginBottom: '1rem',
                            color: 'var(--text-main)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em'
                        }}>
                            Méthode de Paiement
                        </label>
                        {loadingMethods ? (
                            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                                <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-secondary)' }} />
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                {paymentMethods.map((method) => (
                                    <button
                                        key={method.id}
                                        type="button"
                                        onClick={() => !isProcessing && setSelectedMethod(method.id)}
                                        disabled={isProcessing}
                                        style={{
                                            padding: '1.25rem',
                                            border: selectedMethod === method.id
                                                ? `2px solid ${method.color}`
                                                : '2px solid var(--border-color)',
                                            borderRadius: 'var(--radius-lg)',
                                            backgroundColor: selectedMethod === method.id ? `${method.color}08` : 'white',
                                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                                            transition: 'all 0.2s',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.75rem',
                                            opacity: isProcessing ? 0.6 : 1
                                        }}
                                    >
                                        <div style={{
                                            color: selectedMethod === method.id ? method.color : 'var(--text-secondary)',
                                            transition: 'all 0.2s'
                                        }}>
                                            {getIconComponent(method.icon)}
                                        </div>
                                        <span style={{
                                            fontSize: '0.875rem',
                                            fontWeight: '600',
                                            color: selectedMethod === method.id ? 'var(--text-main)' : 'var(--text-secondary)',
                                            textAlign: 'center'
                                        }}>
                                            {method.name}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Account Info Input */}
                    <div style={{ marginBottom: '2rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.875rem',
                            fontWeight: '600',
                            marginBottom: '0.75rem',
                            color: 'var(--text-main)'
                        }}>
                            {currentMethod?.label}
                        </label>
                        <input
                            type="text"
                            value={accountInfo}
                            onChange={(e) => setAccountInfo(e.target.value)}
                            placeholder={currentMethod?.placeholder}
                            disabled={isProcessing}
                            style={{
                                width: '100%',
                                padding: '0.875rem 1rem',
                                border: '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                fontSize: '0.9375rem',
                                transition: 'all 0.2s',
                                opacity: isProcessing ? 0.6 : 1
                            }}
                            className="input-field"
                        />
                        <div style={{
                            marginTop: '0.75rem',
                            display: 'flex',
                            alignItems: 'start',
                            gap: '0.5rem',
                            padding: '0.75rem',
                            backgroundColor: '#DBEAFE',
                            borderRadius: 'var(--radius-md)',
                            border: '1px solid #93C5FD'
                        }}>
                            <CheckCircle size={16} color="#1D4ED8" style={{ marginTop: '2px', flexShrink: 0 }} />
                            <p style={{ fontSize: '0.75rem', color: '#1E3A8A', lineHeight: '1.5', margin: 0 }}>
                                Vos informations sont sécurisées et ne seront utilisées que pour le traitement du paiement.
                            </p>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            style={{ flex: 1, height: '54px' }}
                            disabled={isProcessing}
                        >
                            Annuler
                        </Button>
                        <Button
                            type="button"
                            onClick={handlePayment}
                            style={{
                                flex: 2,
                                height: '54px',
                                background: isProcessing
                                    ? 'var(--text-secondary)'
                                    : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                                fontWeight: '700'
                            }}
                            disabled={isProcessing || !accountInfo.trim()}
                        >
                            {isProcessing ? (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span className="spinner" style={{
                                        width: '16px',
                                        height: '16px',
                                        border: '2px solid white',
                                        borderTopColor: 'transparent',
                                        borderRadius: '50%',
                                        animation: 'spin 0.6s linear infinite'
                                    }} />
                                    Traitement en cours...
                                </span>
                            ) : (
                                `Payer ${formatCurrency(commissionAmount, invoice.clientInfo.currency)}`
                            )}
                        </Button>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUp {
                    from {
                        opacity: 0;
                        transform: translateY(20px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default InvoiceCommissionModal;
