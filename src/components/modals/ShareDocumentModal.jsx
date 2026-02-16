import React, { useState } from 'react';
import { X, Mail, MessageCircle, Send, Loader2, CheckCircle, Phone } from 'lucide-react';
import { formatCurrency } from '../../utils/financialUtils';
import invoiceService from '../../services/invoiceService';
import { generateDocumentPdfBlob } from '../../utils/documentPdfGenerator';
import html2pdf from 'html2pdf.js/dist/html2pdf.bundle.min.js';
import showAlert from '../../utils/sweetAlert';

const ShareDocumentModal = ({ isOpen, onClose, document, isAdminArea = false, documentRef }) => {
    const [activeTab, setActiveTab] = useState('email');
    const [recipientEmail, setRecipientEmail] = useState(document?.clientEmail || '');
    const [recipientPhone, setRecipientPhone] = useState(document?.clientPhone || '');
    const [isSending, setIsSending] = useState(false);

    // Generate PDF blob from the preview DOM (exact match) or fallback to generator
    const getPdfBlob = async () => {
        if (documentRef?.current) {
            const opt = {
                margin: 0,
                image: { type: 'jpeg', quality: 1 },
                html2canvas: { scale: 3, useCORS: true, letterRendering: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };
            const blob = await html2pdf().set(opt).from(documentRef.current).outputPdf('blob');
            return { blob, filename: `${document.number}.pdf` };
        }
        return generateDocumentPdfBlob(document.id, isAdminArea, document.type);
    };

    if (!isOpen || !document) return null;

    const typeLabels = {
        invoice: 'Facture',
        quote: 'Devis',
        proforma: 'Proforma'
    };

    const docLabel = typeLabels[document.type] || 'Document';

    const handleSendEmail = async () => {
        if (!recipientEmail.trim()) {
            showAlert.error('Erreur', 'Veuillez saisir une adresse email.');
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(recipientEmail)) {
            showAlert.error('Erreur', 'Veuillez saisir une adresse email valide.');
            return;
        }

        setIsSending(true);
        try {
            // Générer le PDF côté frontend (même modèle que la page de détail)
            const { blob: pdfBlob } = await getPdfBlob();

            // Envoyer avec le PDF joint
            if (isAdminArea) {
                await invoiceService.adminSend(document.id, 'email', recipientEmail, pdfBlob);
            } else {
                await invoiceService.send(document.id, 'email', recipientEmail, pdfBlob);
            }

            await showAlert.success(
                'Document envoyé',
                `${docLabel} N° ${document.number} envoyé(e) avec succès à ${recipientEmail}`
            );
            onClose();
        } catch (error) {
            showAlert.error(
                'Erreur d\'envoi',
                error?.message || `Erreur lors de l'envoi du ${docLabel.toLowerCase()} par email.`
            );
        } finally {
            setIsSending(false);
        }
    };

    const handleSendWhatsApp = async () => {
        let phone = recipientPhone.trim();
        if (!phone) {
            showAlert.error('Erreur', 'Veuillez saisir un numéro de téléphone.');
            return;
        }

        // Clean up phone: remove spaces, dashes
        phone = phone.replace(/[\s\-()]/g, '');

        // Add country code if not present (default: +225 for Côte d'Ivoire)
        if (!phone.startsWith('+') && !phone.startsWith('00')) {
            phone = '225' + phone;
        } else if (phone.startsWith('+')) {
            phone = phone.substring(1);
        } else if (phone.startsWith('00')) {
            phone = phone.substring(2);
        }

        const message = [
            `Bonjour,`,
            ``,
            `Veuillez trouver ci-joint votre ${docLabel.toLowerCase()} :`,
            ``,
            `${docLabel} N° : ${document.number}`,
            `Client : ${document.clientName}`,
            `Montant TTC : ${formatCurrency(document.amount)}`,
            `Date : ${document.date}`,
            ``,
            `Cordialement,`,
            `${document.vendorName || 'FNE Connect'}`
        ].join('\n');

        setIsSending(true);
        try {
            // Générer le PDF côté frontend (même modèle que la page de détail)
            const { blob: pdfBlob, filename: fileName } = await getPdfBlob();
            const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

            // Web Share API (mobile : partage le PDF directement via WhatsApp)
            if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                await navigator.share({
                    title: `${docLabel} N° ${document.number}`,
                    text: message,
                    files: [pdfFile]
                });
                await showAlert.success('Document partagé', 'Le PDF a été partagé avec succès.');
                onClose();
                return;
            }

            // Fallback desktop : télécharger le PDF + ouvrir WhatsApp avec le message
            const url = window.URL.createObjectURL(pdfBlob);
            const a = window.document.createElement('a');
            a.href = url;
            a.download = fileName;
            window.document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            window.document.body.removeChild(a);

            const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');

            await showAlert.success(
                'WhatsApp',
                'Le PDF a été téléchargé et WhatsApp ouvert. Veuillez joindre le PDF téléchargé dans la conversation.'
            );
            onClose();
        } catch (error) {
            // Si le téléchargement PDF échoue, fallback vers texte seul
            const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
            showAlert.success('WhatsApp', 'WhatsApp ouvert avec le message pré-rempli.');
            onClose();
        } finally {
            setIsSending(false);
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
            <div style={{
                backgroundColor: 'white',
                borderRadius: 'var(--radius-xl)',
                maxWidth: '520px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: 'var(--shadow-xl)',
                position: 'relative',
                border: '1px solid var(--border-color)',
                animation: 'slideUp 0.3s ease-out'
            }}>
                {/* Header */}
                <div style={{
                    padding: '1.75rem 2rem',
                    borderBottom: '1px solid var(--border-color)',
                    position: 'sticky',
                    top: 0,
                    backgroundColor: 'white',
                    zIndex: 1,
                    textAlign: 'center'
                }}>
                    <button
                        onClick={onClose}
                        disabled={isSending}
                        style={{
                            position: 'absolute',
                            top: '1.25rem',
                            right: '1.25rem',
                            background: 'var(--bg-main)',
                            border: 'none',
                            cursor: isSending ? 'not-allowed' : 'pointer',
                            padding: '0.5rem',
                            borderRadius: '50%',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s',
                            opacity: isSending ? 0.5 : 1
                        }}
                    >
                        <X size={18} />
                    </button>

                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '18px',
                        background: 'linear-gradient(135deg, #0047af 0%, #003080 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1rem',
                        boxShadow: '0 8px 16px rgba(0, 71, 175, 0.3)'
                    }}>
                        <Send size={30} color="white" />
                    </div>

                    <h2 style={{
                        fontSize: '1.35rem',
                        fontWeight: '800',
                        color: 'var(--text-main)',
                        letterSpacing: '-0.025em',
                        marginBottom: '0.4rem'
                    }}>
                        Partager le {docLabel}
                    </h2>

                    <p style={{
                        color: 'var(--text-secondary)',
                        fontSize: '0.9rem',
                        lineHeight: '1.5'
                    }}>
                        {docLabel} N° {document.number}
                    </p>
                </div>

                {/* Content */}
                <div style={{ padding: '1.75rem 2rem' }}>
                    {/* Document Info Card */}
                    <div style={{
                        backgroundColor: 'var(--bg-main)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.25rem',
                        marginBottom: '1.75rem',
                        border: '1px solid var(--border-color)'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Client</span>
                                <span style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    {document.clientName}
                                </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Montant TTC</span>
                                <span style={{ fontWeight: '700', color: '#0047af', fontSize: '0.95rem' }}>
                                    {formatCurrency(document.amount)}
                                </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Date</span>
                                <span style={{ fontWeight: '500', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    {document.date}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Tabs: Email / WhatsApp */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '0.75rem',
                        marginBottom: '1.75rem'
                    }}>
                        <button
                            type="button"
                            onClick={() => !isSending && setActiveTab('email')}
                            disabled={isSending}
                            style={{
                                padding: '1rem',
                                border: activeTab === 'email' ? '2px solid #0047af' : '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                backgroundColor: activeTab === 'email' ? 'rgba(0, 71, 175, 0.05)' : 'white',
                                cursor: isSending ? 'not-allowed' : 'pointer',
                                transition: 'all 0.2s',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.5rem'
                            }}
                        >
                            <Mail size={22} color={activeTab === 'email' ? '#0047af' : 'var(--text-secondary)'} />
                            <span style={{
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                color: activeTab === 'email' ? '#0047af' : 'var(--text-secondary)'
                            }}>
                                Email
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => !isSending && setActiveTab('whatsapp')}
                            disabled={isSending}
                            style={{
                                padding: '1rem',
                                border: activeTab === 'whatsapp' ? '2px solid #25D366' : '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                backgroundColor: activeTab === 'whatsapp' ? 'rgba(37, 211, 102, 0.05)' : 'white',
                                cursor: isSending ? 'not-allowed' : 'pointer',
                                transition: 'all 0.2s',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.5rem'
                            }}
                        >
                            <MessageCircle size={22} color={activeTab === 'whatsapp' ? '#25D366' : 'var(--text-secondary)'} />
                            <span style={{
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                color: activeTab === 'whatsapp' ? '#25D366' : 'var(--text-secondary)'
                            }}>
                                WhatsApp
                            </span>
                        </button>
                    </div>

                    {/* Email Form */}
                    {activeTab === 'email' && (
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                marginBottom: '0.5rem',
                                color: 'var(--text-main)'
                            }}>
                                Adresse email du destinataire
                            </label>
                            <div style={{ position: 'relative' }}>
                                <Mail size={18} style={{
                                    position: 'absolute',
                                    left: '12px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--text-secondary)'
                                }} />
                                <input
                                    type="email"
                                    value={recipientEmail}
                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                    placeholder="exemple@email.com"
                                    disabled={isSending}
                                    style={{
                                        width: '100%',
                                        padding: '0.875rem 1rem 0.875rem 2.75rem',
                                        border: '2px solid var(--border-color)',
                                        borderRadius: 'var(--radius-lg)',
                                        fontSize: '0.9375rem',
                                        transition: 'all 0.2s',
                                        opacity: isSending ? 0.6 : 1,
                                        outline: 'none'
                                    }}
                                    onFocus={(e) => e.target.style.borderColor = '#0047af'}
                                    onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
                                />
                            </div>
                            <p style={{
                                marginTop: '0.5rem',
                                fontSize: '0.75rem',
                                color: 'var(--text-secondary)',
                                lineHeight: '1.5'
                            }}>
                                Le document sera envoyé en pièce jointe PDF à cette adresse.
                            </p>
                        </div>
                    )}

                    {/* WhatsApp Form */}
                    {activeTab === 'whatsapp' && (
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                marginBottom: '0.5rem',
                                color: 'var(--text-main)'
                            }}>
                                Numéro WhatsApp du destinataire
                            </label>
                            <div style={{ position: 'relative' }}>
                                <Phone size={18} style={{
                                    position: 'absolute',
                                    left: '12px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--text-secondary)'
                                }} />
                                <input
                                    type="tel"
                                    value={recipientPhone}
                                    onChange={(e) => setRecipientPhone(e.target.value)}
                                    placeholder="+225 07 00 00 00 00"
                                    disabled={isSending}
                                    style={{
                                        width: '100%',
                                        padding: '0.875rem 1rem 0.875rem 2.75rem',
                                        border: '2px solid var(--border-color)',
                                        borderRadius: 'var(--radius-lg)',
                                        fontSize: '0.9375rem',
                                        transition: 'all 0.2s',
                                        opacity: isSending ? 0.6 : 1,
                                        outline: 'none'
                                    }}
                                    onFocus={(e) => e.target.style.borderColor = '#25D366'}
                                    onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
                                />
                            </div>
                            <p style={{
                                marginTop: '0.5rem',
                                fontSize: '0.75rem',
                                color: 'var(--text-secondary)',
                                lineHeight: '1.5'
                            }}>
                                WhatsApp s'ouvrira avec un message pré-rempli contenant les détails du document.
                            </p>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1.75rem' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSending}
                            style={{
                                flex: 1,
                                height: '48px',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-lg)',
                                backgroundColor: 'white',
                                color: 'var(--text-main)',
                                fontWeight: '600',
                                fontSize: '0.9375rem',
                                cursor: isSending ? 'not-allowed' : 'pointer',
                                opacity: isSending ? 0.5 : 1,
                                transition: 'all 0.2s'
                            }}
                        >
                            Annuler
                        </button>

                        <button
                            type="button"
                            onClick={activeTab === 'email' ? handleSendEmail : handleSendWhatsApp}
                            disabled={isSending}
                            style={{
                                flex: 2,
                                height: '48px',
                                border: 'none',
                                borderRadius: 'var(--radius-lg)',
                                background: isSending
                                    ? 'var(--text-secondary)'
                                    : activeTab === 'email'
                                        ? 'linear-gradient(135deg, #0047af 0%, #003080 100%)'
                                        : 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
                                color: 'white',
                                fontWeight: '700',
                                fontSize: '0.9375rem',
                                cursor: isSending ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.5rem',
                                transition: 'all 0.2s',
                                boxShadow: isSending
                                    ? 'none'
                                    : activeTab === 'email'
                                        ? '0 4px 12px rgba(0, 71, 175, 0.3)'
                                        : '0 4px 12px rgba(37, 211, 102, 0.3)'
                            }}
                        >
                            {isSending ? (
                                <>
                                    <Loader2 size={18} style={{ animation: 'spin 0.6s linear infinite' }} />
                                    Envoi en cours...
                                </>
                            ) : activeTab === 'email' ? (
                                <>
                                    <Mail size={18} />
                                    Envoyer par Email
                                </>
                            ) : (
                                <>
                                    <MessageCircle size={18} />
                                    Envoyer par WhatsApp
                                </>
                            )}
                        </button>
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

export default ShareDocumentModal;
