import React, { useState } from 'react';
import Button from '../../../../components/ui/Button';
import { FileText, ArrowRight, X, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../../context/NotificationContext';
import invoiceService from '../../../../services/invoiceService';

const PAYMENT_METHODS = [
    { value: 'wave', label: 'Wave' },
    { value: 'orange_money', label: 'Orange Money' },
    { value: 'mtn_momo', label: 'MTN MoMo' },
    { value: 'moov_money', label: 'Moov Money' },
    { value: 'card', label: 'Carte bancaire' },
    { value: 'balance', label: 'Solde disponible' },
];

const DocumentTransformModal = ({ isOpen, onClose, document, transformType, onSuccess }) => {
    const navigate = useNavigate();
    const { showSuccess, showError, showLoading, dismissToast } = useNotifications();
    const [isTransforming, setIsTransforming] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('wave');
    const [transactionRef, setTransactionRef] = useState('');

    if (!isOpen || !document) return null;

    const getTransformInfo = () => {
        if (transformType === 'quote-to-proforma') {
            return {
                title: 'Transformer en Proforma',
                description: 'Voulez-vous transformer ce devis en facture proforma ?',
                from: 'Devis',
                to: 'Proforma',
                targetType: 'proforma',
                toPrefix: 'PRO',
                requiresCommission: false,
                redirectPath: '/dashboard/proformas'
            };
        } else if (transformType === 'quote-to-invoice') {
            return {
                title: 'Transformer en Facture',
                description: 'Voulez-vous transformer ce devis en facture ?',
                from: 'Devis',
                to: 'Facture',
                targetType: 'invoice',
                toPrefix: 'FAC',
                requiresCommission: true,
                redirectPath: '/dashboard/invoices'
            };
        } else if (transformType === 'proforma-to-invoice') {
            return {
                title: 'Transformer en Facture',
                description: 'Voulez-vous transformer cette proforma en facture ?',
                from: 'Proforma',
                to: 'Facture',
                targetType: 'invoice',
                toPrefix: 'FAC',
                requiresCommission: true,
                redirectPath: '/dashboard/invoices'
            };
        }
        return {};
    };

    const info = getTransformInfo();

    const handleTransform = async () => {
        // Validate commission payment if required
        if (info.requiresCommission && !transactionRef.trim()) {
            showError('Veuillez saisir la référence de la transaction');
            return;
        }

        setIsTransforming(true);
        const loadingToast = showLoading('Transformation en cours...');

        try {
            const commissionPayment = info.requiresCommission ? {
                payment_method: paymentMethod,
                transaction_ref: transactionRef
            } : undefined;

            const result = await invoiceService.convert(document.id, info.targetType, commissionPayment);

            dismissToast(loadingToast);

            const successMessage = info.targetType === 'invoice'
                ? `Facture créée avec succès ! En attente de vérification.`
                : `${info.to} créé(e) avec succès !`;

            showSuccess(successMessage);

            // Call onSuccess callback if provided
            if (onSuccess) {
                onSuccess(result);
            }

            onClose();
            navigate(info.redirectPath);

        } catch (error) {
            dismissToast(loadingToast);
            const errorMessage = error.response?.data?.message || 'Erreur lors de la transformation';
            showError(errorMessage);
        } finally {
            setIsTransforming(false);
        }
    };

    return (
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
            padding: '1rem'
        }}>
            <div style={{
                backgroundColor: 'white',
                borderRadius: 'var(--radius-lg)',
                maxWidth: '500px',
                width: '100%',
                padding: '2rem',
                boxShadow: 'var(--shadow-xl)',
                position: 'relative',
                maxHeight: '90vh',
                overflowY: 'auto'
            }}>
                {/* Close button */}
                <button
                    onClick={onClose}
                    style={{
                        position: 'absolute',
                        top: '1rem',
                        right: '1rem',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.5rem',
                        borderRadius: 'var(--radius-md)',
                        color: 'var(--text-secondary)'
                    }}
                    className="hover:bg-gray-100"
                >
                    <X size={20} />
                </button>

                {/* Icon */}
                <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--primary-lighter)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem'
                }}>
                    <FileText size={32} color="var(--primary)" />
                </div>

                {/* Title */}
                <h2 style={{
                    fontSize: '1.5rem',
                    fontWeight: '700',
                    textAlign: 'center',
                    marginBottom: '0.5rem',
                    color: 'var(--text-main)'
                }}>
                    {info.title}
                </h2>

                {/* Description */}
                <p style={{
                    textAlign: 'center',
                    color: 'var(--text-secondary)',
                    marginBottom: '1.5rem'
                }}>
                    {info.description}
                </p>

                {/* Document info */}
                <div style={{
                    backgroundColor: 'var(--bg-main)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1.5rem',
                    marginBottom: '1.5rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                {info.from}
                            </p>
                            <p style={{ fontWeight: '600', color: 'var(--text-main)' }}>
                                {document.invoice_number || document.id}
                            </p>
                        </div>
                        <ArrowRight size={24} color="var(--primary)" />
                        <div style={{ textAlign: 'right' }}>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                {info.to}
                            </p>
                            <p style={{ fontWeight: '600', color: 'var(--primary)' }}>
                                Nouveau
                            </p>
                        </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Client</span>
                            <span style={{ fontWeight: '500' }}>{document.client_name || document.client?.name}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Montant TTC</span>
                            <span style={{ fontWeight: '600', color: 'var(--primary)' }}>
                                {(document.total_ttc || document.totalTTC)?.toLocaleString('fr-FR')} FCFA
                            </span>
                        </div>
                    </div>
                </div>

                {/* Commission Payment Section (only for conversion to invoice) */}
                {info.requiresCommission && (
                    <div style={{
                        backgroundColor: '#fef3c7',
                        border: '1px solid #f59e0b',
                        borderRadius: 'var(--radius-md)',
                        padding: '1rem',
                        marginBottom: '1.5rem'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <CreditCard size={20} color="#d97706" />
                            <span style={{ fontWeight: '600', color: '#92400e' }}>Paiement de la commission</span>
                        </div>

                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                marginBottom: '0.5rem',
                                color: '#78350f'
                            }}>
                                Méthode de paiement
                            </label>
                            <select
                                value={paymentMethod}
                                onChange={(e) => setPaymentMethod(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    fontSize: '0.875rem',
                                    backgroundColor: 'white'
                                }}
                            >
                                {PAYMENT_METHODS.map(method => (
                                    <option key={method.value} value={method.value}>
                                        {method.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                marginBottom: '0.5rem',
                                color: '#78350f'
                            }}>
                                Référence de la transaction *
                            </label>
                            <input
                                type="text"
                                value={transactionRef}
                                onChange={(e) => setTransactionRef(e.target.value)}
                                placeholder="Ex: TXN-123456789"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    fontSize: '0.875rem'
                                }}
                            />
                        </div>
                    </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <Button
                        variant="outline"
                        onClick={onClose}
                        style={{ flex: 1 }}
                        disabled={isTransforming}
                    >
                        Annuler
                    </Button>
                    <Button
                        onClick={handleTransform}
                        style={{ flex: 1 }}
                        disabled={isTransforming}
                    >
                        {isTransforming ? 'Transformation...' : 'Confirmer'}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default DocumentTransformModal;
