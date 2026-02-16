import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import StatusBadge from '../../../app/shared/features/documents/StatusBadge';
import DocumentTable from '../../../app/shared/features/documents/DocumentTable';
import PaymentModal from '../../../app/shared/features/payments/PaymentModal';
import ShareDocumentModal from '../../../components/modals/ShareDocumentModal';
import { Plus, Filter, Download, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import invoiceService from '../../../services/invoiceService';
import { generateDocumentPdf } from '../../../utils/documentPdfGenerator';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNotifications } from '../../../context/NotificationContext';

import showAlert from '../../../utils/sweetAlert';

// Check if commission is paid (handles both boolean and timestamp formats)
const isCommissionPaid = (doc) => {
    return doc.commission_paid === true ||
           doc.commission_paid === 1 ||
           doc.commission_paid === '1' ||
           !!doc.commission_paid_at;
};

// Map backend status to frontend display for proformas
const mapProformaStatus = (proforma) => {
    // Statut annulé
    if (proforma.status === 'cancelled') return 'cancelled';

    // Brouillon - commission non payée
    if (proforma.status === 'draft') return 'draft';

    // Statut converti - la proforma a été convertie en facture
    if (proforma.status === 'converted') return 'converted';

    // Statut expiré - proforma dépassée
    if (proforma.status === 'expired') return 'expired';

    // Complété - commission payée, téléchargeable sans filigrane
    if (proforma.status === 'completed' || isCommissionPaid(proforma)) return 'completed';

    // En attente - commission en cours de validation
    if (proforma.status === 'pending' || proforma.status === 'pending_commission') return 'pending';

    // Par défaut: brouillon
    return 'draft';
};

