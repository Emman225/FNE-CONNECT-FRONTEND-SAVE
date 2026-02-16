import React, { useState, useEffect } from 'react';
import {
    X,
    User,
    Building2,
    Phone,
    Mail,
    FileText,
    Download,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    AlertCircle,
    CreditCard,
    Hash,
    Calendar,
    Receipt,
    Package,
    Truck,
    DollarSign,
    ShoppingCart,
    ExternalLink,
    FileCheck
} from 'lucide-react';
import Spinner from '../../../components/ui/Spinner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import invoiceService from '../../../services/invoiceService';
import { formatCurrency } from '../../../utils/financialUtils';

const InvoiceDetailsModal = ({ isOpen, onClose, invoiceId, onValidate, onReject }) => {
    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('info');

    useEffect(() => {
        if (isOpen && invoiceId) {
            fetchInvoiceDetails();
        }
    }, [isOpen, invoiceId]);

    const fetchInvoiceDetails = async () => {
        try {
            setLoading(true);
            setError(null);
            const invoiceData = await invoiceService.adminGetById(invoiceId);
            setInvoice(invoiceData);
        } catch (err) {
            console.error('Failed to fetch invoice details:', err);
            setError(err.message || 'Impossible de charger les détails de la facture');
        } finally {
            setLoading(false);
        }
    };

    const getDocumentUrl = (filePath) => {
        if (!filePath) return null;
        if (filePath.startsWith('http')) return filePath;
        // Construct URL from storage
        const baseUrl = import.meta.env.VITE_API_URL?.replace('/api/v1', '') || 'http://localhost:8000';
        return `${baseUrl}/storage/${filePath}`;
    };

    const handleDownload = (filePath, fileName) => {
        const url = getDocumentUrl(filePath);
        if (url) {
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName || 'document';
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    const handlePreview = (filePath) => {
        const url = getDocumentUrl(filePath);
        if (url) {
            window.open(url, '_blank');
        }
    };

    const getStatusBadge = (status) => {
        const styles = {
            draft: { bg: '#E5E7EB', color: '#374151', label: 'Brouillon' },
            sent: { bg: '#DBEAFE', color: '#1E40AF', label: 'Envoyée' },
            paid: { bg: '#D1FAE5', color: '#065F46', label: 'Payée' },
            paid_verifying: { bg: '#FEF3C7', color: '#92400E', label: 'Payée - En vérification' },
            pending_verification: { bg: '#FEF3C7', color: '#92400E', label: 'En vérification' },
            certifying: { bg: '#E0E7FF', color: '#3730A3', label: 'Certification en cours' },
            fne_sent: { bg: '#D1FAE5', color: '#065F46', label: 'FNE Envoyée' },
            fne_received: { bg: '#D1FAE5', color: '#065F46', label: 'FNE Reçue' },
            rejected: { bg: '#FEE2E2', color: '#991B1B', label: 'Rejetée' },
            certification_failed: { bg: '#FEE2E2', color: '#991B1B', label: 'Échec certification' },
            cancelled: { bg: '#F3F4F6', color: '#6B7280', label: 'Annulée' }
        };
        const style = styles[status] || { bg: '#E5E7EB', color: '#374151', label: status };
        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: '600',
                backgroundColor: style.bg,
                color: style.color,
                textTransform: 'uppercase'
            }}>
                {style.label}
            </span>
        );
    };

    const getPaymentStatusBadge = (status) => {
        const styles = {
            unpaid: { bg: '#FEE2E2', color: '#991B1B', label: 'Non payée' },
            partial: { bg: '#FEF3C7', color: '#92400E', label: 'Partiel' },
            paid: { bg: '#D1FAE5', color: '#065F46', label: 'Payée' },
            overdue: { bg: '#FEE2E2', color: '#991B1B', label: 'En retard' }
        };
        const style = styles[status] || styles.unpaid;
        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: '600',
                backgroundColor: style.bg,
                color: style.color
            }}>
                {style.label}
            </span>
        );
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        try {
            return format(new Date(date), 'dd MMM yyyy', { locale: fr });
        } catch {
            return date;
        }
    };

    const formatDateTime = (date) => {
        if (!date) return 'N/A';
        try {
            return format(new Date(date), 'dd MMM yyyy à HH:mm', { locale: fr });
        } catch {
            return date;
        }
    };

    // Count documents
    const documentsCount = [
        invoice?.purchase_order_file,
        invoice?.delivery_note_file,
        invoice?.fne_official_file,
        invoice?.pdf_file
    ].filter(Boolean).length;

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: '1rem'
        }}>
            <div style={{
                backgroundColor: 'var(--bg-main)',
                borderRadius: 'var(--radius-lg)',
                width: '100%',
                maxWidth: '950px',
                maxHeight: '90vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '1.5rem',
                    borderBottom: '1px solid var(--border-color)',
                    backgroundColor: 'var(--primary)',
                    color: 'white'
                }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700' }}>
                            Détails de la Facture
                        </h2>
                        {invoice && (
                            <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.875rem' }}>
                                {invoice.invoice_number} - {invoice.vendor?.company_name || 'Vendeur'}
                            </p>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            color: 'white'
                        }}
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div style={{
                    display: 'flex',
                    borderBottom: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-secondary)'
                }}>
                    {[
                        { id: 'info', label: 'Facture', icon: Receipt },
                        { id: 'vendor', label: 'Vendeur', icon: Building2 },
                        { id: 'client', label: 'Client', icon: User },
                        { id: 'items', label: 'Articles', icon: ShoppingCart },
                        { id: 'documents', label: `Documents (${documentsCount})`, icon: FileText }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                flex: 1,
                                padding: '1rem',
                                border: 'none',
                                background: activeTab === tab.id ? 'var(--bg-main)' : 'transparent',
                                borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.5rem',
                                color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-secondary)',
                                fontWeight: activeTab === tab.id ? '600' : '400',
                                fontSize: '0.875rem',
                                transition: 'all 0.2s'
                            }}
                        >
                            <tab.icon size={18} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div style={{
                    flex: 1,
                    overflow: 'auto',
                    padding: '1.5rem'
                }}>
                    {loading ? (
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
                            <div style={{ textAlign: 'center' }}>
                                <Spinner size="lg" color="primary" />
                                <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Chargement des détails...</p>
                            </div>
                        </div>
                    ) : error ? (
                        <div style={{ textAlign: 'center', padding: '2rem' }}>
                            <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                            <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur</h3>
                            <p style={{ color: 'var(--text-muted)' }}>{error}</p>
                        </div>
                    ) : invoice && (
                        <>
                            {/* Tab: Facture Info */}
                            {activeTab === 'info' && (
                                <div>
                                    {/* Status Cards */}
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Statut
                                            </p>
                                            {getStatusBadge(invoice.status)}
                                        </div>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Paiement
                                            </p>
                                            {getPaymentStatusBadge(invoice.payment_status)}
                                        </div>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                FNE Certifiée
                                            </p>
                                            <span style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.25rem',
                                                color: invoice.fne_certified ? 'var(--success)' : 'var(--text-muted)'
                                            }}>
                                                {invoice.fne_certified ? <CheckCircle size={16} /> : <Clock size={16} />}
                                                {invoice.fne_certified ? 'Oui' : 'Non'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Invoice Number */}
                                    <div style={{
                                        padding: '1.25rem',
                                        background: 'linear-gradient(135deg, var(--primary) 0%, #00956A 100%)',
                                        borderRadius: 'var(--radius-md)',
                                        marginBottom: '1.5rem',
                                        textAlign: 'center'
                                    }}>
                                        <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.8)', marginBottom: '0.25rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '1px' }}>
                                            Numéro de Facture
                                        </p>
                                        <p style={{
                                            fontSize: '1.5rem',
                                            fontWeight: '800',
                                            color: '#ffffff',
                                            margin: 0,
                                            fontFamily: 'monospace',
                                            letterSpacing: '2px'
                                        }}>
                                            {invoice.invoice_number}
                                        </p>
                                        {invoice.fne_reference && (
                                            <p style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.9)', marginTop: '0.5rem' }}>
                                                N° FNE: {invoice.fne_reference}
                                            </p>
                                        )}
                                    </div>

                                    {/* Montants */}
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <DollarSign size={18} /> Montants
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Receipt} label="Sous-total HT" value={formatCurrency(invoice.subtotal_ht || 0)} />
                                        <InfoItem icon={Receipt} label="Total TVA" value={formatCurrency(invoice.total_tax || 0)} />
                                        <InfoItem icon={Receipt} label="Total TTC" value={formatCurrency(invoice.total_ttc || 0)} highlight />
                                        <InfoItem icon={CreditCard} label="Montant payé" value={formatCurrency(invoice.paid_amount || 0)} />
                                        <InfoItem icon={DollarSign} label="Net à payer" value={formatCurrency(invoice.net_to_pay || 0)} />
                                    </div>

                                    {/* Dates */}
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Calendar size={18} /> Dates
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Calendar} label="Date de création" value={formatDateTime(invoice.created_at)} />
                                        <InfoItem icon={Calendar} label="Date d'émission" value={formatDate(invoice.issue_date)} />
                                        <InfoItem icon={Calendar} label="Date d'échéance" value={formatDate(invoice.due_date)} />
                                        {invoice.fne_certified_at && (
                                            <InfoItem icon={FileCheck} label="Certifiée le" value={formatDateTime(invoice.fne_certified_at)} />
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tab: Vendeur */}
                            {activeTab === 'vendor' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Building2 size={18} /> Informations du vendeur
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Building2} label="Raison sociale" value={invoice.vendor?.company_name} />
                                        <InfoItem icon={Hash} label="Numéro de compte" value={invoice.vendor?.account_number} />
                                        <InfoItem icon={Hash} label="NCC" value={invoice.vendor?.ncc || invoice.fne_ncc} />
                                        <InfoItem icon={Mail} label="Email" value={invoice.vendor?.user?.email} />
                                        <InfoItem icon={Phone} label="Téléphone" value={invoice.vendor?.user?.phone} />
                                        <InfoItem icon={Building2} label="Type d'activité" value={invoice.vendor?.activity_type} />
                                    </div>

                                    {invoice.seller_name && (
                                        <div style={{ marginBottom: '1.5rem' }}>
                                            <InfoItem icon={User} label="Nom du vendeur (sur facture)" value={invoice.seller_name} fullWidth />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Client */}
                            {activeTab === 'client' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <User size={18} /> Informations du client
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={User} label="Nom" value={invoice.client?.name || invoice.client_name} />
                                        <InfoItem icon={Mail} label="Email" value={invoice.client?.email || invoice.client_email} />
                                        <InfoItem icon={Phone} label="Téléphone" value={invoice.client?.phone || invoice.client_phone} />
                                        <InfoItem icon={Hash} label="NCC Client" value={invoice.client?.ncc || invoice.client_ncc} />
                                    </div>

                                    {(invoice.client?.address || invoice.client_address) && (
                                        <div style={{ marginBottom: '1.5rem' }}>
                                            <InfoItem icon={Building2} label="Adresse" value={invoice.client?.address || invoice.client_address} fullWidth />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Articles */}
                            {activeTab === 'items' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <ShoppingCart size={18} /> Articles ({invoice.items?.length || 0})
                                    </h4>

                                    {invoice.items && invoice.items.length > 0 ? (
                                        <div style={{
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            overflow: 'hidden'
                                        }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                                <thead>
                                                    <tr style={{ backgroundColor: 'var(--bg-secondary)' }}>
                                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Description</th>
                                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Qté</th>
                                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Prix unit.</th>
                                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>TVA</th>
                                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {invoice.items.map((item, index) => (
                                                        <tr key={item.id || index} style={{ borderTop: '1px solid var(--border-color)' }}>
                                                            <td style={{ padding: '0.75rem 1rem' }}>
                                                                <div style={{ fontWeight: '500', color: 'var(--text-main)' }}>{item.description}</div>
                                                                {item.reference && (
                                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Réf: {item.reference}</div>
                                                                )}
                                                            </td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--text-main)' }}>{item.quantity}</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--text-main)' }}>{formatCurrency(item.unit_price)}</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--text-secondary)' }}>{item.tax_rate || 0}%</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '600', color: 'var(--text-main)' }}>{formatCurrency(item.total_ttc || item.total_ht)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div style={{ textAlign: 'center', padding: '2rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                                            <ShoppingCart size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                                            <p style={{ color: 'var(--text-muted)' }}>Aucun article sur cette facture</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Documents */}
                            {activeTab === 'documents' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <FileText size={18} /> Documents joints
                                    </h4>

                                    {/* Alert for mandatory documents */}
                                    <div style={{
                                        backgroundColor: '#FEF3C7',
                                        border: '1px solid #F59E0B',
                                        borderRadius: 'var(--radius-md)',
                                        padding: '1rem',
                                        marginBottom: '1.5rem',
                                        display: 'flex',
                                        alignItems: 'start',
                                        gap: '0.75rem'
                                    }}>
                                        <AlertCircle size={20} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                                        <div>
                                            <p style={{ fontWeight: '600', color: '#92400E', margin: '0 0 0.25rem' }}>
                                                Documents obligatoires pour validation FNE
                                            </p>
                                            <p style={{ fontSize: '0.875rem', color: '#B45309', margin: 0 }}>
                                                Le <strong>Bon de commande</strong> et le <strong>Bon de livraison ou procès verbal</strong> sont requis pour valider cette facture.
                                            </p>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Bon de commande */}
                                        <DocumentCard
                                            icon={Package}
                                            label="Bon de commande"
                                            required={true}
                                            filePath={invoice.purchase_order_file}
                                            onPreview={handlePreview}
                                            onDownload={handleDownload}
                                        />

                                        {/* Bon de livraison ou procès verbal */}
                                        <DocumentCard
                                            icon={Truck}
                                            label="Bon de livraison ou procès verbal"
                                            required={true}
                                            filePath={invoice.delivery_note_file}
                                            onPreview={handlePreview}
                                            onDownload={handleDownload}
                                        />

                                        {/* Facture PDF */}
                                        <DocumentCard
                                            icon={FileText}
                                            label="Facture PDF"
                                            required={false}
                                            filePath={invoice.pdf_file || invoice.pdf_path}
                                            onPreview={handlePreview}
                                            onDownload={handleDownload}
                                        />

                                        {/* Facture FNE Officielle */}
                                        <DocumentCard
                                            icon={FileCheck}
                                            label="Facture FNE Officielle"
                                            required={false}
                                            filePath={invoice.fne_official_file}
                                            uploadedAt={invoice.fne_official_file_uploaded_at}
                                            onPreview={handlePreview}
                                            onDownload={handleDownload}
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div style={{
                    padding: '1rem 1.5rem',
                    borderTop: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    backgroundColor: 'var(--bg-secondary)'
                }}>
                    <div>
                        {invoice && !invoice.fne_certified && invoice.status !== 'rejected' && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Vérifiez les documents avant de valider
                            </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        {invoice && !invoice.fne_certified && invoice.status !== 'rejected' && onReject && (
                            <button
                                onClick={() => {
                                    onClose();
                                    onReject(invoice.id);
                                }}
                                className="btn"
                                style={{
                                    backgroundColor: '#FEE2E2',
                                    color: '#991B1B',
                                    border: '1px solid #FCA5A5',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem'
                                }}
                            >
                                <XCircle size={18} />
                                Rejeter
                            </button>
                        )}
                        {invoice && !invoice.fne_certified && invoice.status !== 'rejected' && onValidate && (
                            <button
                                onClick={() => {
                                    onClose();
                                    onValidate(invoice.id);
                                }}
                                className="btn btn-primary"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem'
                                }}
                            >
                                <CheckCircle size={18} />
                                Valider
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="btn btn-light"
                            style={{ border: '1px solid var(--border-color)' }}
                        >
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Info Item Component
const InfoItem = ({ icon: Icon, label, value, isLink, fullWidth, highlight }) => (
    <div style={{
        padding: '0.75rem',
        backgroundColor: highlight ? 'var(--primary-lighter)' : 'var(--bg-secondary)',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${highlight ? 'var(--primary)' : 'var(--border-color)'}`,
        gridColumn: fullWidth ? '1 / -1' : 'auto'
    }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Icon size={14} style={{ color: 'var(--text-muted)' }} />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                {label}
            </span>
        </div>
        {isLink && value ? (
            <a
                href={value.startsWith('http') ? value : `https://${value}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                    fontSize: '0.875rem',
                    color: 'var(--primary)',
                    fontWeight: '500',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                }}
            >
                {value} <ExternalLink size={12} />
            </a>
        ) : (
            <span style={{
                fontSize: '0.875rem',
                color: value ? (highlight ? 'var(--primary)' : 'var(--text-main)') : 'var(--text-muted)',
                fontWeight: highlight ? '700' : '500'
            }}>
                {value || 'Non renseigné'}
            </span>
        )}
    </div>
);

// Document Card Component
const DocumentCard = ({ icon: Icon, label, required, filePath, uploadedAt, onPreview, onDownload }) => {
    const hasDocument = !!filePath;

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1rem',
            backgroundColor: hasDocument ? 'var(--bg-secondary)' : '#FEF2F2',
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${hasDocument ? 'var(--border-color)' : '#FECACA'}`
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
                <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: hasDocument ? 'var(--primary-light)' : '#FEE2E2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    <Icon size={24} style={{ color: hasDocument ? 'var(--primary)' : '#EF4444' }} />
                </div>
                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: '600', color: 'var(--text-main)' }}>
                            {label}
                        </span>
                        {required && (
                            <span style={{
                                fontSize: '0.65rem',
                                padding: '0.125rem 0.375rem',
                                backgroundColor: '#FEF3C7',
                                color: '#92400E',
                                borderRadius: '9999px',
                                fontWeight: '600'
                            }}>
                                OBLIGATOIRE
                            </span>
                        )}
                    </div>
                    {hasDocument ? (
                        <p style={{ fontSize: '0.75rem', color: 'var(--success)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <CheckCircle size={12} /> Document uploadé
                            {uploadedAt && ` le ${new Date(uploadedAt).toLocaleDateString('fr-FR')}`}
                        </p>
                    ) : (
                        <p style={{ fontSize: '0.75rem', color: '#EF4444', margin: 0, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <XCircle size={12} /> Document manquant
                        </p>
                    )}
                </div>
            </div>
            {hasDocument && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                        onClick={() => onPreview(filePath)}
                        style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--bg-main)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-secondary)'
                        }}
                        title="Voir le document"
                    >
                        <Eye size={18} />
                    </button>
                    <button
                        onClick={() => onDownload(filePath, label)}
                        style={{
                            padding: '0.5rem',
                            border: '1px solid var(--primary)',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--primary)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white'
                        }}
                        title="Télécharger"
                    >
                        <Download size={18} />
                    </button>
                </div>
            )}
        </div>
    );
};

export default InvoiceDetailsModal;
