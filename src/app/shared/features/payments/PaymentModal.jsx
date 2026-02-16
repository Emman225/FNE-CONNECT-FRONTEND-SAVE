import React, { useState } from 'react';
import { X, ShieldCheck, AlertCircle } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Spinner from '../../../../components/ui/Spinner';
import PaymentMethodSelector from './PaymentMethodSelector';
import Input from '../../../../components/ui/Input';
import invoiceService from '../../../../services/invoiceService';

const PaymentModal = ({ isOpen, onClose, invoice, type = 'invoice' }) => {
    const [step, setStep] = useState(1); // 1: Method, 2: Phone/Card, 3: Processing, 4: Success, 5: Error
    const [method, setMethod] = useState(null);
    const [phone, setPhone] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);

    if (!isOpen) return null;

    const isFneInvoice = type === 'invoice';

    // Récupérer le montant TTC et le numéro de facture (compatible avec les deux formats)
    const invoiceAmount = invoice?.total_ttc || invoice?.amount || 0;
    const invoiceNumber = invoice?.invoice_number || invoice?.number || '';
    const invoiceId = invoice?.id;

    // Mapper les méthodes de paiement du frontend vers le backend
    const mapPaymentMethod = (frontendMethod) => {
        const methodMap = {
            'wave': 'wave',
            'om': 'orange_money',
            'mtn': 'mtn_momo',
            'card': 'card',
        };
        return methodMap[frontendMethod] || frontendMethod;
    };

    const handleProcess = async () => {
        setIsProcessing(true);
        setStep(3);
        setError(null);

        try {
            // Appeler l'API pour traiter le paiement
            await invoiceService.processPayment(invoiceId, mapPaymentMethod(method), phone);
            setIsProcessing(false);
            setStep(4);
        } catch (err) {
            console.error('Erreur de paiement:', err);
            setError(err.message || 'Une erreur est survenue lors du paiement');
            setIsProcessing(false);
            setStep(5); // Error step
        }
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100
        }}>
            <div style={{ backgroundColor: 'white', borderRadius: '16px', width: '100%', maxWidth: '480px', padding: '2rem', position: 'relative' }}>
                <button onClick={onClose} style={{ position: 'absolute', top: '16px', right: '16px', border: 'none', background: 'none', cursor: 'pointer' }}><X size={20} /></button>

                {step === 1 && (
                    <>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.5rem' }}>Choisir un moyen de paiement</h3>
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>Pour régler {isFneInvoice ? 'la facture' : (type === 'quote' ? 'le devis' : 'la proforma')} {invoiceNumber}</p>

                        {/* Montant à régler */}
                        <div style={{
                            backgroundColor: 'var(--bg-main, #F8FAFC)',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            borderRadius: '12px',
                            padding: '1rem',
                            marginBottom: '1.5rem',
                            textAlign: 'center'
                        }}>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', margin: '0 0 0.25rem 0' }}>Montant à régler</p>
                            <p style={{ fontSize: '1.75rem', fontWeight: '700', color: 'var(--color-primary, #2563EB)', margin: 0 }}>
                                {invoiceAmount.toLocaleString('fr-FR')} <span style={{ fontSize: '1rem', fontWeight: '500' }}>F CFA</span>
                            </p>
                        </div>

                        <div style={{ marginBottom: '2rem' }}>
                            <PaymentMethodSelector selected={method} onSelect={setMethod} />
                        </div>
                        <Button disabled={!method} onClick={() => setStep(2)} style={{ width: '100%' }}>Continuer</Button>
                    </>
                )}

                {step === 2 && (
                    <>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.5rem' }}>Entrez vos coordonnées</h3>
                        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                            {isFneInvoice ? 'Facture' : (type === 'quote' ? 'Devis' : 'Proforma')} {invoiceNumber} • <strong style={{ color: 'var(--color-primary, #2563EB)' }}>{invoiceAmount.toLocaleString('fr-FR')} F CFA</strong>
                        </p>
                        <Input
                            label={method === 'card' ? "Numéro de carte" : "Numéro de téléphone"}
                            placeholder={method === 'card' ? "0000 0000 0000 0000" : "01 02 03 04 05"}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            style={{ marginBottom: '2rem' }}
                        />
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <Button variant="outline" onClick={() => setStep(1)} style={{ width: '100%' }} disabled={isProcessing}>Retour</Button>
                            <Button onClick={handleProcess} style={{ width: '100%' }} disabled={isProcessing} loading={isProcessing} loadingText="Traitement...">
                                {`Payer ${invoiceAmount.toLocaleString('fr-FR')} F`}
                            </Button>
                        </div>
                    </>
                )}

                {step === 3 && (
                    <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                        <Spinner size="lg" color="primary" />
                        <h3 style={{ fontWeight: '600', marginTop: '1rem' }}>Traitement en cours...</h3>
                        <p style={{ color: 'var(--color-text-muted)' }}>Veuillez valider sur votre mobile.</p>
                    </div>
                )}

                {step === 4 && (
                    <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                        <div style={{ width: '64px', height: '64px', backgroundColor: '#DCFCE7', color: '#16A34A', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                            <ShieldCheck size={32} />
                        </div>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem' }}>Paiement Réussi !</h3>
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>Votre règlement a été pris en compte.</p>

                        {isFneInvoice ? (
                            <div style={{ backgroundColor: 'var(--bg-main)', padding: '1rem', borderRadius: '12px', marginBottom: '2rem', textAlign: 'left', fontSize: '0.9rem', borderLeft: '4px solid var(--primary)' }}>
                                <p style={{ margin: 0, color: 'var(--text-main)', fontWeight: '500' }}>FNE CONNECT vérifie actuellement vos informations.</p>
                                <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-secondary)' }}>Une fois validée, votre facture FNE vous sera envoyée directement par mail.</p>
                            </div>
                        ) : (
                            <div style={{ backgroundColor: 'var(--bg-main)', padding: '1rem', borderRadius: '12px', marginBottom: '2rem', textAlign: 'left', fontSize: '0.9rem', borderLeft: '4px solid var(--success)' }}>
                                <p style={{ margin: 0, color: 'var(--text-main)', fontWeight: '500' }}>Votre {type === 'quote' ? 'devis' : 'proforma'} a été généré avec succès.</p>
                                <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-secondary)' }}>Vous pouvez maintenant le télécharger ou l'envoyer directement à votre client.</p>
                            </div>
                        )}

                        <Button onClick={onClose} style={{ width: '100%' }}>Compris, fermer</Button>
                    </div>
                )}

                {step === 5 && (
                    <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                        <div style={{ width: '64px', height: '64px', backgroundColor: '#FEE2E2', color: '#DC2626', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                            <AlertCircle size={32} />
                        </div>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem', color: '#DC2626' }}>Échec du paiement</h3>
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>{error || 'Une erreur est survenue lors du paiement.'}</p>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <Button variant="outline" onClick={onClose} style={{ width: '100%' }}>Annuler</Button>
                            <Button onClick={() => { setStep(2); setError(null); }} style={{ width: '100%' }}>Réessayer</Button>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
};

export default PaymentModal;