const ProformaListPage = () => {
    const { basePath, isAdminArea } = useDashboardPath();
    const { showSuccess, showError } = useNotifications();
    const navigate = useNavigate();

    // State
    const [proformas, setProformas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [selectedProforma, setSelectedProforma] = useState(null);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [shareDocument, setShareDocument] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [downloading, setDownloading] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 15
    });
    const [statistics, setStatistics] = useState(null);

    // Fetch proformas
    const fetchProformas = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                document_type: 'proforma',
                status: filterStatus !== 'all' ? filterStatus : undefined,
                page,
                per_page: pagination.perPage
            };

            const response = isAdminArea
                ? await invoiceService.adminGetAll(filters)
                : await invoiceService.getAll(filters);

            // Transform proformas for display
            const transformedProformas = response.data.map(proforma => {
                // Validate date before formatting - use issue_date or created_at as fallback
                const dateString = proforma.issue_date || proforma.created_at;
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
                    id: proforma.id,
                    number: proforma.invoice_number,
                    accountNumber: proforma.vendor?.account_number || 'N/A',
                    clientName: proforma.client?.name || proforma.client_name || 'N/A',
                    clientPhone: proforma.client?.phone || proforma.client_phone || '',
                    date: formattedDate,
                    amount: proforma.total_ttc || 0,
                    totalTTC: proforma.total_ttc || 0,
                    status: mapProformaStatus(proforma),
                    isComplete: isCommissionPaid(proforma) || proforma.status === 'completed',
                    validUntil: proforma.valid_until,
                    createdAt: proforma.created_at,
                    client: proforma.client,
                    commissionPaid: isCommissionPaid(proforma),
                    _original: proforma
                };
            });

            setProformas(transformedProformas);
            setPagination({
                currentPage: response.current_page,
                lastPage: response.last_page,
                total: response.total,
                perPage: response.per_page
            });

            // Calculate statistics from response
            setStatistics({
                total: response.total,
                totalAmount: transformedProformas.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
                draftCount: transformedProformas.filter(p => p.status === 'draft').length,
                pendingCount: transformedProformas.filter(p => p.status === 'pending').length
            });
        } catch (err) {
            setError(err.message || 'Impossible de charger les proformas');
        } finally {
            setLoading(false);
        }
    }, [filterStatus, pagination.perPage, isAdminArea]);

    useEffect(() => {
        fetchProformas();
    }, [fetchProformas]);

    const handlePay = (proforma) => {
        setSelectedProforma(proforma);
        setIsPaymentOpen(true);
    };

    const handleConvert = async (proforma, toType) => {
        if (toType === 'invoice') {
            const confirmMessage = isAdminArea
                ? `Voulez-vous convertir la proforma ${proforma.number} en Facture ?`
                : `Voulez-vous convertir la proforma ${proforma.number} en Facture ?\n\nLa facture sera créée en brouillon. Vous pourrez payer la commission ensuite pour lancer la certification FNE.`;

            const result = await showAlert.confirm(
                'Conversion en Facture',
                confirmMessage,
                'Convertir'
            );

            if (result.isConfirmed) {
                try {
                    if (isAdminArea) {
                        await invoiceService.adminConvert(proforma.id, 'invoice');
                    } else {
                        await invoiceService.convert(proforma.id, 'invoice');
                    }
                    navigate(`${basePath}/invoices`);
                } catch (err) {
                    showError(err.message || 'Erreur lors de la conversion');
                }
            }
        }
    };

    const handleEdit = (proforma) => {
        navigate(`${basePath}/proformas/edit/${proforma.id}`);
    };

    const handleDelete = async (proforma) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer cette proforma ?',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(proforma.id);
            try {
                await invoiceService.delete(proforma.id);
                setProformas(proformas.filter(p => p.id !== proforma.id));
                showSuccess('Proforma supprimée avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handlePageChange = (page) => {
        fetchProformas(page);
    };

    const handleDownload = (proforma) => {
        navigate(`${basePath}/proformas/${proforma.id}?download=true`);
    };

    const handleShare = (proforma) => {
        navigate(`${basePath}/proformas/${proforma.id}?share=true`);
    };

    const columns = [
        {
            key: 'id',
            label: 'Numéro',
            render: (proforma) => (
                <span style={{ fontWeight: '600', color: 'var(--primary)' }}>
                    {proforma.number}
                </span>
            )
        },
        {
            key: 'client',
            label: 'Client',
            render: (proforma) => (
                <div>
                    <div style={{ fontWeight: '500' }}>{proforma.clientName}</div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                        {proforma.clientPhone}
                    </div>
                </div>
            )
        },
        {
            key: 'date',
            label: 'Date',
            render: (proforma) => proforma.date
        },
        {
            key: 'validUntil',
            label: 'Valide jusqu\'au',
            render: (proforma) => {
                if (!proforma.validUntil) return 'N/A';
                const validDate = new Date(proforma.validUntil);
                return !isNaN(validDate.getTime())
                    ? format(validDate, 'dd MMM yyyy', { locale: fr })
                    : 'N/A';
            }
        },
        {
            key: 'amount',
            label: 'Montant TTC',
            render: (proforma) => (
                <span style={{ fontWeight: '600', fontSize: '1rem' }}>
                    {formatCurrency(proforma.totalTTC)}
                </span>
            )
        },
        {
            key: 'status',
            label: 'Statut',
            render: (proforma) => <StatusBadge status={proforma.status} type="proforma" />
        }
    ];

    // Loading state
    if (loading && proformas.length === 0) {
        return <PageLoader message="Chargement des proformas" />;
    }

    // Error state
    if (error && proformas.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Proformas</h1>
                        <p className="text-muted">Gérez vos factures proforma.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchProformas()}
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
                    <h1 style={{
                        fontSize: '1.875rem',
                        fontWeight: '800',
                        color: 'var(--primary)',
                        letterSpacing: '-0.025em',
                        marginBottom: '0.5rem'
                    }}>
                        Proformas
                    </h1>
                    <p className="text-muted">Gérez vos factures proforma. ({pagination.total} proformas)</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button className="btn btn-light" style={{ border: '1px solid var(--border-color)' }}>
                        <Filter size={18} /> Filtrer
                    </button>
                    <button className="btn btn-light" style={{ border: '1px solid var(--border-color)' }}>
                        <Download size={18} /> Exporter
                    </button>
                    <Link to={`${basePath}/proformas/new`}>
                        <Button>
                            <Plus size={18} /> Nouvelle Proforma
                        </Button>
                    </Link>
                </div>
            </div>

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
                    Complétées
                </button>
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
                                    Total Proformas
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

            {/* Proforma Table */}
            <Card style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                    Liste des Proformas
                </h3>
                <DocumentTable
                    documents={proformas}
                    type="proforma"
                    onPay={handlePay}
                    onConvert={handleConvert}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onDownload={handleDownload}
                    onShare={handleShare}
                    deletingId={deleting}
                    downloadingId={downloading}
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

            <PaymentModal
                isOpen={isPaymentOpen}
                onClose={() => setIsPaymentOpen(false)}
                invoice={selectedProforma ? {
                    number: selectedProforma.number,
                    amount: selectedProforma.totalTTC
                } : null}
                type="proforma"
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

export default ProformaListPage;
