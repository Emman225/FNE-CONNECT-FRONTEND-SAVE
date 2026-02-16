import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import PayoutStatusBadge from '../../../components/ui/PayoutStatusBadge';
import PayoutReceipt from '../../../app/shared/features/payouts/PayoutReceipt';
import PayoutValidationModal from '../../../components/modals/PayoutValidationModal';
import NewPayoutModal from '../../../components/modals/NewPayoutModal';
import { TrendingUp, Filter, Download, Eye, AlertCircle, RefreshCw, Plus, Wallet } from 'lucide-react';
import payoutService from '../../../services/payoutService';
import profileService from '../../../services/profileService';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useAuth } from '../../../auth/AuthProvider';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import DataTable from '../../../components/ui/DataTable/DataTable';
import showAlert from '../../../utils/sweetAlert';

const PayoutListPage = () => {
    const { user } = useAuth();
    const { isAdminArea } = useDashboardPath();

    // State
    const [payouts, setPayouts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('all');
    const [statistics, setStatistics] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 15
    });

    // Filter state
    const [showFilters, setShowFilters] = useState(false);
    const [dateFilters, setDateFilters] = useState({
        date_from: '',
        date_to: ''
    });
    const [activeDateFilters, setActiveDateFilters] = useState({});

    // Modals
    const [selectedPayout, setSelectedPayout] = useState(null);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [isValidationModalOpen, setIsValidationModalOpen] = useState(false);
    const [isNewPayoutModalOpen, setIsNewPayoutModalOpen] = useState(false);

    // Vendor balance
    const [vendorBalance, setVendorBalance] = useState(0);
    const [loadingBalance, setLoadingBalance] = useState(false);

    // Fetch vendor balance
    const fetchVendorBalance = useCallback(async () => {
        if (isAdminArea) return; // Only for vendors
        try {
            setLoadingBalance(true);
            const profile = await profileService.getProfile();
            setVendorBalance(profile.vendor?.balance || 0);
        } catch (err) {
            console.error('Failed to fetch vendor balance:', err);
        } finally {
            setLoadingBalance(false);
        }
    }, [isAdminArea]);

    useEffect(() => {
        fetchVendorBalance();
    }, [fetchVendorBalance]);

    // Fetch payouts
    const fetchPayouts = useCallback(async (page = 1, appliedDateFilters = {}) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                page,
                per_page: pagination.perPage,
            };

            // Apply status filter
            if (statusFilter !== 'all') {
                if (statusFilter === 'rejected') {
                    // Handle rejected filter separately - API might need special handling
                    filters.status = 'rejected_finance,rejected_admin';
                } else {
                    filters.status = statusFilter;
                }
            }

            // Apply date filters
            if (appliedDateFilters.date_from) {
                filters.date_from = appliedDateFilters.date_from;
            }
            if (appliedDateFilters.date_to) {
                filters.date_to = appliedDateFilters.date_to;
            }

            const [payoutsResponse, statsResponse] = await Promise.all([
                isAdminArea
                    ? payoutService.adminGetAll(filters)
                    : payoutService.getAll(filters),
                isAdminArea
                    ? payoutService.adminGetStatistics()
                    : payoutService.getStatistics()
            ]);

            // Get vendor info from user context for vendor dashboard (vendor endpoints don't return vendor data)
            const currentVendor = user?.vendor;

            // Transform payouts for display
            const transformedPayouts = payoutsResponse.data.map(payout => ({
                id: payout.id,
                reference: payout.reference,
                vendorId: payout.vendor_id,
                vendorName: payout.vendor?.company_name || payout.vendor?.user?.name || currentVendor?.company_name || user?.name || 'N/A',
                vendorAccountNumber: payout.vendor?.account_number || currentVendor?.account_number || 'N/A',
                invoiceNumber: payout.invoice?.invoice_number || null,
                invoiceId: payout.invoice_id || payout.invoice?.id || null,
                grossAmount: payout.gross_amount,
                commissionAmount: payout.commission_amount,
                netAmount: payout.net_amount,
                status: payout.status,
                method: payout.method,
                accountInfo: payout.account_info,
                createdAt: payout.created_at,
                updatedAt: payout.updated_at,
                processedAt: payout.processed_at,
                completedAt: payout.completed_at,
                vendorBalanceAfter: payout.vendor_balance_after,
                vendorNotes: payout.vendor_notes,
                financeValidation: payout.finance_validation,
                adminValidation: payout.admin_validation,
                _original: payout
            }));

            setPayouts(transformedPayouts);
            setStatistics(statsResponse);
            setPagination({
                currentPage: payoutsResponse.current_page,
                lastPage: payoutsResponse.last_page,
                total: payoutsResponse.total,
                perPage: payoutsResponse.per_page
            });
        } catch (err) {
            console.error('Failed to fetch payouts:', err);
            setError(err.message || 'Impossible de charger les reversements');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, pagination.perPage, isAdminArea, user]);

    useEffect(() => {
        fetchPayouts(1, activeDateFilters);
    }, [fetchPayouts, activeDateFilters]);

    // Apply date filters
    const handleApplyFilters = () => {
        setActiveDateFilters({ ...dateFilters });
        setShowFilters(false);
    };

    // Reset date filters
    const handleResetFilters = () => {
        setDateFilters({ date_from: '', date_to: '' });
        setActiveDateFilters({});
        setShowFilters(false);
    };

    // Export to CSV
    const handleExport = useCallback(() => {
        if (payouts.length === 0) {
            showAlert.warning('Export', 'Aucun reversement à exporter');
            return;
        }

        // Build CSV content (pas de colonne Commission car toujours à 0 sur les retraits)
        const headers = ['Référence', 'Vendeur', 'N° Compte', 'Date', 'Montant', 'Méthode', 'Statut'];

        const statusLabels = {
            'pending_finance': 'En attente Finance',
            'pending_admin': 'En attente Admin',
            'approved': 'Approuvé',
            'completed': 'Effectué',
            'rejected_finance': 'Rejeté (Finance)',
            'rejected_admin': 'Rejeté (Admin)'
        };

        const rows = payouts.map(p => {
            const date = p.createdAt ? format(new Date(p.createdAt), 'dd/MM/yyyy', { locale: fr }) : 'N/A';
            const method = p.method === 'wave' ? 'Wave' : p.method?.replace('_', ' ') || 'N/A';
            const statusLabel = statusLabels[p.status] || p.status;

            return [
                p.reference,
                p.vendorName,
                p.vendorAccountNumber,
                date,
                formatCurrency(p.netAmount || 0),
                method,
                statusLabel
            ];
        });

        // Create CSV string
        const csvContent = [
            headers.join(';'),
            ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        ].join('\n');

        // Add BOM for Excel UTF-8 compatibility
        const BOM = '\uFEFF';
        const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `reversements_${format(new Date(), 'yyyy-MM-dd')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [payouts]);

    // Calculate stats from data
    const payoutStats = useMemo(() => {
        const pendingFinance = payouts.filter(p => p.status === 'pending_finance');
        const pendingAdmin = payouts.filter(p => p.status === 'pending_admin');
        const approved = payouts.filter(p => p.status === 'approved');
        const completed = payouts.filter(p => p.status === 'completed');
        const rejected = payouts.filter(p => p.status.includes('rejected'));

        return {
            pendingFinance,
            pendingAdmin,
            approved,
            completed,
            rejected
        };
    }, [payouts]);

    const handleViewReceipt = (payout) => {
        setSelectedPayout(payout);
        setIsReceiptOpen(true);
    };

    const handleOpenValidation = (payout) => {
        setSelectedPayout(payout);
        setIsValidationModalOpen(true);
    };

    const handleValidate = async (payoutId, comments) => {
        const role = user.role;
        const action = 'approve';

        showAlert.loading('Validation en cours', 'Veuillez patienter...');

        try {
            // Check if this is a finance validation or admin validation based on payout status
            if (selectedPayout?.status === 'pending_finance' && role === 'FINANCE') {
                await payoutService.financeValidation(payoutId, action, comments);
                await showAlert.success('Validé', 'Retrait validé par la Finance. En attente de validation Admin.');
            } else if (selectedPayout?.status === 'pending_admin' && (role === 'ADMIN' || role === 'SUPER_ADMIN')) {
                await payoutService.adminValidation(payoutId, action, comments);
                await showAlert.success('Approuvé', 'Retrait approuvé. En cours de traitement.');
            } else {
                await showAlert.error('Erreur', 'Action non autorisée pour ce statut');
                return;
            }

            setIsValidationModalOpen(false);
            setSelectedPayout(null);
            fetchPayouts(pagination.currentPage);
        } catch (err) {
            await showAlert.error('Erreur', err.message || 'Erreur lors de la validation');
            throw err;
        }
    };

    const handleReject = async (payoutId, reason, comments) => {
        const role = user.role;
        const action = 'reject';

        showAlert.loading('Rejet en cours', 'Veuillez patienter...');

        try {
            // Check if this is a finance rejection or admin rejection based on payout status
            if (selectedPayout?.status === 'pending_finance' && role === 'FINANCE') {
                await payoutService.financeValidation(payoutId, action, comments, reason);
            } else if (selectedPayout?.status === 'pending_admin' && (role === 'ADMIN' || role === 'SUPER_ADMIN')) {
                await payoutService.adminValidation(payoutId, action, comments, reason);
            } else {
                await showAlert.error('Erreur', 'Action non autorisée pour ce statut');
                return;
            }

            await showAlert.success('Rejeté', 'Demande de retrait rejetée');
            setIsValidationModalOpen(false);
            setSelectedPayout(null);
            fetchPayouts(pagination.currentPage);
        } catch (err) {
            await showAlert.error('Erreur', err.message || 'Erreur lors du rejet');
            throw err;
        }
    };

    const handlePageChange = (page) => {
        fetchPayouts(page, activeDateFilters);
    };

    const columns = [
        {
            key: 'reference',
            label: 'Référence',
            sortable: true,
            width: '140px',
            render: (row) => <span style={{ fontWeight: '600', color: 'var(--primary)' }}>{row.reference}</span>
        },
        {
            key: 'vendorName',
            label: 'Vendeur',
            sortable: true,
            width: '160px',
            render: (row) => (
                <div>
                    <div style={{ fontWeight: '600', fontSize: '0.875rem' }}>{row.vendorName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{row.vendorAccountNumber}</div>
                </div>
            )
        },
        {
            key: 'createdAt',
            label: 'Date',
            sortable: true,
            width: '120px',
            render: (row) => format(new Date(row.createdAt), 'dd MMM yyyy', { locale: fr })
        },
        {
            key: 'netAmount',
            label: 'Montant Net',
            align: 'right',
            sortable: true,
            width: '140px',
            render: (row) => <span style={{ fontWeight: '700', color: 'var(--success)' }}>{formatCurrency(row.netAmount)}</span>
        },
        {
            key: 'status',
            label: 'Statut',
            align: 'center',
            sortable: true,
            width: '200px',
            render: (row) => <PayoutStatusBadge status={row.status} showWorkflow={true} />
        },
        {
            key: 'method',
            label: 'Méthode',
            width: '130px',
            render: (row) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: row.method === 'wave' ? '#00D9B7' : row.method === 'orange_money' ? '#FF6600' : '#FFCC00'
                    }}></div>
                    <span style={{ fontSize: '0.875rem', textTransform: 'capitalize' }}>
                        {row.method === 'wave' ? 'Wave' : row.method?.replace('_', ' ') || 'N/A'}
                    </span>
                </div>
            )
        }
    ];

    const renderRowActions = (payout) => {
        const canValidateFinance = user?.role === 'FINANCE' && payout.status === 'pending_finance';
        const canValidateAdmin = (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && payout.status === 'pending_admin';

        if (canValidateFinance || canValidateAdmin) {
            return (
                <Button
                    size="sm"
                    onClick={() => handleOpenValidation(payout)}
                    style={{ backgroundColor: '#3B82F6', fontWeight: '600' }}
                >
                    Valider
                </Button>
            );
        }

        if (payout.status === 'completed') {
            return (
                <button
                    onClick={() => handleViewReceipt(payout)}
                    style={{
                        padding: '0.5rem 1rem',
                        border: '1px solid var(--primary)',
                        borderRadius: 'var(--radius-md)',
                        background: 'white',
                        color: 'var(--primary)',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                        transition: 'all 0.2s'
                    }}
                    title="Voir reçu"
                >
                    <Eye size={16} />
                    Reçu
                </button>
            );
        }

        if (payout.status.includes('rejected')) {
            const validation = payout.financeValidation || payout.adminValidation;
            return (
                <div style={{
                    fontSize: '0.75rem',
                    color: 'var(--danger)',
                    fontStyle: 'italic',
                    maxWidth: '200px',
                    lineHeight: '1.3'
                }}>
                    {validation?.reason || 'Rejeté'}
                </div>
            );
        }

        // For vendors viewing their pending payouts - show status info
        if (payout.status === 'pending_finance') {
            return (
                <span style={{ fontSize: '0.8rem', color: 'var(--warning)', fontWeight: '500' }}>
                    ⏳ En attente validation Finance
                </span>
            );
        }

        if (payout.status === 'pending_admin') {
            return (
                <span style={{ fontSize: '0.8rem', color: 'var(--info)', fontWeight: '500' }}>
                    ⏳ En attente validation Admin
                </span>
            );
        }

        if (payout.status === 'approved') {
            return (
                <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: '500' }}>
                    ✓ Approuvé - En cours de traitement
                </span>
            );
        }

        return null;
    };

    // Loading state
    if (loading && payouts.length === 0) {
        return <PageLoader message="Chargement des reversements" />;
    }

    // Error state
    if (error && payouts.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Reversements</h1>
                        <p className="text-muted">Suivez et validez les demandes de retrait.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchPayouts()}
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
                        Reversements
                    </h1>
                    <p className="text-muted">Suivez et validez les demandes de retrait.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button
                        className="btn btn-light"
                        style={{
                            border: '1px solid var(--border-color)',
                            backgroundColor: showFilters ? 'var(--primary-lighter)' : undefined
                        }}
                        onClick={() => setShowFilters(!showFilters)}
                    >
                        <Filter size={18} /> Filtrer
                        {Object.keys(activeDateFilters).filter(k => activeDateFilters[k]).length > 0 && (
                            <span style={{
                                marginLeft: '0.5rem',
                                backgroundColor: 'var(--primary)',
                                color: 'white',
                                borderRadius: '50%',
                                width: '20px',
                                height: '20px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.75rem'
                            }}>
                                {Object.keys(activeDateFilters).filter(k => activeDateFilters[k]).length}
                            </span>
                        )}
                    </button>
                    <button
                        className="btn btn-light"
                        style={{ border: '1px solid var(--border-color)' }}
                        onClick={handleExport}
                    >
                        <Download size={18} /> Exporter
                    </button>
                </div>
            </div>

            {/* Filter Panel */}
            {showFilters && (
                <Card style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-main)' }}>Filtres par date</h3>
                        <button
                            onClick={() => setShowFilters(false)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                        >
                            ✕
                        </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-secondary)' }}>
                                Date début
                            </label>
                            <input
                                type="date"
                                value={dateFilters.date_from}
                                onChange={(e) => setDateFilters({ ...dateFilters, date_from: e.target.value })}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    backgroundColor: 'var(--bg-main)',
                                    color: 'var(--text-main)'
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-secondary)' }}>
                                Date fin
                            </label>
                            <input
                                type="date"
                                value={dateFilters.date_to}
                                onChange={(e) => setDateFilters({ ...dateFilters, date_to: e.target.value })}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    backgroundColor: 'var(--bg-main)',
                                    color: 'var(--text-main)'
                                }}
                            />
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                        <button
                            className="btn btn-light"
                            onClick={handleResetFilters}
                            style={{ border: '1px solid var(--border-color)' }}
                        >
                            Réinitialiser
                        </button>
                        <Button variant="primary" onClick={handleApplyFilters}>
                            Appliquer
                        </Button>
                    </div>
                </Card>
            )}

            {/* Solde Vendeur - Uniquement pour les vendeurs */}
            {!isAdminArea && (
                <Card style={{
                    padding: '1.5rem',
                    marginBottom: '2rem',
                    background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '16px',
                            backgroundColor: 'rgba(255,255,255,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <Wallet size={28} color="white" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.25rem' }}>
                                Solde disponible
                            </p>
                            <p style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.025em' }}>
                                {loadingBalance ? '...' : formatCurrency(vendorBalance)}
                            </p>
                        </div>
                    </div>
                    <Button
                        onClick={() => setIsNewPayoutModalOpen(true)}
                        style={{
                            backgroundColor: 'white',
                            color: '#059669',
                            fontWeight: '700',
                            padding: '0.875rem 1.5rem'
                        }}
                    >
                        <Plus size={18} /> Demander un retrait
                    </Button>
                </Card>
            )}

            {/* Filtres par Statut */}
            <div style={{
                display: 'flex',
                gap: '1rem',
                marginBottom: '2rem',
                overflowX: 'auto',
                paddingBottom: '0.5rem'
            }}>
                {[
                    { key: 'all', label: 'Tous', count: statistics?.total || pagination.total, color: 'var(--primary)' },
                    { key: 'pending_finance', label: 'En attente Finance', count: statistics?.pending_finance || 0, color: '#F59E0B' },
                    { key: 'pending_admin', label: 'En attente Admin', count: statistics?.pending_admin || 0, color: '#3B82F6' },
                    { key: 'completed', label: 'Effectués', count: statistics?.completed || 0, color: '#10B981' },
                    { key: 'rejected', label: 'Rejetés', count: statistics?.rejected || 0, color: '#EF4444' }
                ].map(filter => (
                    <button
                        key={filter.key}
                        onClick={() => setStatusFilter(filter.key === statusFilter ? 'all' : filter.key)}
                        style={{
                            padding: '0.875rem 1.5rem',
                            borderRadius: 'var(--radius-lg)',
                            border: statusFilter === filter.key ? `2px solid ${filter.color}` : '2px solid var(--border-color)',
                            backgroundColor: statusFilter === filter.key ? `${filter.color}15` : 'white',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '0.25rem',
                            minWidth: '140px',
                            transition: 'all 0.2s',
                            boxShadow: statusFilter === filter.key ? '0 4px 6px rgba(0, 0, 0, 0.1)' : 'none'
                        }}
                    >
                        <span style={{ fontSize: '1.5rem', fontWeight: '700', color: filter.color }}>
                            {filter.count}
                        </span>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', textAlign: 'center' }}>
                            {filter.label}
                        </span>
                    </button>
                ))}
            </div>

            {/* Payouts Table */}
            <Card style={{ padding: '1.5rem', overflow: 'hidden' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                    {statusFilter !== 'all' ? `Retraits - ${payouts.length} résultat(s)` : 'Historique des Reversements'}
                </h3>

                <DataTable
                    columns={columns}
                    data={payouts}
                    renderRowActions={renderRowActions}
                    searchPlaceholder="Rechercher un reversement..."
                />
            </Card>

            {/* Pagination */}
            {pagination.lastPage > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={pagination.currentPage <= 1}
                    >
                        Précédent
                    </button>
                    <span style={{ display: 'flex', alignItems: 'center', padding: '0 1rem', color: 'var(--text-muted)' }}>
                        Page {pagination.currentPage} sur {pagination.lastPage}
                    </span>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={pagination.currentPage >= pagination.lastPage}
                    >
                        Suivant
                    </button>
                </div>
            )}

            {/* Receipt Modal */}
            {isReceiptOpen && selectedPayout && (
                <div
                    className="receipt-modal-backdrop"
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.6)',
                        backdropFilter: 'blur(4px)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'center',
                        zIndex: 1000,
                        padding: '2rem 1rem',
                        overflowY: 'auto'
                    }}
                >
                    <div className="receipt-modal-container" style={{ position: 'relative', maxWidth: '850px', width: '100%', marginTop: '40px' }}>
                        <button
                            onClick={() => {
                                setIsReceiptOpen(false);
                                setSelectedPayout(null);
                            }}
                            className="no-print"
                            style={{
                                position: 'absolute',
                                top: '-40px',
                                right: '0',
                                background: 'white',
                                border: 'none',
                                cursor: 'pointer',
                                padding: '0.5rem 1rem',
                                borderRadius: '8px',
                                color: '#6b7280',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                fontSize: '0.875rem',
                                fontWeight: '500'
                            }}
                        >
                            Fermer
                        </button>
                        <PayoutReceipt
                            payout={selectedPayout._original || selectedPayout}
                            isAdmin={isAdminArea}
                        />
                    </div>
                </div>
            )}

            {/* Validation Modal */}
            <PayoutValidationModal
                isOpen={isValidationModalOpen}
                onClose={() => {
                    setIsValidationModalOpen(false);
                    setSelectedPayout(null);
                }}
                payout={selectedPayout}
                userRole={user?.role}
                onValidate={handleValidate}
                onReject={handleReject}
            />

            {/* New Payout Modal */}
            <NewPayoutModal
                isOpen={isNewPayoutModalOpen}
                onClose={() => setIsNewPayoutModalOpen(false)}
                vendorBalance={vendorBalance}
                onSuccess={() => {
                    setIsNewPayoutModalOpen(false);
                    fetchPayouts();
                    fetchVendorBalance();
                }}
            />
        </div>
    );
};

export default PayoutListPage;
