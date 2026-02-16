import React, { useState, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import DocumentTable from '../../../app/shared/features/documents/DocumentTable';
import InvoiceCommissionModal from '../../../components/modals/InvoiceCommissionModal';
import { Plus, AlertCircle, RefreshCw, FileText, Filter, Download } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import { useNotifications } from '../../../context/NotificationContext';
import { useVendorCommission } from '../../../hooks/useVendorCommission';
import invoiceService from '../../../services/invoiceService';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

import showAlert from '../../../utils/sweetAlert';

// Check if commission is paid (handles both boolean and timestamp formats)
const isCommissionPaid = (doc) => {
    return doc.commission_paid === true ||
           doc.commission_paid === 1 ||
           doc.commission_paid === '1' ||
           !!doc.commission_paid_at;
};

// Map backend status to frontend display for quotes
const mapQuoteStatus = (quote) => {
    // Statut annulé
    if (quote.status === 'cancelled') return 'cancelled';

    // Brouillon - commission non payée
    if (quote.status === 'draft') return 'draft';

    // Statut converti - le devis a été converti en proforma ou facture
    if (quote.status === 'converted') return 'converted';

    // Statut expiré - devis dépassé
    if (quote.status === 'expired') return 'expired';

    // Complété - commission payée, téléchargeable sans filigrane
    if (quote.status === 'completed' || isCommissionPaid(quote)) return 'completed';

    // En attente - commission en cours de validation
    if (quote.status === 'pending' || quote.status === 'pending_commission') return 'pending';

    // Par défaut: brouillon
    return 'draft';
};

const QuoteListPage = () => {
    const { basePath, isAdminArea } = useDashboardPath();
    const { showSuccess, showError } = useNotifications();
    const { commissionRate } = useVendorCommission();
    const navigate = useNavigate();

    // State
    const [quotes, setQuotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [selectedQuote, setSelectedQuote] = useState(null);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [deleting, setDeleting] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 15
    });
    const [statistics, setStatistics] = useState(null);

    // Fetch quotes
    const fetchQuotes = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                document_type: 'quote',
                status: filterStatus !== 'all' ? filterStatus : undefined,
                page,
                per_page: pagination.perPage
            };

            const response = isAdminArea
                ? await invoiceService.adminGetAll(filters)
                : await invoiceService.getAll(filters);

            // Transform quotes for display
            const transformedQuotes = response.data.map(quote => {
                // Validate date before formatting - use issue_date or created_at as fallback
                const dateString = quote.issue_date || quote.created_at;
                let formattedDate = 'N/A';

                if (dateString) {
                    try {
                        const dateObj = new Date(dateString);
                        if (!isNaN(dateObj.getTime())) {
                            formattedDate = format(dateObj, 'dd MMM yyyy', { locale: fr });
                        }
                    } catch (e) {
                        // Date parsing error handled silently
                    }
                }

                return {
                    id: quote.id,
                    number: quote.invoice_number,
                    accountNumber: quote.vendor?.account_number || 'N/A',
                    clientName: quote.client?.name || quote.client_name || 'N/A',
                    clientPhone: quote.client?.phone || quote.client_phone || '',
                    date: formattedDate,
                    amount: quote.total_ttc || 0,
                    status: mapQuoteStatus(quote),
                    isComplete: isCommissionPaid(quote) || quote.status === 'completed',
                    validUntil: quote.valid_until,
                    commissionPaid: isCommissionPaid(quote),
                    _original: quote
                };
            });

            setQuotes(transformedQuotes);
            setPagination({
                currentPage: response.current_page,
                lastPage: response.last_page,
                total: response.total,
                perPage: response.per_page
            });

            // Calculate statistics from response
            setStatistics({
                total: response.total,
                totalAmount: transformedQuotes.reduce((sum, q) => sum + (parseFloat(q.amount) || 0), 0),
                draftCount: transformedQuotes.filter(q => q.status === 'draft').length,
                pendingCount: transformedQuotes.filter(q => q.status === 'pending').length
            });
        } catch (err) {
            setError(err.message || 'Impossible de charger les devis');
        } finally {
            setLoading(false);
        }
    }, [filterStatus, pagination.perPage, isAdminArea]);

    useEffect(() => {
        fetchQuotes();
    }, [fetchQuotes]);

    const handlePay = (quote) => {
        // Adapter les données du devis au format attendu par InvoiceCommissionModal
        setSelectedQuote({
            ...quote,
            totals: { totalTTC: parseFloat(quote.amount) || 0 },
            clientInfo: {
                clientName: quote.clientName || quote._original?.client_name || 'N/A',
                currency: quote._original?.currency || 'XOF',
            },
        });
        setIsPaymentOpen(true);
    };

    const handleCommissionPaymentSuccess = async () => {
        setIsPaymentOpen(false);
        setSelectedQuote(null);
        await showAlert.success('Commission payée', 'La commission a été payée avec succès. Votre devis est maintenant finalisé.');
        fetchQuotes(pagination.currentPage);
    };

    const handleConvert = async (quote, toType) => {
        const typeLabel = toType === 'proforma' ? 'Proforma' : 'Facture';
        const confirmMessage = isAdminArea
            ? `Voulez-vous convertir le devis ${quote.number} en ${typeLabel} ?`
            : toType === 'invoice'
                ? `Voulez-vous convertir le devis ${quote.number} en Facture ?\n\nLa facture sera créée en brouillon. Vous pourrez payer la commission ensuite pour lancer la certification FNE.`
                : `Voulez-vous convertir le devis ${quote.number} en Proforma ?`;

        const result = await showAlert.confirm(
            `Conversion en ${typeLabel}`,
            confirmMessage,
            'Convertir'
        );

        if (result.isConfirmed) {
            try {
                if (isAdminArea) {
                    await invoiceService.adminConvert(quote.id, toType);
                } else {
                    await invoiceService.convert(quote.id, toType);
                }
                navigate(`${basePath}/${toType === 'proforma' ? 'proformas' : 'invoices'}`);
            } catch (err) {
                showError(err.message || 'Erreur lors de la conversion');
            }
        }
    };

    const handleEdit = (quote) => {
        navigate(`${basePath}/quotes/edit/${quote.id}`);
    };

    const handleDelete = async (quote) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer ce devis ?',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(quote.id);
            try {
                await invoiceService.delete(quote.id);
                setQuotes(quotes.filter(q => q.id !== quote.id));
                showSuccess('Devis supprimé avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handlePageChange = (page) => {
        fetchQuotes(page);
    };

    const handleDownload = (quote) => {
        navigate(`${basePath}/quotes/${quote.id}?download=true`);
    };

    const handleShare = (quote) => {
        navigate(`${basePath}/quotes/${quote.id}?share=true`);
    };

    // Loading state
    if (loading && quotes.length === 0) {
        return <PageLoader message="Chargement des devis" />;
    }

    // Error state
    if (error && quotes.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Devis</h1>
                        <p className="text-muted">Gérez vos propositions commerciales.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchQuotes()}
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
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Devis</h1>
                    <p className="text-muted">Gérez vos propositions commerciales. ({pagination.total} devis)</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button className="btn btn-light" style={{ border: '1px solid var(--border-color)' }}>
                        <Filter size={18} /> Filtrer
                    </button>
                    <button className="btn btn-light" style={{ border: '1px solid var(--border-color)' }}>
                        <Download size={18} /> Exporter
                    </button>
                    <Link to={`${basePath}/quotes/new`}>
                        <button className="btn btn-primary">
                            <Plus size={20} /> Nouveau Devis
                        </button>
                    </Link>
                </div>
            </div>

            {/* Stats Cards */}
            {statistics && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '1.5rem',
                    marginBottom: '2.5rem'
                }}>
                    <Card style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <div style={{
                                padding: '0.75rem',
                                backgroundColor: 'var(--primary-lighter)',
                                borderRadius: 'var(--radius-lg)'
                            }}>
                                <FileText size={24} color="var(--primary)" />
                            </div>
                            <div>
                                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                    Total Devis
                                </p>
                                <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                    {statistics.total}
                                </h3>
                            </div>
                        </div>
                    </Card>

                    <Card style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <div style={{
                                padding: '0.75rem',
                                backgroundColor: 'var(--secondary-lighter)',
                                borderRadius: 'var(--radius-lg)'
                            }}>
                                <FileText size={24} color="var(--secondary)" />
                            </div>
                            <div>
                                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                    Montant Total
                                </p>
                                <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                    {formatCurrency(statistics.totalAmount)}
                                </h3>
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                <button
                    onClick={() => setFilterStatus('all')}
                    className={`btn ${filterStatus === 'all' ? 'btn-primary' : 'btn-light'}`}
                    style={{ borderRadius: '2rem', padding: '0.5rem 1.25rem', backgroundColor: filterStatus === 'all' ? 'var(--primary)' : 'white' }}
                >
                    Tous
                </button>
                <button
                    onClick={() => setFilterStatus('draft')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'draft' ? 'var(--secondary-lighter)' : 'white',
                        color: filterStatus === 'draft' ? 'var(--secondary)' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)'
                    }}
                >
                    Brouillons
                </button>
                <button
                    onClick={() => setFilterStatus('completed')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'completed' ? 'var(--success-light)' : 'white',
                        color: filterStatus === 'completed' ? 'var(--success)' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)'
                    }}
                >
                    Complétés
                </button>
            </div>

            <Card style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                    Liste des Devis
                </h3>
                <DocumentTable
                    documents={quotes}
                    type="quote"
                    onPay={handlePay}
                    onConvert={handleConvert}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onDownload={handleDownload}
                    onShare={handleShare}
                    deletingId={deleting}
                />
            </Card>

            {/* Pagination */}
            {pagination.lastPage > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={pagination.currentPage <= 1 || loading}
                    >
                        Précédent
                    </button>
                    <span style={{ display: 'flex', alignItems: 'center', padding: '0 1rem', color: 'var(--text-muted)' }}>
                        Page {pagination.currentPage} sur {pagination.lastPage}
                    </span>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={pagination.currentPage >= pagination.lastPage || loading}
                    >
                        Suivant
                    </button>
                </div>
            )}

            {selectedQuote && (
                <InvoiceCommissionModal
                    isOpen={isPaymentOpen}
                    onClose={() => { setIsPaymentOpen(false); setSelectedQuote(null); }}
                    onPaymentSuccess={handleCommissionPaymentSuccess}
                    invoice={selectedQuote}
                    commissionRate={commissionRate}
                    invoiceId={selectedQuote.id}
                />
            )}

        </div>
    );
};

export default QuoteListPage;
