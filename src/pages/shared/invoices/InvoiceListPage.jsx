import React, { useState, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import Spinner from '../../../components/ui/Spinner';
import DocumentTable from '../../../app/shared/features/documents/DocumentTable';
import InvoiceCommissionModal from '../../../components/modals/InvoiceCommissionModal';
import FneInvoiceModal from '../../../app/shared/features/invoices/FneInvoiceModal';
import FneUploadModal from '../../../app/shared/features/invoices/FneUploadModal';
import ShareDocumentModal from '../../../components/modals/ShareDocumentModal';
import { Plus, Filter, Download, AlertCircle, RefreshCw, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import { useNotifications } from '../../../context/NotificationContext';
import { useVendorCommission } from '../../../hooks/useVendorCommission';
import invoiceService from '../../../services/invoiceService';
import { generateDocumentPdf } from '../../../utils/documentPdfGenerator';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

import showAlert from '../../../utils/sweetAlert';

// Helper function to safely format dates
const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
        const dateObj = new Date(dateString);
        if (!isNaN(dateObj.getTime())) {
            return format(dateObj, 'dd MMM yyyy', { locale: fr });
        }
    } catch (e) {
        console.warn('Invalid date:', dateString);
    }
    return 'N/A';
};

// Map backend status to frontend display
const mapInvoiceStatus = (invoice) => {
    // 1. Statuts explicites prioritaires
    if (invoice.status === 'cancelled') return 'cancelled';
    if (invoice.status === 'draft') return 'draft';

    // 2. FNE workflow statuses
    if (invoice.status === 'fne_sent') return 'fne_sent';
    if (invoice.status === 'fne_received') return 'fne_received';
    if (invoice.status === 'certified') return 'certified';
    if (invoice.status === 'paid_verifying') return 'paid_verifying';
    if (invoice.status === 'pending_verification') return 'paid_verifying';
    if (invoice.status === 'certifying') return 'certifying';
    if (invoice.status === 'certification_failed') return 'certification_failed';

    // 3. Statuts de document explicites
    if (invoice.status === 'completed') return 'completed';
    if (invoice.status === 'pending' || invoice.status === 'pending_commission') return 'pending_commission';
    if (invoice.status === 'converted') return 'converted';
    if (invoice.status === 'expired') return 'expired';
    if (invoice.status === 'rejected') return 'rejected';

    // 4. FNE certifié via flag booléen
    if (invoice.fne_certified) return 'fne_generated';

    // 5. Logique composite basée sur le paiement
    if (invoice.payment_status === 'paid' && invoice.commission_paid) return 'paid_verifying';
    if (invoice.payment_status === 'partial') return 'partial';
    if (invoice.payment_status === 'overdue') return 'late';

    // 6. Default
    return 'draft';
};

// Transform API invoice to table format
const transformInvoice = (invoice) => ({
    id: invoice.id,
    accountNumber: invoice.vendor?.account_number || 'N/A',
    number: invoice.invoice_number,
    clientName: invoice.client_name || invoice.client?.name || 'Client non spécifié',
    clientPhone: invoice.client_phone || invoice.client?.phone || '',
    date: formatDate(invoice.issue_date || invoice.created_at),
    amount: invoice.total_ttc,
    status: mapInvoiceStatus(invoice),
    isComplete: invoice.items?.length > 0,
    type: invoice.type,
    // Keep original data for modals
    _original: invoice
});

