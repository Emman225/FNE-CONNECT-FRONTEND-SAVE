import React, { useState, useEffect } from 'react';
import Button from '../ui/Button';
import { X, Wallet, Smartphone, CreditCard, Landmark, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { formatCurrency } from '../../utils/financialUtils';
import { useCommissionPaymentMethods } from '../../hooks/useCommissionPaymentMethods';
import payoutService from '../../services/payoutService';
import showAlert from '../../utils/sweetAlert';

interface NewPayoutModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    vendorBalance: number;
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

const NewPayoutModal: React.FC<NewPayoutModalProps> = ({
    isOpen,
    onClose,
    onSuccess,
    vendorBalance
}) => {
    const { methods: paymentMethods, loading: loadingMethods } = useCommissionPaymentMethods();
    const [selectedMethod, setSelectedMethod] = useState('');
    const [accountInfo, setAccountInfo] = useState('');
    const [amount, setAmount] = useState('');
    const [notes, setNotes] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [errors, setErrors] = useState<{ amount?: string; accountInfo?: string }>({});

    // Set default selected method when methods load
    useEffect(() => {
        if (paymentMethods.length > 0 && !selectedMethod) {
            setSelectedMethod(paymentMethods[0].id);
        }
    }, [paymentMethods, selectedMethod]);

    // Reset form when modal opens
    useEffect(() => {
        if (isOpen) {
            setAmount('');
            setAccountInfo('');
            setNotes('');
            setErrors({});
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const numericAmount = parseFloat(amount) || 0;
    const currentMethod = paymentMethods.find(m => m.id === selectedMethod);

    const validateForm = (): boolean => {
        const newErrors: { amount?: string; accountInfo?: string } = {};

        if (!amount || numericAmount <= 0) {
            newErrors.amount = 'Veuillez entrer un montant valide';
        } else if (numericAmount > vendorBalance) {
            newErrors.amount = 'Le montant dépasse votre solde disponible';
        } else if (numericAmount < 1000) {
            newErrors.amount = 'Le montant minimum de retrait est de 1 000 FCFA';
        }

        if (!accountInfo.trim()) {
            newErrors.accountInfo = 'Veuillez renseigner les informations du compte';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validateForm()) return;

        setIsProcessing(true);

        try {
            await payoutService.create({
                amount: numericAmount,
                method: selectedMethod as 'wave' | 'orange_money' | 'mtn_momo' | 'moov_money' | 'bank_transfer',
                account_number: accountInfo,
                notes: notes || undefined
            });

            await showAlert.success(
                'Demande envoyée',
                'Votre demande de retrait a été envoyée et sera traitée sous 24-48h.'
            );

            onSuccess();
        } catch (error: any) {
            console.error('Payout creation error:', error);
            await showAlert.error(
                'Erreur',
                error.message || 'Erreur lors de la création de la demande de retrait'
            );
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
                        background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1.25rem',
                        transform: 'rotate(-5deg)',
                        boxShadow: '0 8px 16px rgba(5, 150, 105, 0.3)'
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
                        Nouveau Retrait
                    </h2>

                    <p style={{
                        color: 'var(--text-secondary)',
                        fontSize: '0.9375rem',
                        lineHeight: '1.5'
                    }}>
                        Demandez un retrait de votre solde disponible
                    </p>
                </div>

                {/* Content */}
                <div style={{ padding: '2rem' }}>
                    {/* Balance Display */}
                    <div style={{
                        backgroundColor: '#ECFDF5',
                        border: '1px solid #10B981',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.25rem',
                        marginBottom: '2rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: '#065F46', marginBottom: '0.25rem' }}>
                                Solde disponible
                            </p>
                            <p style={{ fontSize: '1.5rem', fontWeight: '800', color: '#059669' }}>
                                {formatCurrency(vendorBalance)}
                            </p>
                        </div>
                        <CheckCircle size={32} color="#10B981" />
                    </div>

                    {/* Amount Input */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.875rem',
                            fontWeight: '600',
                            marginBottom: '0.75rem',
                            color: 'var(--text-main)'
                        }}>
                            Montant à retirer (FCFA)
                        </label>
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => {
                                setAmount(e.target.value);
                                setErrors(prev => ({ ...prev, amount: undefined }));
                            }}
                            placeholder="Ex: 50000"
                            disabled={isProcessing}
                            min="1000"
                            max={vendorBalance}
                            style={{
                                width: '100%',
                                padding: '0.875rem 1rem',
                                border: errors.amount ? '2px solid var(--danger)' : '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                fontSize: '1.125rem',
                                fontWeight: '600',
                                transition: 'all 0.2s',
                                opacity: isProcessing ? 0.6 : 1
                            }}
                            className="input-field"
                        />
                        {errors.amount && (
                            <p style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginTop: '0.5rem' }}>
                                {errors.amount}
                            </p>
                        )}
                        <div style={{
                            display: 'flex',
                            gap: '0.5rem',
                            marginTop: '0.75rem',
                            flexWrap: 'wrap'
                        }}>
                            {[10000, 25000, 50000, 100000].map(preset => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setAmount(String(Math.min(preset, vendorBalance)))}
                                    disabled={isProcessing || preset > vendorBalance}
                                    style={{
                                        padding: '0.5rem 1rem',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-color)',
                                        backgroundColor: 'var(--bg-main)',
                                        cursor: preset > vendorBalance ? 'not-allowed' : 'pointer',
                                        fontSize: '0.8125rem',
                                        fontWeight: '500',
                                        opacity: preset > vendorBalance ? 0.5 : 1,
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    {formatCurrency(preset)}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setAmount(String(vendorBalance))}
                                disabled={isProcessing || vendorBalance <= 0}
                                style={{
                                    padding: '0.5rem 1rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid #059669',
                                    backgroundColor: '#ECFDF5',
                                    color: '#059669',
                                    cursor: vendorBalance <= 0 ? 'not-allowed' : 'pointer',
                                    fontSize: '0.8125rem',
                                    fontWeight: '600',
                                    transition: 'all 0.2s'
                                }}
                            >
                                Tout retirer
                            </button>
                        </div>
                    </div>

                    {/* Payment Method Selection */}
                    <div style={{ marginBottom: '1.5rem' }}>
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
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.875rem',
                            fontWeight: '600',
                            marginBottom: '0.75rem',
                            color: 'var(--text-main)'
                        }}>
                            {currentMethod?.label || 'Numéro de compte'}
                        </label>
                        <input
                            type="text"
                            value={accountInfo}
                            onChange={(e) => {
                                setAccountInfo(e.target.value);
                                setErrors(prev => ({ ...prev, accountInfo: undefined }));
                            }}
                            placeholder={currentMethod?.placeholder || '+225 XX XX XX XX'}
                            disabled={isProcessing}
                            style={{
                                width: '100%',
                                padding: '0.875rem 1rem',
                                border: errors.accountInfo ? '2px solid var(--danger)' : '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                fontSize: '0.9375rem',
                                transition: 'all 0.2s',
                                opacity: isProcessing ? 0.6 : 1
                            }}
                            className="input-field"
                        />
                        {errors.accountInfo && (
                            <p style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginTop: '0.5rem' }}>
                                {errors.accountInfo}
                            </p>
                        )}
                    </div>

                    {/* Notes */}
                    <div style={{ marginBottom: '2rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.875rem',
                            fontWeight: '600',
                            marginBottom: '0.75rem',
                            color: 'var(--text-main)'
                        }}>
                            Notes (optionnel)
                        </label>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Ajouter une note pour votre demande..."
                            disabled={isProcessing}
                            rows={2}
                            style={{
                                width: '100%',
                                padding: '0.875rem 1rem',
                                border: '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                fontSize: '0.9375rem',
                                transition: 'all 0.2s',
                                opacity: isProcessing ? 0.6 : 1,
                                resize: 'none'
                            }}
                            className="input-field"
                        />
                    </div>

                    {/* Info Alert */}
                    <div style={{
                        backgroundColor: '#DBEAFE',
                        border: '1px solid #93C5FD',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1rem',
                        marginBottom: '2rem',
                        display: 'flex',
                        alignItems: 'start',
                        gap: '0.75rem'
                    }}>
                        <AlertCircle size={20} color="#1D4ED8" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                            <p style={{ fontSize: '0.875rem', color: '#1E3A8A', lineHeight: '1.5', margin: 0 }}>
                                Les demandes de retrait sont traitées sous <strong>24-48h ouvrées</strong>.
                                Assurez-vous que les informations de votre compte sont correctes.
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
                            onClick={handleSubmit}
                            style={{
                                flex: 2,
                                height: '54px',
                                background: isProcessing || numericAmount <= 0
                                    ? 'var(--text-secondary)'
                                    : 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                fontWeight: '700'
                            }}
                            disabled={isProcessing || numericAmount <= 0}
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
                                `Demander ${numericAmount > 0 ? formatCurrency(numericAmount) : ''}`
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

export default NewPayoutModal;
