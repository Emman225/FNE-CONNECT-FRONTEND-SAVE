import React, { useState, useEffect, useRef, useCallback } from 'react';
import html2pdf from 'html2pdf.js/dist/html2pdf.bundle.min.js';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Card from '../../../components/ui/Card';
import DocumentHistoryTimeline from '../../../app/shared/features/documents/DocumentHistoryTimeline';
import StatusBadge from '../../../app/shared/features/documents/StatusBadge';
import ShareDocumentModal from '../../../components/modals/ShareDocumentModal';
import { ArrowLeft, Download, Share2, Printer, Mail, ShieldCheck, CheckCircle, FileText, AlertCircle, RefreshCw, FileDown } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import logoCi from '../../../assets/logoci.png';
import logoDALAKOUN from '../../../assets/logoDALAKOUN.png';
import Spinner from '../../../components/ui/Spinner';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import showAlert from '../../../utils/sweetAlert';
import invoiceService from '../../../services/invoiceService';
import toast from 'react-hot-toast';

const InvoiceDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { basePath, isAdminArea } = useDashboardPath();
    const [loading, setLoading] = useState(true);
    const [document, setDocument] = useState(null);
    const [error, setError] = useState(null);
    const [downloadingFne, setDownloadingFne] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [shareDocument, setShareDocument] = useState(null);
    const documentRef = useRef();

    // Determine document type from URL
    const getDocumentType = useCallback(() => {
        const path = window.location.pathname;
        if (path.includes('/quotes/')) return 'quote';
        if (path.includes('/proformas/')) return 'proforma';
        return 'invoice';
    }, []);

    // Map API response to document format
    const mapInvoiceToDocument = useCallback((invoice) => {
        // Type is determined by URL path (quotes/ -> quote, proformas/ -> proforma)
        const type = getDocumentType();

        // Map status from API to internal status
        const mapStatus = (apiStatus, fneStatus) => {
            if (fneStatus === 'certified' || apiStatus === 'certified') return 'fne_generated';
            if (apiStatus === 'fne_sent') return 'fne_sent';
            if (apiStatus === 'fne_received') return 'fne_received';
            if (apiStatus === 'paid_verifying') return 'paid_verifying';
            if (apiStatus === 'pending_verification') return 'verifying';
            if (apiStatus === 'pending_certification') return 'pending';
            return apiStatus || 'draft';
        };

        // Map payment method
        const mapPaymentMethod = (method) => {
            const methods = {
                'cash': 'Espèces',
                'card': 'Carte bancaire',
                'check': 'Chèque',
                'mobile-money': 'Mobile Money',
                'transfer': 'Virement',
                'deferred': 'Paiement différé'
            };
            return methods[method] || method || 'Non spécifié';
        };

        // Format date
        const formatDate = (dateStr) => {
            if (!dateStr) return '';
            try {
                const date = new Date(dateStr);
                return date.toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });
            } catch {
                return dateStr;
            }
        };

        // Map tax code to label
        const mapTaxCode = (taxCode, taxRate) => {
            const taxLabels = {
                'TVA': `TVA (${taxRate || 18}%)`,
                'TVAB': `TVA réduit (${taxRate || 9}%)`,
                'TVAC': 'TVA exo.conv (0%)',
                'TVAD': 'TVA exo.lég (0%)',
                'NONE': 'Pas de taxe'
            };
            return taxLabels[taxCode] || `STVAD (${taxRate || 0})`;
        };

        // Build dynamic tax summary from items (group by tax code)
        const getTaxResumeLabel = (taxCode, taxRate) => {
            const labels = {
                'TVA': { category: 'TVA', desc: 'TVA sur HT', rate: '18,00', letter: 'A' },
                'TVAB': { category: 'TVA réduite', desc: 'TVA réduite sur HT', rate: '09,00', letter: 'B' },
                'TVAC': { category: 'TVA exo.conv', desc: 'Pas de TVA sur HT', rate: '00,00', letter: 'C' },
                'TVAD': { category: 'TVA exo.lég', desc: 'Pas de TVA sur HT', rate: '00,00', letter: 'D' },
                'NONE': { category: 'Sans taxe', desc: 'Pas de taxe sur HT', rate: '00,00', letter: 'E' },
            };
            const info = labels[taxCode];
            if (info) return `${info.category} - ${info.desc} ${info.rate}% - ${info.letter}`;
            const rateStr = parseFloat(taxRate || 0).toFixed(2).replace('.', ',');
            return `${taxCode} - Taxe sur HT ${rateStr}%`;
        };

        const taxGroups = {};
        (invoice.items || []).forEach(item => {
            const code = item.tax_code || 'TVAD';
            const rate = parseFloat(item.tax_rate) || 0;
            const qty = parseFloat(item.quantity) || 1;
            const price = parseFloat(item.unit_price_ht || item.unit_price) || 0;
            const discountPct = parseFloat(item.discount_percent) || 0;
            const lineHT = price * qty * (1 - discountPct / 100);
            const taxAmount = lineHT * (rate / 100);

            if (!taxGroups[code]) {
                taxGroups[code] = { code, rate, label: getTaxResumeLabel(code, rate), baseHT: 0, taxAmount: 0 };
            }
            taxGroups[code].baseHT += lineHT;
            taxGroups[code].taxAmount += taxAmount;
        });
        const taxSummary = Object.values(taxGroups);

        // Calculate other taxes from custom_taxes
        const customTaxesTotal = (invoice.custom_taxes || []).reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

        return {
            id: invoice.id,
            number: invoice.fne_reference || invoice.invoice_number,
            type: type,
            issuer: {
                name: invoice.vendor?.company_name || invoice.seller_name || '-',
                ncc: invoice.fne_ncc || invoice.vendor?.ncc || invoice.vendor?.account_number || '-',
                regime: invoice.vendor?.tax_regime || invoice.tax_regime || 'TEE',
                center: invoice.vendor?.tax_center || '-',
                rccm: invoice.vendor?.rccm || '-',
                bank: (() => {
                    const parts = [
                        invoice.vendor?.company_name,
                        invoice.vendor?.bank_name,
                        invoice.vendor?.bank_iban,
                        invoice.vendor?.bank_account_number
                    ].filter(Boolean);
                    return parts.length > 0 ? parts.join(' - ') : (invoice.vendor?.bank_info || '-');
                })(),
                establishment: invoice.establishment?.name || invoice.vendor?.company_name || '-',
                address: invoice.establishment?.address || invoice.vendor?.address || '-',
                phone: invoice.vendor?.business_phone || invoice.vendor?.phone || invoice.vendor?.contact_phone || '-',
                email: invoice.vendor?.business_email || invoice.vendor?.email || '-',
                seller: invoice.seller_name || invoice.vendor?.contact_name || '-',
                pdv: invoice.point_of_sale?.name || 'SIEGE',
                location: invoice.establishment?.address || invoice.vendor?.address || '-',
                companyType: invoice.vendor?.company_type || invoice.vendor?.vendor_type || '',
                legalFooter: invoice.vendor?.legal_footer || [
                    invoice.vendor?.company_name,
                    invoice.vendor?.company_type || invoice.vendor?.vendor_type,
                    invoice.vendor?.rccm ? `RCCM N° ${invoice.vendor.rccm}` : null,
                    (invoice.vendor?.ncc || invoice.vendor?.account_number) ? `CC N°${invoice.vendor?.ncc || invoice.vendor?.account_number}` : null
                ].filter(Boolean).join(', ')
            },
            client: {
                name: invoice.client_name || invoice.client?.name || 'Client inconnu',
                phone: invoice.client_phone || invoice.client?.phone || '-',
                email: invoice.client_email || invoice.client?.email || '-',
                address: invoice.client_address || invoice.client?.address || '-',
                ncc: invoice.client_ncc || invoice.client?.tax_id || '-',
                regime: invoice.client_tax_regime || (invoice.billing_type === 'B2B' ? 'Professionnel' : 'Particulier')
            },
            dateAt: formatDate(invoice.fne_certified_at || invoice.created_at),
            createdAt: invoice.created_at,
            paymentMode: mapPaymentMethod(invoice.payment_method),
            items: (invoice.items || []).map((item, index) => ({
                id: item.id || index + 1,
                ref: item.reference || `REF-${index + 1}`,
                name: item.description,
                quantity: parseFloat(item.quantity) || 1,
                unit: item.unit_of_measure || 'pcs',
                price: parseFloat(item.unit_price_ht || item.unit_price) || 0,
                discount: parseFloat(item.discount_percent) || 0,
                tvaRate: parseFloat(item.tax_rate) || 0,
                taxCode: mapTaxCode(item.tax_code, item.tax_rate)
            })),
            totalHT: parseFloat(invoice.subtotal_ht || invoice.subtotal) || 0,
            tvaAmount: parseFloat(invoice.total_tax || invoice.tax_amount) || 0,
            totalTTC: parseFloat(invoice.total_ttc) || 0,
            discountAmount: parseFloat(invoice.total_discount || invoice.discount_amount) || 0,
            stampDuty: parseFloat(invoice.stamp_duty) || 0,
            advanceAmount: parseFloat(invoice.advance_amount || invoice.acompte) || 0,
            otherTaxes: parseFloat(invoice.total_other_taxes) || customTaxesTotal,
            customTaxes: invoice.custom_taxes || [],
            taxSummary,
            billingType: invoice.billing_type,
            serviceType: invoice.service_type,
            taxRegime: invoice.tax_regime,
            airsiRate: parseFloat(invoice.airsi_rate) || 0,
            netToPay: parseFloat(invoice.net_to_pay || invoice.total_ttc) || 0,
            status: mapStatus(invoice.status, invoice.fne_status),
            fneNumber: invoice.fne_reference,
            fneToken: invoice.fne_token,
            fneOfficialFile: invoice.fne_official_file,
            fneOfficialFileUploadedAt: invoice.fne_official_file_uploaded_at,
            paidAmount: parseFloat(invoice.paid_amount) || 0,
            paymentStatus: invoice.payment_status,
            commissionPaid: invoice.commission_paid === true || invoice.commission_paid === 1 || invoice.commission_paid === '1' || !!invoice.commission_paid_at,
            notes: invoice.notes,
            commercialMessage: invoice.commercial_message,
            footerMessage: invoice.footer_message
        };
    }, [getDocumentType]);

    // Fetch invoice data from API
    const fetchInvoice = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // Use appropriate API based on user role
            const invoice = isAdminArea
                ? await invoiceService.adminGetById(id)
                : await invoiceService.getById(id);
            const mappedDocument = mapInvoiceToDocument(invoice);
            setDocument(mappedDocument);
        } catch (err) {
            setError(err.message || 'Erreur lors du chargement du document');
            toast.error('Erreur lors du chargement du document');
        } finally {
            setLoading(false);
        }
    }, [id, mapInvoiceToDocument, isAdminArea]);

    useEffect(() => {
        if (id) {
            fetchInvoice();
        }
    }, [id, fetchInvoice]);

    // Auto-download when redirected from list page with ?download=true
    useEffect(() => {
        if (document && searchParams.get('download') === 'true' && documentRef.current) {
            // Small delay to ensure the document is fully rendered
            const timer = setTimeout(() => {
                const element = documentRef.current;
                const opt = {
                    margin: 0,
                    filename: `${document.number}.pdf`,
                    image: { type: 'jpeg', quality: 1 },
                    html2canvas: {
                        scale: 3,
                        useCORS: true,
                        letterRendering: true
                    },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                };

                html2pdf().set(opt).from(element).save();

                // Remove the download parameter from URL
                searchParams.delete('download');
                setSearchParams(searchParams, { replace: true });
            }, 500);

            return () => clearTimeout(timer);
        }
    }, [document, searchParams, setSearchParams]);

    // Auto-open share modal when redirected from list page with ?share=true
    useEffect(() => {
        if (document && searchParams.get('share') === 'true' && !isShareModalOpen) {
            const timer = setTimeout(() => {
                handleShare();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [document, searchParams]);

    // Auto-send email with exact preview PDF when redirected with ?autoSend=true
    useEffect(() => {
        if (document && searchParams.get('autoSend') === 'true' && documentRef.current) {
            const autoSendEmail = async () => {
                const clientEmail = document.client?.email;
                const vendorEmail = document.issuer?.email;

                if ((!clientEmail || clientEmail === '-') && (!vendorEmail || vendorEmail === '-')) {
                    // No emails available, fall back to share modal
                    searchParams.delete('autoSend');
                    searchParams.set('share', 'true');
                    setSearchParams(searchParams, { replace: true });
                    return;
                }

                try {
                    showAlert.loading('Envoi en cours', 'Génération du PDF et envoi par email au client et au vendeur...');

                    // Capture exact preview PDF from DOM
                    const element = documentRef.current;
                    const opt = {
                        margin: 0,
                        image: { type: 'jpeg', quality: 1 },
                        html2canvas: { scale: 3, useCORS: true, letterRendering: true },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                    };
                    const pdfBlob = await html2pdf().set(opt).from(element).outputPdf('blob');

                    const recipients = [];

                    // Send to client
                    if (clientEmail && clientEmail !== '-') {
                        try {
                            if (isAdminArea) {
                                await invoiceService.adminSend(document.id, 'email', clientEmail, pdfBlob);
                            } else {
                                await invoiceService.send(document.id, 'email', clientEmail, pdfBlob);
                            }
                            recipients.push(clientEmail);
                        } catch (err) {
                            console.warn('Failed to send invoice to client:', err);
                        }
                    }

                    // Send to vendor
                    if (vendorEmail && vendorEmail !== '-') {
                        try {
                            if (isAdminArea) {
                                await invoiceService.adminSend(document.id, 'email', vendorEmail, pdfBlob);
                            } else {
                                await invoiceService.send(document.id, 'email', vendorEmail, pdfBlob);
                            }
                            recipients.push(vendorEmail);
                        } catch (err) {
                            console.warn('Failed to send invoice to vendor:', err);
                        }
                    }

                    if (recipients.length > 0) {
                        await showAlert.success(
                            'Facture envoyée',
                            `La facture N° ${document.number} a été envoyée avec succès à :\n${recipients.join('\n')}`
                        );
                    } else {
                        await showAlert.error(
                            'Erreur d\'envoi',
                            'Impossible d\'envoyer la facture. Utilisez le bouton Partager pour réessayer.'
                        );
                    }
                } catch (err) {
                    await showAlert.error(
                        'Erreur d\'envoi',
                        err?.message || 'Erreur lors de l\'envoi automatique par email. Utilisez le bouton Partager pour réessayer.'
                    );
                }

                // Clean up URL parameter
                searchParams.delete('autoSend');
                setSearchParams(searchParams, { replace: true });
            };

            // Wait for DOM to be fully rendered before capturing
            const timer = setTimeout(autoSendEmail, 1000);
            return () => clearTimeout(timer);
        }
    }, [document, searchParams, setSearchParams, isAdminArea]);

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '400px', gap: '1rem' }}>
                <div style={{ width: '40px', height: '40px', border: '3px solid var(--primary-lighter)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'loading 1s linear infinite' }}></div>
                <p style={{ color: 'var(--text-secondary)' }}>Chargement du document...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '400px', gap: '1rem' }}>
                <AlertCircle size={48} color="var(--danger)" />
                <p style={{ color: 'var(--danger)', fontWeight: '600' }}>{error}</p>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button className="btn btn-primary" onClick={fetchInvoice}>
                        <RefreshCw size={18} /> Réessayer
                    </button>
                    <button className="btn btn-secondary" onClick={() => navigate(-1)}>
                        <ArrowLeft size={18} /> Retour
                    </button>
                </div>
            </div>
        );
    }

    if (!document) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '400px', gap: '1rem' }}>
                <FileText size={48} color="var(--text-secondary)" />
                <p style={{ color: 'var(--text-secondary)' }}>Document non trouvé</p>
                <button className="btn btn-secondary" onClick={() => navigate(-1)}>
                    <ArrowLeft size={18} /> Retour
                </button>
            </div>
        );
    }

    const typeLabels = {
        invoice: 'Facture de vente',
        quote: 'Devis',
        proforma: 'Facture Proforma'
    };

    const isFneGenerated = document.status === 'fne_generated';
    const isVerifying = document.status === 'verifying' || document.status === 'paid_verifying';
    const isFneSent = document.status === 'fne_sent';
    const isFneReceived = document.status === 'fne_received';
    const isCompleted = document.status === 'completed' || document.status === 'converted';
    // Pas de filigrane si : FNE certifié/envoyé/reçu, complété, converti, commission payée
    const isValidated = isFneGenerated || isFneSent || isFneReceived || isCompleted || document.commissionPaid;
    // Filigrane uniquement pour les vrais brouillons/en attente (pas encore validés FNE)
    const isDraft = !isValidated && !isVerifying;

    const handlePrint = () => {
        window.print();
    };

    const handleDownload = () => {
        const element = documentRef.current;
        const opt = {
            margin: 0,
            filename: `${document.number}.pdf`,
            image: { type: 'jpeg', quality: 1 },
            html2canvas: {
                scale: 3,
                useCORS: true,
                letterRendering: true
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        showAlert.success('Téléchargement', 'La génération du PDF est en cours...');
        html2pdf().set(opt).from(element).save();
    };

    const handleDownloadFneFile = async () => {
        if (!document.fneOfficialFile) {
            toast.error('Aucun fichier FNE disponible');
            return;
        }

        setDownloadingFne(true);
        try {
            if (isAdminArea) {
                await invoiceService.adminDownloadFneFile(id);
            } else {
                await invoiceService.downloadFneFile(id);
            }
            toast.success('Fichier FNE téléchargé avec succès');
        } catch (error) {
            toast.error(error.message || 'Erreur lors du téléchargement du fichier FNE');
        } finally {
            setDownloadingFne(false);
        }
    };

    const handleShare = () => {
        setShareDocument({
            id: document.id,
            number: document.number,
            type: document.type,
            clientName: document.client?.name || '',
            clientEmail: document.client?.email || '',
            clientPhone: document.client?.phone || '',
            amount: document.netToPay,
            date: document.dateAt,
            vendorName: document.issuer?.name || '',
        });
        setIsShareModalOpen(true);
    };

    return (
        <div className="fade-in" style={{ paddingBottom: '3rem' }}>
            {/* Action Bar (Dashboard UI) */}
            <div className="flex-between" style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <button
                        onClick={() => navigate(-1)}
                        className="btn-icon"
                        style={{ background: 'white', border: '1px solid var(--border-color)', width: '42px', height: '42px' }}
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.25rem' }}>
                            <h1 style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-primary)', margin: 0 }}>
                                {typeLabels[document.type]} #{document.number}
                            </h1>
                            <StatusBadge status={document.status} />
                        </div>
                    </div>
                </div>
                {/* Show action buttons for: quotes/proformas (always) OR FNE certified invoices */}
                {(document.type === 'quote' || document.type === 'proforma' || isFneGenerated || isFneSent || isFneReceived) && (
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <button onClick={handlePrint} className="btn btn-secondary"><Printer size={18} /> Imprimer</button>
                        <button onClick={handleDownload} className="btn btn-secondary"><Download size={18} /> Télécharger</button>
                        {document.fneOfficialFile && (
                            <button
                                onClick={handleDownloadFneFile}
                                className="btn btn-primary"
                                disabled={downloadingFne}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                            >
                                {downloadingFne ? (
                                    <><Spinner size="sm" color="white" /> <span style={{ marginLeft: '0.5rem' }}>Téléchargement...</span></>
                                ) : (
                                    <><FileDown size={18} /> Facture FNE Officielle</>
                                )}
                            </button>
                        )}
                        <button onClick={handleShare} className="btn btn-secondary"><Mail size={18} /> Partager</button>
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(800px, 9fr) 3fr', gap: '3rem', alignItems: 'start' }}>

                {/* Official Document Visual Container */}
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div
                        ref={documentRef}
                        className="printable-document"
                        style={{
                            width: '100%',
                            maxWidth: '850px',
                            backgroundColor: 'white',
                            padding: '3.5rem',
                            position: 'relative',
                            boxShadow: '0 0 40px rgba(0,0,0,0.1)',
                            color: '#333',
                            minHeight: '1150px',
                            fontFamily: '"Times New Roman", Times, serif', // More formal Font
                        }}
                    >

                        {/* Brouillon Watermark (Dynamic) */}
                        {(isDraft || isVerifying) && (
                            <div style={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%) rotate(-45deg)',
                                fontSize: '80px',
                                fontWeight: '900',
                                color: 'rgba(239, 68, 68, 0.08)',
                                whiteSpace: 'nowrap',
                                pointerEvents: 'none',
                                zIndex: 100,
                                textTransform: 'uppercase',
                                border: '15px solid rgba(239, 68, 68, 0.08)',
                                padding: '30px',
                                textAlign: 'center'
                            }}>
                                {isVerifying ? 'Payé - En vérification' : (document.type === 'invoice' ? 'Facture Brouillon' : document.type === 'quote' ? 'Devis Brouillon' : 'Proforma Brouillon')}
                                <div style={{ fontSize: '20px', marginTop: '10px' }}>CERTIFICATION FNE EN ATTENTE</div>
                            </div>
                        )}

                        {/* Combined Header + Seller/Client Info — single flex row */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.4rem' }}>
                            {/* LEFT COLUMN: Rectangle + Seller details */}
                            <div style={{ width: '55%' }}>
                                {/* Issuer Container (Rounded Rectangle) */}
                                <div style={{
                                    border: '1.5px solid #000',
                                    borderRadius: '12px',
                                    padding: '0.4rem 0.8rem',
                                    fontSize: '0.9rem',
                                    lineHeight: '1.4'
                                }}>
                                    <div style={{ fontWeight: 'bold', fontSize: '1.1rem', lineHeight: '1.2' }}>DALAKOUN</div>
                                    <div>NCC : {document.issuer.ncc}</div>
                                    <div>Régime d'imposition : {document.issuer.regime}</div>
                                    <div>Centre des impôts : {document.issuer.center}</div>
                                </div>
                                {/* Seller Legal Details — collé sous le rectangle */}
                                <div style={{ fontSize: '0.85rem', lineHeight: '1.3', marginTop: '0.15rem' }}>
                                    <div>RCCM : <b>{document.issuer.rccm}</b></div>
                                    <div>Références bancaires :</div>
                                    <div style={{ fontWeight: '600' }}>{document.issuer.bank}</div>
                                    <div>Établissement : {document.issuer.establishment}</div>
                                    <div>Adresse : {document.issuer.address}</div>
                                    <div>Nº Tel : <b>{document.issuer.phone}</b></div>
                                    <div>Mail : {document.issuer.email}</div>
                                    <div>Nom du vendeur : {document.issuer.seller}</div>
                                    <div>Nom de PDV : {document.issuer.pdv}</div>
                                    <div>Date et heure : <b>{document.dateAt}</b></div>
                                    <div>Mode de paiement : <b>{document.paymentMode}</b></div>
                                    <div style={{ marginTop: '0.2rem', fontWeight: 'bold', fontSize: '0.9rem' }}>ADRESSE : {document.issuer.location}</div>
                                </div>
                            </div>

                            {/* RIGHT COLUMN: Logo + Doc Title + QR/Circle + Client */}
                            <div style={{ width: '42%', textAlign: 'right' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '0.5rem' }}>
                                    <img src={logoDALAKOUN} alt="DALAKOUN" style={{ maxHeight: '50px', maxWidth: '160px', objectFit: 'contain' }} />
                                </div>
                                <div style={{ fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '0.6rem' }}>
                                    {typeLabels[document.type]} N° {document.number}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', paddingLeft: '1rem' }}>
                                    {/* QR Code with document number */}
                                    <div style={{ width: '105px', height: '105px', border: '1px solid #000', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <QRCodeSVG value={document.number || 'N/A'} size={95} level="M" />
                                    </div>
                                    {/* FNE Certification Round Shield with CI Map */}
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        <div style={{ width: '105px', height: '105px', borderRadius: '50%', border: '4px solid #f59e0b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5px', textAlign: 'center', overflow: 'hidden' }}>
                                            <img src={logoCi} alt="CI" style={{ width: '60px', height: '60px', objectFit: 'contain' }} />
                                        </div>
                                        <div style={{ fontSize: '0.45rem', fontWeight: 'bold', lineHeight: '1.2', textAlign: 'center', color: '#f59e0b', marginTop: '4px' }}>FACTURE NORMALISÉE<br />ÉLECTRONIQUE</div>
                                    </div>
                                </div>
                                {/* Client Info */}
                                <div style={{ textAlign: 'left', paddingLeft: '1rem' }}>
                                    <div style={{
                                        fontWeight: 'bold',
                                        fontSize: '1rem',
                                        borderBottom: '2px solid #333',
                                        marginBottom: '0.4rem',
                                        paddingBottom: '2px',
                                        display: 'inline-block'
                                    }}>Client</div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.9rem' }}>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}><span>Nom :</span> <b>{document.client.name}</b></div>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}><span>Adresse :</span> <span>{document.client.address}</span></div>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}><span>NCC :</span> <b>{document.client.ncc}</b></div>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}><span>Régime d'imposition :</span> <span>{document.client.regime}</span></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Items Official Table (Solid Borders) */}
                        <div style={{ marginBottom: '0', marginTop: '2rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000' }}>
                                <thead style={{ backgroundColor: '#f9f9f9' }}>
                                    <tr style={{ borderBottom: '2px solid #000', fontSize: '0.85rem' }}>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'left', width: '15%' }}>Réf</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'left', width: '30%' }}>Désignation</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'right', width: '10%' }}>P.U HT</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center', width: '5%' }}>Qté</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'left', width: '8%' }}>Unité</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center', width: '12%' }}>Taxes (%)</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center', width: '8%' }}>Rem. (%)</th>
                                        <th style={{ padding: '0.3rem 0.4rem', textAlign: 'right', width: '12%' }}>Montant HT</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {document.items.map((item, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid #000', fontSize: '0.85rem' }}>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem' }}>{item.ref}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem' }}>{item.name}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem', textAlign: 'right' }}>{item.price.toLocaleString()}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem', textAlign: 'center' }}>{item.quantity}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem' }}>{item.unit}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem', textAlign: 'center' }}>{item.taxCode || `STVAD (${item.tvaRate})`}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.35rem 0.4rem', textAlign: 'center' }}>{item.discount}</td>
                                            <td style={{ padding: '0.35rem 0.4rem', textAlign: 'right', fontWeight: 'bold' }}>{(item.price * item.quantity).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                    {/* Placeholder Spacer Row */}
                                    <tr style={{ height: '15px' }}>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td style={{ borderRight: '1.5px solid #000' }}></td>
                                        <td></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {/* Sum Totals Official Recap Card */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.8rem' }}>
                            <table style={{ width: '50%', borderCollapse: 'collapse', border: '2px solid #000', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                <tbody>
                                    <tr style={{ borderBottom: '1.5px solid #000' }}>
                                        <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9', width: '60%' }}>TOTAL HT</td>
                                        <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right' }}>{document.totalHT.toLocaleString()}</td>
                                    </tr>
                                    {document.discountAmount > 0 && (
                                        <tr style={{ borderBottom: '1.5px solid #000' }}>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>REMISE</td>
                                            <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right', color: '#dc2626' }}>-{document.discountAmount.toLocaleString()}</td>
                                        </tr>
                                    )}
                                    <tr style={{ borderBottom: '1.5px solid #000' }}>
                                        <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>TVA</td>
                                        <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right' }}>{document.tvaAmount.toLocaleString()}</td>
                                    </tr>
                                    <tr style={{ borderBottom: '1.5px solid #000' }}>
                                        <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>TOTAL TTC</td>
                                        <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right' }}>{document.totalTTC.toLocaleString()}</td>
                                    </tr>
                                    {document.stampDuty > 0 && (
                                        <tr style={{ borderBottom: '1.5px solid #000' }}>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>DROIT DE TIMBRE</td>
                                            <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right' }}>{document.stampDuty.toLocaleString()}</td>
                                        </tr>
                                    )}
                                    <tr style={{ borderBottom: '1.5px solid #000' }}>
                                        <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>AUTRES TAXES</td>
                                        <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right' }}>{document.otherTaxes.toLocaleString()}</td>
                                    </tr>
                                    {document.advanceAmount > 0 && (
                                        <tr style={{ borderBottom: '1.5px solid #000' }}>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>ACOMPTE</td>
                                            <td style={{ padding: '0.3rem 0.8rem', textAlign: 'right', color: '#dc2626' }}>-{document.advanceAmount.toLocaleString()}</td>
                                        </tr>
                                    )}
                                    <tr style={{ backgroundColor: '#fff', fontSize: '1.05rem' }}>
                                        <td style={{ borderRight: '1.5px solid #000', padding: '0.4rem 0.8rem', textAlign: 'right', backgroundColor: '#f9f9f9' }}>TOTAL A PAYER</td>
                                        <td style={{ padding: '0.4rem 0.8rem', textAlign: 'right', fontWeight: '900', color: '#000' }}>{document.netToPay.toLocaleString()}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {/* Official Summary of Taxes Table (Dynamic) */}
                        <div style={{ marginBottom: '1.5rem' }}>
                            <div style={{ fontWeight: 'bold', fontSize: '0.85rem', marginBottom: '0.3rem', color: '#000' }}>
                                {document.type === 'quote' ? 'RESUME DU DEVIS' : document.type === 'proforma' ? 'RESUME DE LA PROFORMA' : 'RESUME DE LA FACTURE'}
                            </div>
                            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1.5px solid #000', fontSize: '0.8rem' }}>
                                <thead style={{ backgroundColor: '#f9f9f9', fontWeight: 'bold' }}>
                                    <tr style={{ borderBottom: '1.5px solid #000' }}>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'left', width: '40%' }}>CATEGORIE</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'right' }}>SOUS-TOTAL</th>
                                        <th style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center' }}>TAUX (%)</th>
                                        <th style={{ padding: '0.3rem 0.4rem', textAlign: 'right' }}>TOTAL TAXES</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {document.taxSummary && document.taxSummary.length > 0 ? (
                                        document.taxSummary.map((group, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                                                <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem' }}>{group.label}</td>
                                                <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'right' }}>{Math.round(group.baseHT).toLocaleString()}</td>
                                                <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center' }}>{group.rate}%</td>
                                                <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right' }}>{Math.round(group.taxAmount).toLocaleString()}</td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr style={{ borderBottom: '1px solid #eee' }}>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem' }}>TVA exo.lég - Pas de TVA sur HT 00,00% - D</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'right' }}>{document.totalHT.toLocaleString()}</td>
                                            <td style={{ borderRight: '1.5px solid #000', padding: '0.3rem 0.4rem', textAlign: 'center' }}>0%</td>
                                            <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right' }}>0</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Commercial Message */}
                        {document.commercialMessage && (
                            <div style={{ marginBottom: '1rem', padding: '0.6rem 0.8rem', backgroundColor: '#f0f7ff', borderRadius: '4px', border: '1px solid #dbeafe' }}>
                                <div style={{ fontSize: '0.8rem', fontStyle: 'italic', color: '#1e40af' }}>{document.commercialMessage}</div>
                            </div>
                        )}

                        {/* Notes */}
                        {document.notes && (
                            <div style={{ marginBottom: '1rem' }}>
                                <div style={{ fontWeight: 'bold', fontSize: '0.8rem', marginBottom: '0.3rem' }}>NOTES</div>
                                <div style={{ fontSize: '0.8rem', color: '#555' }}>{document.notes}</div>
                            </div>
                        )}

                        {/* Absolute Footer with Seller's Legal Information */}
                        <div style={{
                            position: 'absolute',
                            bottom: '2.5rem',
                            left: '3.5rem',
                            right: '3.5rem',
                            borderTop: '1px solid #000',
                            paddingTop: '0.8rem',
                            textAlign: 'center',
                            fontSize: '0.75rem',
                            color: '#444',
                            lineHeight: '1.5'
                        }}>
                            <div style={{ fontWeight: '700' }}>{document.issuer.legalFooter}</div>
                            {document.footerMessage && (
                                <div style={{ marginTop: '0.3rem', fontStyle: 'italic', fontSize: '0.7rem' }}>{document.footerMessage}</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Dashboard Side Info (Navigation / Status) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                    {/* Certification Status - Only show for invoices, not quotes or proformas */}
                    {document.type === 'invoice' && (
                        <Card style={{ padding: '1.5rem', borderLeft: '4px solid var(--primary)' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <ShieldCheck size={20} color="var(--primary)" /> État de Certification
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div style={{ padding: '1rem', backgroundColor: 'var(--bg-main)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>FNE / DGI</div>
                                    <div style={{ fontWeight: '800', color: document.fneNumber ? 'var(--success)' : 'var(--warning)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        {document.fneNumber ? <><CheckCircle size={16} /> CERTIFIÉ DGI</> : <><FileText size={16} /> BROUILLON UNITAIRE</>}
                                    </div>
                                </div>
                                <div style={{ padding: '1rem', backgroundColor: (isDraft && !isVerifying) ? 'var(--warning-light)' : 'var(--success-light)', borderRadius: 'var(--radius-md)' }}>
                                    <div style={{ fontSize: '0.8rem', color: (isDraft && !isVerifying) ? 'var(--warning)' : 'var(--success)', marginBottom: '0.4rem' }}>Statut de Vente</div>
                                    <div style={{ fontWeight: '800', color: (isDraft && !isVerifying) ? 'var(--warning)' : 'var(--success)' }}>
                                        {isVerifying ? 'PAYÉ - EN VÉRIFICATION' : isDraft ? 'EN ATTENTE DE RÈGLEMENT' : 'DOCUMENT VALIDÉ'}
                                    </div>
                                </div>
                            </div>
                        </Card>
                    )}

                    <div style={{ flex: 1 }}>
                        <DocumentHistoryTimeline document={document} />
                    </div>
                </div>
            </div>

            {/* Share Document Modal */}
            <ShareDocumentModal
                isOpen={isShareModalOpen}
                onClose={() => {
                    setIsShareModalOpen(false);
                    // Remove the share parameter from URL if present
                    if (searchParams.get('share') === 'true') {
                        searchParams.delete('share');
                        setSearchParams(searchParams, { replace: true });
                    }
                }}
                document={shareDocument}
                isAdminArea={isAdminArea}
                documentRef={documentRef}
            />
        </div>
    );
};

export default InvoiceDetailPage;
