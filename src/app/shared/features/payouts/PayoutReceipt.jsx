import React, { useState } from 'react';
import { Download, Printer, Mail, Loader2 } from 'lucide-react';
import { formatCurrency } from '../../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import Button from '../../../../components/ui/Button';
import payoutService from '../../../../services/payoutService';
import showAlert from '../../../../utils/sweetAlert';

const PayoutReceipt = ({ payout, showActions = true, isAdmin = false }) => {
    const [isDownloading, setIsDownloading] = useState(false);
    const [isSendingEmail, setIsSendingEmail] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);

    if (!payout) return null;

    const handleDownload = async () => {
        setIsDownloading(true);
        try {
            // Use admin or vendor endpoint based on context
            if (isAdmin) {
                await payoutService.downloadReceipt(payout.id, payout.reference);
            } else {
                await payoutService.vendorDownloadReceipt(payout.id, payout.reference);
            }
            showAlert.success('Téléchargement', 'Le reçu a été téléchargé avec succès.');
        } catch (error) {
            console.error('Error downloading receipt:', error);
            showAlert.error('Erreur', error.message || 'Erreur lors du téléchargement du reçu.');
        } finally {
            setIsDownloading(false);
        }
    };

    const handlePrint = async () => {
        setIsPrinting(true);
        try {
            // Open PDF in new tab for printing (with authentication)
            // Use admin or vendor endpoint based on context
            if (isAdmin) {
                await payoutService.openReceiptPdf(payout.id);
            } else {
                await payoutService.vendorOpenReceiptPdf(payout.id);
            }
        } catch (error) {
            console.error('Error opening PDF:', error);
            showAlert.error('Erreur', error.message || 'Erreur lors de l\'ouverture du PDF.');
        } finally {
            setIsPrinting(false);
        }
    };

    const handleSendEmail = async () => {
        const result = await showAlert.confirm(
            'Envoyer par email',
            `Envoyer le reçu de reversement par email au vendeur (${payout.vendor?.user?.email || 'email non disponible'}) ?`,
            'Envoyer'
        );

        if (result.isConfirmed) {
            setIsSendingEmail(true);
            showAlert.loading('Envoi en cours', 'Veuillez patienter...');

            try {
                await payoutService.sendReceiptEmail(payout.id);
                await showAlert.success('Email envoyé', 'Le reçu de reversement a été envoyé avec succès au vendeur.');
            } catch (error) {
                console.error('Error sending email:', error);
                await showAlert.error('Erreur', error.message || 'Erreur lors de l\'envoi de l\'email.');
            } finally {
                setIsSendingEmail(false);
            }
        }
    };

    // Format method name
    const formatMethod = (method) => {
        const methods = {
            'wave': 'Wave',
            'orange_money': 'Orange Money',
            'mtn_momo': 'MTN MoMo',
            'moov_money': 'Moov Money',
            'bank_transfer': 'Virement Bancaire'
        };
        return methods[method] || method;
    };

    return (
        <div
            className="printable-document"
            style={{
                maxWidth: '800px',
                margin: '0 auto',
                backgroundColor: 'white',
                borderRadius: '12px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                overflow: 'hidden'
            }}
        >
            {/* Header */}
            <div style={{
                background: 'linear-gradient(135deg, #059669 0%, #F59E0B 100%)',
                color: 'white',
                padding: '2rem',
                textAlign: 'center'
            }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                    Reçu de Reversement
                </h1>
                <p style={{ opacity: 0.9, fontSize: '0.875rem' }}>
                    FNE CONNECT - Portage Fiscal
                </p>
            </div>

            {/* Content */}
            <div style={{ padding: '2rem' }}>
                {/* Reference & Date */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '2rem',
                    paddingBottom: '1rem',
                    borderBottom: '2px solid #e5e7eb'
                }}>
                    <div>
                        <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                            Référence
                        </p>
                        <p style={{ fontSize: '1.25rem', fontWeight: '700', color: '#059669' }}>
                            {payout.reference}
                        </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                            Date de traitement
                        </p>
                        <p style={{ fontSize: '1rem', fontWeight: '600' }}>
                            {format(new Date(payout.completed_at || payout.processedAt || payout.created_at || payout.createdAt), 'dd MMMM yyyy', { locale: fr })}
                        </p>
                    </div>
                </div>

                {/* Vendor Info (if admin) */}
                {isAdmin && payout.vendor && (
                    <div style={{
                        backgroundColor: '#f0f9ff',
                        border: '1px solid #0ea5e9',
                        borderRadius: '8px',
                        padding: '1rem',
                        marginBottom: '2rem'
                    }}>
                        <p style={{ fontSize: '0.875rem', fontWeight: '600', color: '#0369a1', marginBottom: '0.5rem' }}>
                            Bénéficiaire
                        </p>
                        <p style={{ fontSize: '1rem', fontWeight: '700', color: '#111827' }}>
                            {payout.vendor.company_name || payout.vendor?.user?.name || 'N/A'}
                        </p>
                        <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                            N° Compte: {payout.vendor.account_number || 'N/A'}
                        </p>
                        {payout.vendor?.user?.email && (
                            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                                Email: {payout.vendor.user.email}
                            </p>
                        )}
                    </div>
                )}

                {/* Details */}
                <div style={{
                    backgroundColor: '#f9fafb',
                    borderRadius: '8px',
                    padding: '1.5rem',
                    marginBottom: '2rem'
                }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: '#111827' }}>
                        Détails du Reversement
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {payout.invoiceNumber && (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#6b7280' }}>Facture associée</span>
                                <span style={{ fontWeight: '600' }}>{payout.invoiceNumber}</span>
                            </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#6b7280' }}>Méthode de paiement</span>
                            <span style={{ fontWeight: '500' }}>
                                {formatMethod(payout.method)}
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#6b7280' }}>Compte bénéficiaire</span>
                            <span style={{ fontWeight: '500' }}>{payout.account_info || payout.accountNumber || 'N/A'}</span>
                        </div>
                        {payout.transaction_reference && (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#6b7280' }}>Référence transaction</span>
                                <span style={{ fontWeight: '500', fontFamily: 'monospace' }}>{payout.transaction_reference}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Amounts */}
                <div style={{
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                    padding: '1.5rem',
                    marginBottom: '2rem'
                }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: '#111827' }}>
                        Calcul du Reversement
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem' }}>
                            <span style={{ color: '#6b7280' }}>Montant brut</span>
                            <span style={{ fontWeight: '600' }}>{formatCurrency(payout.gross_amount || payout.grossAmount)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem' }}>
                            <span style={{ color: '#6b7280' }}>Commission FNE CONNECT (3%)</span>
                            <span style={{ fontWeight: '600', color: '#ef4444' }}>
                                -{formatCurrency(payout.commission_amount || payout.commissionAmount)}
                            </span>
                        </div>
                        <div style={{
                            borderTop: '2px solid #e5e7eb',
                            paddingTop: '0.75rem',
                            marginTop: '0.5rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827' }}>
                                    Montant net reversé
                                </span>
                                <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#059669' }}>
                                    {formatCurrency(payout.net_amount || payout.netAmount)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Status */}
                <div style={{
                    backgroundColor: payout.status === 'completed' ? '#d1fae5' : '#FEF3C7',
                    border: `1px solid ${payout.status === 'completed' ? '#059669' : '#F59E0B'}`,
                    borderRadius: '8px',
                    padding: '1rem',
                    marginBottom: '2rem',
                    textAlign: 'center'
                }}>
                    <p style={{
                        fontWeight: '600',
                        color: payout.status === 'completed' ? '#059669' : '#D97706',
                        fontSize: '1rem'
                    }}>
                        {payout.status === 'completed'
                            ? '✓ Reversement effectué avec succès'
                            : '⏳ Reversement en cours de traitement'
                        }
                    </p>
                    {payout.status === 'completed' && (payout.completed_at || payout.processedAt) && (
                        <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '0.25rem' }}>
                            Traité le {format(new Date(payout.completed_at || payout.processedAt), 'dd/MM/yyyy à HH:mm', { locale: fr })}
                        </p>
                    )}
                </div>

                {/* Actions */}
                {showActions && (
                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }} className="no-print">
                        <Button
                            variant="outline"
                            onClick={handlePrint}
                            disabled={isPrinting}
                        >
                            {isPrinting ? (
                                <><Loader2 size={18} className="animate-spin" /> Chargement...</>
                            ) : (
                                <><Printer size={18} /> Imprimer</>
                            )}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={handleDownload}
                            disabled={isDownloading}
                        >
                            {isDownloading ? (
                                <><Loader2 size={18} className="animate-spin" /> Téléchargement...</>
                            ) : (
                                <><Download size={18} /> Télécharger PDF</>
                            )}
                        </Button>
                        {isAdmin && (
                            <Button
                                onClick={handleSendEmail}
                                disabled={isSendingEmail}
                                style={{ backgroundColor: '#059669' }}
                            >
                                {isSendingEmail ? (
                                    <><Loader2 size={18} className="animate-spin" /> Envoi...</>
                                ) : (
                                    <><Mail size={18} /> Envoyer par email</>
                                )}
                            </Button>
                        )}
                    </div>
                )}

                {/* Footer */}
                <div style={{
                    marginTop: '3rem',
                    paddingTop: '1.5rem',
                    borderTop: '1px solid #e5e7eb',
                    textAlign: 'center',
                    fontSize: '0.75rem',
                    color: '#6b7280'
                }}>
                    <p>FNE CONNECT - Plateforme de Portage Fiscal</p>
                    <p>Abidjan, Côte d'Ivoire | contact@fneconnect.ci | +225 XX XX XX XX XX</p>
                    <p style={{ marginTop: '0.5rem' }}>
                        Ce document est généré automatiquement et ne nécessite pas de signature
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PayoutReceipt;
