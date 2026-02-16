import React, { useState, useEffect } from 'react';
import Button from '../../../../components/ui/Button';
import { X, CreditCard, Search, AlertCircle, CheckCircle } from 'lucide-react';
import { formatCurrency } from '../../../../utils/financialUtils';
import paymentService from '../../../../services/paymentService';
import invoiceService from '../../../../services/invoiceService';
import showAlert from '../../../../utils/sweetAlert';

const RegisterPaymentModal = ({ isOpen, onClose, onSuccess }) => {
    const [step, setStep] = useState(1); // 1: Search invoice, 2: Payment details
    const [isProcessing, setIsProcessing] = useState(false);
    const [isSearching, setIsSearching] = useState(false);

    // Invoice search
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [selectedInvoice, setSelectedInvoice] = useState(null);

    // Payment form
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('wave');
    const [payerName, setPayerName] = useState('');
    const [payerPhone, setPayerPhone] = useState('');
    const [transactionRef, setTransactionRef] = useState('');
    const [notes, setNotes] = useState('');
    const [autoConfirm, setAutoConfirm] = useState(true);

    const paymentMethods = [
        { id: 'wave', name: 'Wave', color: '#00D9B7' },
        { id: 'orange_money', name: 'Orange Money', color: '#FF6600' },
        { id: 'mtn_momo', name: 'MTN MoMo', color: '#FFCC00' },
        { id: 'moov_money', name: 'Moov Money', color: '#0066CC' },
        { id: 'bank_transfer', name: 'Virement', color: 'var(--primary)' },
        { id: 'cash', name: 'Espèces', color: '#10B981' },
        { id: 'card', name: 'Carte', color: '#6366F1' },
    ];

    useEffect(() => {
        if (!isOpen) {
            // Reset form when modal closes
            setStep(1);
            setInvoiceNumber('');
            setSelectedInvoice(null);
            setAmount('');
            setMethod('wave');
            setPayerName('');
            setPayerPhone('');
            setTransactionRef('');
            setNotes('');
            setAutoConfirm(true);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const searchInvoice = async () => {
        if (!invoiceNumber.trim()) {
            showAlert.error('Erreur', 'Veuillez entrer un numéro de facture');
            return;
        }

        setIsSearching(true);
        try {
            // Search for invoice by number
            const response = await invoiceService.adminGetAll({ search: invoiceNumber.trim(), per_page: 10 });
            const invoices = response.data || [];

            // Find exact match
            const invoice = invoices.find(inv =>
                inv.invoice_number?.toLowerCase() === invoiceNumber.trim().toLowerCase()
            );

            if (!invoice) {
                showAlert.error('Non trouvée', 'Facture non trouvée');
                return;
            }

            // Check if invoice can receive payment
            if (invoice.status === 'paid') {
                showAlert.error('Déjà payée', 'Cette facture est déjà entièrement payée');
                return;
            }

            // Only FNE certified invoices can receive payments
            const allowedStatuses = ['fne_sent', 'fne_received'];
            if (!allowedStatuses.includes(invoice.status)) {
                showAlert.error('Statut invalide', 'Seules les factures avec statut "FNE Transmise" ou "FNE Reçu" peuvent recevoir des paiements.');
                return;
            }

            setSelectedInvoice(invoice);
            setPayerName(invoice.client?.name || invoice.client_name || '');
            setPayerPhone(invoice.client?.phone || invoice.client_phone || '');

            // Calculate remaining amount
            const paidAmount = invoice.paid_amount || 0;
            const remainingAmount = (invoice.total_ttc || 0) - paidAmount;
            setAmount(remainingAmount.toString());

            setStep(2);
        } catch (error) {
            showAlert.error('Erreur', error.message || 'Erreur lors de la recherche de la facture');
        } finally {
            setIsSearching(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const paymentAmount = parseFloat(amount);

        if (!paymentAmount || paymentAmount <= 0) {
            showAlert.error('Erreur', 'Veuillez entrer un montant valide');
            return;
        }

        const paidAmount = selectedInvoice.paid_amount || 0;
        const remainingAmount = (selectedInvoice.total_ttc || 0) - paidAmount;

        if (paymentAmount > remainingAmount) {
            showAlert.error('Erreur', `Le montant dépasse le solde restant (${formatCurrency(remainingAmount)})`);
            return;
        }

        setIsProcessing(true);
        showAlert.loading('Enregistrement en cours', 'Veuillez patienter...');

        try {
            await paymentService.adminCreate({
                invoice_id: selectedInvoice.id,
                amount: paymentAmount,
                method: method,
                payer_name: payerName || undefined,
                payer_phone: payerPhone || undefined,
                transaction_ref: transactionRef || undefined,
                notes: notes || undefined,
                auto_confirm: autoConfirm,
            });

            await showAlert.success(
                'Paiement enregistré',
                autoConfirm
                    ? `Paiement client de ${formatCurrency(paymentAmount)} enregistré et confirmé. Montant intégral crédité au solde du vendeur.`
                    : `Paiement client de ${formatCurrency(paymentAmount)} enregistré en attente de confirmation.`
            );

            if (onSuccess) {
                onSuccess();
            }
            onClose();
        } catch (error) {
            await showAlert.error('Erreur', error.message || 'Erreur lors de l\'enregistrement du paiement');
        } finally {
            setIsProcessing(false);
        }
    };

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
            padding: '1rem'
        }}>
            <div
                className="fade-in"
                style={{
                    backgroundColor: 'white',
                    borderRadius: 'var(--radius-xl)',
                    maxWidth: '600px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    boxShadow: 'var(--shadow-xl)',
                    position: 'relative',
                    border: '1px solid var(--border-color)'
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
                        style={{
                            position: 'absolute',
                            top: '1.25rem',
                            right: '1.25rem',
                            background: 'var(--bg-main)',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '0.5rem',
                            borderRadius: '50%',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s'
                        }}
                        className="hover-lift"
                    >
                        <X size={18} />
                    </button>

                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '20px',
                        backgroundColor: 'var(--success-lighter)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1.25rem',
                        transform: 'rotate(-5deg)'
                    }}>
                        <CreditCard size={32} color="var(--success)" />
                    </div>

                    <h2 style={{
                        fontSize: '1.5rem',
                        fontWeight: '800',
                        color: 'var(--text-main)',
                        letterSpacing: '-0.025em',
                        marginBottom: '0.5rem'
                    }}>
                        Enregistrer un Paiement
                    </h2>

                    <p style={{
                        color: 'var(--text-secondary)',
                        fontSize: '0.9375rem'
                    }}>
                        {step === 1 ? 'Recherchez la facture concernée' : 'Renseignez les détails du paiement'}
                    </p>
                </div>

                {/* Content */}
                <div style={{ padding: '2rem' }}>
                    {step === 1 ? (
                        /* Step 1: Search Invoice */
                        <div>
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    marginBottom: '0.75rem',
                                    color: 'var(--text-main)'
                                }}>
                                    Numéro de facture
                                </label>
                                <div style={{ display: 'flex', gap: '0.75rem' }}>
                                    <input
                                        type="text"
                                        value={invoiceNumber}
                                        onChange={(e) => setInvoiceNumber(e.target.value)}
                                        placeholder="Ex: FNE-2024-001234"
                                        className="input-field"
                                        style={{ flex: 1, height: '50px' }}
                                        onKeyDown={(e) => e.key === 'Enter' && searchInvoice()}
                                    />
                                    <Button
                                        type="button"
                                        onClick={searchInvoice}
                                        disabled={isSearching}
                                        style={{ height: '50px', paddingLeft: '1.5rem', paddingRight: '1.5rem' }}
                                    >
                                        {isSearching ? 'Recherche...' : <><Search size={18} /> Rechercher</>}
                                    </Button>
                                </div>
                            </div>

                            <div style={{
                                padding: '1rem',
                                backgroundColor: '#FEF3C7',
                                borderRadius: 'var(--radius-lg)',
                                border: '1px solid #F59E0B'
                            }}>
                                <p style={{ fontSize: '0.875rem', color: '#92400E', textAlign: 'center', margin: 0 }}>
                                    <strong>Note :</strong> Seules les factures avec statut <strong>"FNE Transmise"</strong> ou <strong>"FNE Reçu"</strong> peuvent recevoir des paiements.
                                </p>
                            </div>
                        </div>
                    ) : (
                        /* Step 2: Payment Details */
                        <form onSubmit={handleSubmit}>
                            {/* Invoice Summary */}
                            <div style={{
                                backgroundColor: 'var(--bg-main)',
                                borderRadius: 'var(--radius-lg)',
                                padding: '1.25rem',
                                marginBottom: '2rem',
                                border: '1px solid var(--border-color)'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Facture</span>
                                    <span style={{ fontWeight: '600' }}>{selectedInvoice.invoice_number}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Client</span>
                                    <span style={{ fontWeight: '600' }}>{selectedInvoice.client?.name || selectedInvoice.client_name || 'N/A'}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Vendeur</span>
                                    <span style={{ fontWeight: '600' }}>{selectedInvoice.vendor?.company_name || 'N/A'}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Montant total</span>
                                    <span style={{ fontWeight: '700' }}>{formatCurrency(selectedInvoice.total_ttc)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Déjà payé</span>
                                    <span style={{ fontWeight: '600', color: 'var(--success)' }}>{formatCurrency(selectedInvoice.paid_amount || 0)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Reste à payer</span>
                                    <span style={{ fontWeight: '700', color: 'var(--warning)' }}>
                                        {formatCurrency((selectedInvoice.total_ttc || 0) - (selectedInvoice.paid_amount || 0))}
                                    </span>
                                </div>
                            </div>

                            {/* Info about commission */}
                            <div style={{
                                padding: '0.875rem',
                                backgroundColor: '#DBEAFE',
                                borderRadius: 'var(--radius-md)',
                                border: '1px solid #93C5FD',
                                marginBottom: '1.5rem',
                                display: 'flex',
                                alignItems: 'start',
                                gap: '0.75rem'
                            }}>
                                <AlertCircle size={18} color="#2563EB" style={{ marginTop: '2px', flexShrink: 0 }} />
                                <p style={{ fontSize: '0.8125rem', color: '#1E40AF', margin: 0, lineHeight: '1.4' }}>
                                    <strong>Note :</strong> Le montant intégral sera crédité au solde du vendeur. La commission FNE a déjà été prélevée lors de la création/certification de la facture.
                                </p>
                            </div>

                            {/* Amount */}
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    marginBottom: '0.75rem',
                                    color: 'var(--text-main)'
                                }}>
                                    Montant reçu (FCFA) *
                                </label>
                                <input
                                    type="number"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="0"
                                    className="input-field"
                                    style={{ height: '50px', fontSize: '1.25rem', fontWeight: '600' }}
                                    disabled={isProcessing}
                                />
                            </div>

                            {/* Payment Method */}
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    marginBottom: '0.75rem',
                                    color: 'var(--text-main)'
                                }}>
                                    Méthode de paiement *
                                </label>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    {paymentMethods.map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => !isProcessing && setMethod(m.id)}
                                            style={{
                                                padding: '0.5rem 1rem',
                                                border: method === m.id ? `2px solid ${m.color}` : '2px solid var(--border-color)',
                                                borderRadius: 'var(--radius-md)',
                                                cursor: isProcessing ? 'not-allowed' : 'pointer',
                                                backgroundColor: method === m.id ? `${m.color}15` : 'white',
                                                color: method === m.id ? m.color : 'var(--text-secondary)',
                                                fontSize: '0.8125rem',
                                                fontWeight: '600',
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            {m.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Payer Info */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: '0.875rem',
                                        fontWeight: '600',
                                        marginBottom: '0.5rem',
                                        color: 'var(--text-main)'
                                    }}>
                                        Nom du payeur
                                    </label>
                                    <input
                                        type="text"
                                        value={payerName}
                                        onChange={(e) => setPayerName(e.target.value)}
                                        placeholder="Nom complet"
                                        className="input-field"
                                        style={{ height: '44px' }}
                                        disabled={isProcessing}
                                    />
                                </div>
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: '0.875rem',
                                        fontWeight: '600',
                                        marginBottom: '0.5rem',
                                        color: 'var(--text-main)'
                                    }}>
                                        Téléphone du payeur
                                    </label>
                                    <input
                                        type="text"
                                        value={payerPhone}
                                        onChange={(e) => setPayerPhone(e.target.value)}
                                        placeholder="+225 XX XX XX XX"
                                        className="input-field"
                                        style={{ height: '44px' }}
                                        disabled={isProcessing}
                                    />
                                </div>
                            </div>

                            {/* Transaction Reference */}
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    marginBottom: '0.5rem',
                                    color: 'var(--text-main)'
                                }}>
                                    Référence de transaction
                                </label>
                                <input
                                    type="text"
                                    value={transactionRef}
                                    onChange={(e) => setTransactionRef(e.target.value)}
                                    placeholder="Numéro de transaction mobile money ou bancaire"
                                    className="input-field"
                                    style={{ height: '44px' }}
                                    disabled={isProcessing}
                                />
                            </div>

                            {/* Notes */}
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{
                                    display: 'block',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    marginBottom: '0.5rem',
                                    color: 'var(--text-main)'
                                }}>
                                    Notes
                                </label>
                                <textarea
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Informations complémentaires..."
                                    className="input-field"
                                    style={{ height: '70px', resize: 'none', paddingTop: '0.75rem' }}
                                    disabled={isProcessing}
                                />
                            </div>

                            {/* Auto Confirm */}
                            <div style={{
                                marginBottom: '1.5rem',
                                padding: '1rem',
                                backgroundColor: autoConfirm ? '#F0FDF4' : '#FFF7ED',
                                borderRadius: 'var(--radius-lg)',
                                border: autoConfirm ? '1px solid #BBF7D0' : '1px solid #FED7AA'
                            }}>
                                <label style={{ display: 'flex', alignItems: 'start', gap: '0.75rem', cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={autoConfirm}
                                        onChange={(e) => setAutoConfirm(e.target.checked)}
                                        style={{ marginTop: '4px' }}
                                        disabled={isProcessing}
                                    />
                                    <div>
                                        <span style={{ fontWeight: '600', color: autoConfirm ? '#166534' : '#9A3412' }}>
                                            {autoConfirm ? 'Confirmer automatiquement' : 'Mettre en attente de confirmation'}
                                        </span>
                                        <p style={{ fontSize: '0.8125rem', color: autoConfirm ? '#15803D' : '#C2410C', marginTop: '0.25rem' }}>
                                            {autoConfirm
                                                ? 'Le paiement sera confirmé immédiatement et le solde du vendeur sera crédité.'
                                                : 'Le paiement restera en attente jusqu\'à confirmation manuelle.'}
                                        </p>
                                    </div>
                                </label>
                            </div>

                            {/* Actions */}
                            <div style={{ display: 'flex', gap: '1rem' }}>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setStep(1)}
                                    style={{ flex: 1, height: '54px' }}
                                    disabled={isProcessing}
                                >
                                    Retour
                                </Button>
                                <Button
                                    type="submit"
                                    style={{ flex: 1, height: '54px' }}
                                    disabled={isProcessing || !amount}
                                >
                                    {isProcessing ? 'Enregistrement...' : 'Enregistrer le Paiement'}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RegisterPaymentModal;