const InvoiceListPage = () => {
    const { basePath, isAdminArea } = useDashboardPath();
    const navigate = useNavigate();
    const { showSuccess, showError } = useNotifications();
    const { commissionRate } = useVendorCommission();

    // State
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 15
    });

    // Modals
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [isFneModalOpen, setIsFneModalOpen] = useState(false);
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [shareDocument, setShareDocument] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [downloading, setDownloading] = useState(null);

    // Fetch invoices
    const fetchInvoices = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                document_type: 'invoice',
                page,
                per_page: pagination.perPage,
                search: searchQuery || undefined,
            };

            // Map filter status to API parameters
            if (filterStatus !== 'all') {
                switch (filterStatus) {
                    case 'draft':
                        filters.status = 'draft';
                        break;
                    case 'pending_verification':
                        filters.status = 'pending_verification';
                        break;
                    case 'paid_verifying':
                        filters.status = 'paid_verifying';
                        break;
                    case 'fne_sent':
                        filters.status = 'fne_sent';
                        break;
                    case 'fne_received':
                        // Vendeur: "FNE Reçu" = même statut que "FNE Envoyée" côté admin (fne_sent)
                        filters.status = 'fne_sent';
                        break;
                    default:
                        filters.status = filterStatus;
                }
            }

            const response = isAdminArea
                ? await invoiceService.adminGetAll(filters)
                : await invoiceService.getAll(filters);

            const transformedInvoices = response.data.map(transformInvoice);
            setInvoices(transformedInvoices);
            setPagination({
                currentPage: response.current_page,
                lastPage: response.last_page,
                total: response.total,
                perPage: response.per_page
            });
        } catch (err) {
            console.error('Failed to fetch invoices:', err);
            setError(err.message || 'Impossible de charger les factures');
        } finally {
            setLoading(false);
        }
    }, [filterStatus, searchQuery, pagination.perPage, isAdminArea]);

    useEffect(() => {
        fetchInvoices();
    }, [fetchInvoices]);

    // Filter locally for quick filtering (API already filtered)
    const displayedInvoices = invoices;

    const handlePay = (invoice) => {
        const original = invoice._original || {};
        const hasPurchaseOrder = !!original.purchase_order_file;
        const hasDeliveryNote = !!original.delivery_note_file;

        if (!hasPurchaseOrder || !hasDeliveryNote) {
            const missing = [];
            if (!hasPurchaseOrder) missing.push('• Bon de commande ou contrat');
            if (!hasDeliveryNote) missing.push('• Bon de livraison ou procès verbal');

            showAlert.error(
                'Documents justificatifs manquants',
                `Veuillez d'abord renseigner les documents suivants avant de procéder au paiement :\n\n${missing.join('\n')}\n\nModifiez la facture pour ajouter ces documents.`
            );
            return;
        }

        // Adapter les données de la facture au format attendu par InvoiceCommissionModal
        setSelectedInvoice({
            ...invoice,
            totals: { totalTTC: parseFloat(invoice.amount) || 0 },
            clientInfo: {
                clientName: invoice.clientName || invoice._original?.client_name || 'N/A',
                currency: invoice._original?.currency || 'XOF',
            },
        });
        setIsPaymentOpen(true);
    };

    const handleGenerateFne = (invoice) => {
        setSelectedInvoice(invoice._original || invoice);
        setIsFneModalOpen(true);
    };

    const handleUploadFne = (invoice) => {
        setSelectedInvoice(invoice._original || invoice);
        setIsUploadModalOpen(true);
    };

    const handleShare = (invoice) => {
        navigate(`${basePath}/invoices/${invoice.id}?share=true`);
    };

    const handleDownload = (invoice) => {
        navigate(`${basePath}/invoices/${invoice.id}?download=true`);
    };

    const handleEdit = (invoice) => {
        navigate(`${basePath}/invoices/edit/${invoice.id}`);
    };

    const handleDelete = async (invoice) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer cette facture ?',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(invoice.id);
            try {
                await invoiceService.delete(invoice.id);
                setInvoices(invoices.filter(inv => inv.id !== invoice.id));
                showSuccess('Facture supprimée avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        fetchInvoices(1);
    };

    const handlePageChange = (page) => {
        fetchInvoices(page);
    };

    // Render loading state
    if (loading && invoices.length === 0) {
        return <PageLoader message="Chargement des factures" />;
    }

    // Render error state
    if (error && invoices.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Factures</h1>
                        <p className="text-muted">Gérez vos factures et suivis de paiements.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchInvoices()}
                        loading={loading}
                        icon={<RefreshCw size={18} />}
                    >
                        Réessayer
                    </Button>
                </Card>
            </div>
        );
    }

    return (
        <div>
            <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Factures</h1>
                    <p className="text-muted">Gérez vos factures et suivis de paiements.</p>
                </div>
                <Link to={`${basePath}/invoices/new`}>
                    <button className="btn btn-primary">
                        <Plus size={20} /> Nouvelle Facture
                    </button>
                </Link>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSearch} style={{ marginBottom: '1.5rem' }}>
                <div style={{
                    display: 'flex',
                    gap: '0',
                    maxWidth: '500px',
                    backgroundColor: 'white',
                    borderRadius: '12px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                    border: '1px solid var(--border-color)',
                    overflow: 'hidden',
                    transition: 'box-shadow 0.2s ease'
                }}>
                    <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                        <Search size={20} style={{
                            position: 'absolute',
                            left: '16px',
                            color: 'var(--text-muted)',
                            pointerEvents: 'none'
                        }} />
                        <input
                            type="text"
                            placeholder="Rechercher par numéro, client..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{
                                flex: 1,
                                paddingLeft: '48px',
                                paddingRight: '16px',
                                paddingTop: '14px',
                                paddingBottom: '14px',
                                border: 'none',
                                outline: 'none',
                                fontSize: '0.95rem',
                                backgroundColor: 'transparent',
                                color: 'var(--text-main)'
                            }}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem',
                            padding: '14px 24px',
                            backgroundColor: 'var(--primary)',
                            color: 'white',
                            border: 'none',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.7 : 1,
                            transition: 'background-color 0.2s ease'
                        }}
                    >
                        <Search size={18} />
                        <span>{loading ? 'Recherche...' : 'Rechercher'}</span>
                    </button>
                </div>
            </form>

            {/* Filters Toolbar */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                <button
                    onClick={() => setFilterStatus('all')}
                    className={`btn ${filterStatus === 'all' ? 'btn-primary' : 'btn-light'}`}
                    style={{ borderRadius: '2rem', padding: '0.5rem 1.25rem', backgroundColor: filterStatus === 'all' ? 'var(--primary)' : 'white' }}
                >
                    Toutes ({pagination.total})
                </button>
                <button
                    onClick={() => setFilterStatus('draft')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'draft' ? '#F3F4F6' : 'white',
                        color: filterStatus === 'draft' ? '#6B7280' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)',
                        fontWeight: filterStatus === 'draft' ? '600' : '500'
                    }}
                >
                    Brouillon
                </button>
                <button
                    onClick={() => setFilterStatus('paid_verifying')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'paid_verifying' ? '#E0F2FE' : 'white',
                        color: filterStatus === 'paid_verifying' ? '#0369A1' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)',
                        fontWeight: filterStatus === 'paid_verifying' ? '600' : '500'
                    }}
                >
                    FNE Envoyées
                </button>
                {isAdminArea ? (
                    <button
                        onClick={() => setFilterStatus('fne_sent')}
                        className={`btn`}
                        style={{
                            borderRadius: '2rem',
                            padding: '0.5rem 1.25rem',
                            backgroundColor: filterStatus === 'fne_sent' ? '#DCFCE7' : 'white',
                            color: filterStatus === 'fne_sent' ? '#16A34A' : 'var(--text-muted)',
                            border: '1px solid var(--border-color)',
                            fontWeight: filterStatus === 'fne_sent' ? '600' : '500'
                        }}
                    >
                        FNE Transmise
                    </button>
                ) : (
                    <button
                        onClick={() => setFilterStatus('fne_received')}
                        className={`btn`}
                        style={{
                            borderRadius: '2rem',
                            padding: '0.5rem 1.25rem',
                            backgroundColor: filterStatus === 'fne_received' ? '#DCFCE7' : 'white',
                            color: filterStatus === 'fne_received' ? '#16A34A' : 'var(--text-muted)',
                            border: '1px solid var(--border-color)',
                            fontWeight: filterStatus === 'fne_received' ? '600' : '500'
                        }}
                    >
                        FNE Reçu
                    </button>
                )}
            </div>

            <DocumentTable
                documents={displayedInvoices}
                type="invoice"
                onPay={handlePay}
                onGenerateFne={handleGenerateFne}
                onUploadFne={handleUploadFne}
                onDownload={handleDownload}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onShare={handleShare}
                deletingId={deleting}
                downloadingId={downloading}
            />

            {/* Pagination */}
            {pagination.lastPage > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={pagination.currentPage <= 1 || loading}
                    >
                        {loading ? <Spinner size="xs" color="gray" /> : 'Précédent'}
                    </button>
                    <span style={{ display: 'flex', alignItems: 'center', padding: '0 1rem', color: 'var(--text-muted)' }}>
                        Page {pagination.currentPage} sur {pagination.lastPage}
                    </span>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={pagination.currentPage >= pagination.lastPage || loading}
                    >
                        {loading ? <Spinner size="xs" color="gray" /> : 'Suivant'}
                    </button>
                </div>
            )}

            {selectedInvoice && (
                <InvoiceCommissionModal
                    isOpen={isPaymentOpen}
                    onClose={() => { setIsPaymentOpen(false); setSelectedInvoice(null); }}
                    onPaymentSuccess={async () => {
                        setIsPaymentOpen(false);
                        setSelectedInvoice(null);
                        await showAlert.success('Commission payée', 'La commission a été payée avec succès. Votre facture est maintenant finalisée.');
                        fetchInvoices(pagination.currentPage);
                    }}
                    invoice={selectedInvoice}
                    commissionRate={commissionRate}
                    invoiceId={selectedInvoice.id}
                />
            )}

            <FneInvoiceModal
                isOpen={isFneModalOpen}
                onClose={() => {
                    setIsFneModalOpen(false);
                    fetchInvoices(pagination.currentPage);
                }}
                invoice={selectedInvoice}
            />

            <FneUploadModal
                isOpen={isUploadModalOpen}
                onClose={() => {
                    setIsUploadModalOpen(false);
                    fetchInvoices(pagination.currentPage);
                }}
                invoice={selectedInvoice}
            />

            <ShareDocumentModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                document={shareDocument}
                isAdminArea={isAdminArea}
            />
        </div>
    );
};

export default InvoiceListPage;
