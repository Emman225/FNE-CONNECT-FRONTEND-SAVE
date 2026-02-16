import React, { useState, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import StatusBadge from '../../../app/shared/features/documents/StatusBadge';
import { useNavigate } from 'react-router-dom';
import { Eye, CheckCircle, XCircle, Clock, Trash2, AlertCircle, RefreshCw, Gift, Loader2, Power } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNotifications } from '../../../context/NotificationContext';
import vendorAdminService from '../../../services/vendorAdminService';
import { formatCurrency } from '../../../utils/financialUtils';
import VendorDetailsModal from './VendorDetailsModal';
import DataTable from '../../../components/ui/DataTable/DataTable';
import showAlert from '../../../utils/sweetAlert';

const VendorManagementPage = () => {
    const navigate = useNavigate();
    const { showSuccess, showWarning, showError } = useNotifications();

    // State
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [selectedVendorId, setSelectedVendorId] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [statusFilter, setStatusFilter] = useState('all');
    const [kycFilter, setKycFilter] = useState('all');
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 20
    });
    const [statistics, setStatistics] = useState(null);

    // Fetch vendors
    const fetchVendors = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                status: statusFilter !== 'all' ? statusFilter : undefined,
                kyc_status: kycFilter !== 'all' ? kycFilter : undefined,
                page,
                per_page: pagination.perPage
            };

            const [vendorsResponse, statsResponse] = await Promise.all([
                vendorAdminService.getAll(filters),
                vendorAdminService.getStatistics()
            ]);

            // Handle both array and paginated response structures
            const vendorsData = Array.isArray(vendorsResponse)
                ? vendorsResponse
                : (vendorsResponse?.data || []);

            // Transform vendors for display
            const transformedVendors = vendorsData.map(vendor => ({
                id: vendor.id,
                accountNumber: vendor.account_number,
                name: vendor.user?.name || 'N/A',
                email: vendor.user?.email || 'N/A',
                phone: vendor.user?.phone || 'N/A',
                company: vendor.company_name,
                registeredAt: vendor.created_at,
                kycStatus: vendor.kyc_status,
                accountStatus: vendor.status,
                totalSales: vendor.total_revenue || 0,
                commissionsPaid: vendor.total_commissions || 0,
                documentsCount: vendor.invoices_count || 0,
                balance: vendor.balance || 0,
                _original: vendor
            }));

            setVendors(transformedVendors);
            setStatistics(statsResponse);

            // Handle pagination data
            if (vendorsResponse && !Array.isArray(vendorsResponse)) {
                setPagination({
                    currentPage: vendorsResponse.current_page || 1,
                    lastPage: vendorsResponse.last_page || 1,
                    total: vendorsResponse.total || transformedVendors.length,
                    perPage: vendorsResponse.per_page || pagination.perPage
                });
            } else {
                setPagination(prev => ({
                    ...prev,
                    total: transformedVendors.length
                }));
            }
        } catch (err) {
            setError(err.message || 'Impossible de charger les vendeurs');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, kycFilter, pagination.perPage]);

    useEffect(() => {
        fetchVendors();
    }, [fetchVendors]);

    // Gestion des filtres avec réinitialisation de la pagination
    const handleStatusFilterChange = (value) => {
        setStatusFilter(value);
        // La pagination sera réinitialisée automatiquement via le useCallback
    };

    const handleKycFilterChange = (value) => {
        setKycFilter(value);
    };

    const handleResetFilters = () => {
        setStatusFilter('all');
        setKycFilter('all');
    };

    const getKycStatusColor = (status) => {
        switch (status) {
            case 'approved': return { bg: '#D1FAE5', color: '#065F46', border: '#10B981' };
            case 'pending':
            case 'incomplete': return { bg: '#FEF3C7', color: '#92400E', border: '#F59E0B' };
            case 'rejected': return { bg: '#FEE2E2', color: '#991B1B', border: '#EF4444' };
            default: return { bg: '#F3F4F6', color: '#6B7280', border: '#9CA3AF' };
        }
    };

    const handleApproveKyc = async (vendor) => {
        setActionLoading(vendor.id);
        try {
            await vendorAdminService.updateKycStatus(vendor.id, 'approved');
            setVendors(vendors.map(v => v.id === vendor.id ? { ...v, kycStatus: 'approved' } : v));
            showSuccess(`KYC approuvé pour ${vendor.name}`);
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'approbation du KYC');
        } finally {
            setActionLoading(null);
        }
    };

    const handleRejectKyc = async (vendor) => {
        const result = await showAlert.prompt(
            'Motif du rejet',
            'Veuillez indiquer la raison du rejet du KYC :',
            'Ex: Documents invalides ou illisibles...'
        );

        if (result.isConfirmed && result.value) {
            setActionLoading(vendor.id);
            try {
                await vendorAdminService.updateKycStatus(vendor.id, 'rejected', result.value);
                setVendors(vendors.map(v => v.id === vendor.id ? { ...v, kycStatus: 'rejected' } : v));
                showWarning(`KYC rejeté pour ${vendor.name}`);
            } catch (err) {
                showError(err.message || 'Erreur lors du rejet du KYC');
            } finally {
                setActionLoading(null);
            }
        }
    };

    const handleSuspendAccount = async (vendor) => {
        if (vendor.accountStatus === 'active') {
            // Suspendre le compte
            const result = await showAlert.prompt(
                'Suspendre le compte',
                `Veuillez indiquer la raison de la suspension du compte de ${vendor.name} :`,
                'Ex: Non-respect des conditions d\'utilisation...'
            );

            if (result.isConfirmed && result.value) {
                setActionLoading(vendor.id);
                try {
                    await vendorAdminService.updateStatus(vendor.id, 'suspended', result.value);
                    setVendors(vendors.map(v => v.id === vendor.id ? { ...v, accountStatus: 'suspended' } : v));
                    showWarning(`Compte suspendu pour ${vendor.name}`);
                } catch (err) {
                    showError(err.message || 'Erreur lors de la suspension du compte');
                } finally {
                    setActionLoading(null);
                }
            }
        } else if (vendor.accountStatus === 'pending') {
            // Activer le compte (première activation)
            const result = await showAlert.confirm(
                'Activer le compte',
                `Êtes-vous sûr de vouloir activer le compte de ${vendor.name} ?`,
                'Activer'
            );

            if (result.isConfirmed) {
                setActionLoading(vendor.id);
                try {
                    await vendorAdminService.updateStatus(vendor.id, 'active');
                    setVendors(vendors.map(v => v.id === vendor.id ? { ...v, accountStatus: 'active' } : v));
                    showSuccess(`Compte activé pour ${vendor.name}`);
                } catch (err) {
                    showError(err.message || 'Erreur lors de l\'activation du compte');
                } finally {
                    setActionLoading(null);
                }
            }
        } else {
            // Réactiver le compte (suspendu/bloqué)
            const result = await showAlert.confirm(
                'Réactiver le compte',
                `Êtes-vous sûr de vouloir réactiver le compte de ${vendor.name} ?`,
                'Réactiver'
            );

            if (result.isConfirmed) {
                setActionLoading(vendor.id);
                try {
                    await vendorAdminService.updateStatus(vendor.id, 'active');
                    setVendors(vendors.map(v => v.id === vendor.id ? { ...v, accountStatus: 'active' } : v));
                    showSuccess(`Compte réactivé pour ${vendor.name}`);
                } catch (err) {
                    showError(err.message || 'Erreur lors de la réactivation du compte');
                } finally {
                    setActionLoading(null);
                }
            }
        }
    };

    const handleDeleteVendor = async (id) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer ce vendeur ? Cette action est irréversible.',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(id);
            try {
                await vendorAdminService.delete(id);
                setVendors(vendors.filter(v => v.id !== id));
                showSuccess('Vendeur supprimé avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handleCreateTrialSubscription = async (vendor) => {
        const result = await showAlert.confirm(
            'Abonnement d\'essai',
            `Créer un abonnement d'essai de 30 jours pour ${vendor.name} ?`,
            'Créer'
        );

        if (result.isConfirmed) {
            setActionLoading(vendor.id);
            try {
                await vendorAdminService.createTrialSubscription(vendor.id, 30);
                showSuccess(`Abonnement d'essai créé pour ${vendor.name}`);
                fetchVendors(pagination.currentPage);
            } catch (err) {
                showError(err.message || 'Erreur lors de la création de l\'abonnement');
            } finally {
                setActionLoading(null);
            }
        }
    };

    const handleOpenDetailsModal = (vendor) => {
        setSelectedVendorId(vendor.id);
        setIsDetailsModalOpen(true);
    };

    const handleCloseDetailsModal = () => {
        setIsDetailsModalOpen(false);
        setSelectedVendorId(null);
    };

    const handlePageChange = (page) => {
        fetchVendors(page);
    };

    const columns = [
        {
            key: 'accountNumber',
            label: 'N° Compte',
            sortable: true,
            render: (row) => (
                <span style={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'var(--primary)' }}>
                    {row.accountNumber}
                </span>
            )
        },
        {
            key: 'name',
            label: 'Vendeur',
            sortable: true,
            render: (row) => (
                <div>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>{row.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{row.email}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{row.phone}</div>
                </div>
            )
        },
        {
            key: 'company',
            label: 'Entreprise',
            sortable: true
        },
        {
            key: 'totalSales',
            label: 'CA Total',
            sortable: true,
            render: (row) => (
                <span style={{ fontWeight: '600' }}>
                    {formatCurrency(row.totalSales)}
                </span>
            )
        },
        {
            key: 'kycStatus',
            label: 'KYC',
            sortable: true,
            render: (row) => {
                const kycStyle = getKycStatusColor(row.kycStatus);
                return (
                    <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        backgroundColor: kycStyle.bg,
                        color: kycStyle.color,
                        border: `1px solid ${kycStyle.border}`,
                        textTransform: 'uppercase'
                    }}>
                        {row.kycStatus === 'approved' ? 'Approuvé' :
                         row.kycStatus === 'pending' || row.kycStatus === 'incomplete' ? 'En attente' :
                         row.kycStatus === 'rejected' ? 'Rejeté' : row.kycStatus}
                    </span>
                );
            }
        },
        {
            key: 'accountStatus',
            label: 'Statut',
            sortable: true,
            render: (row) => (
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '9999px',
                    fontSize: '0.75rem',
                    fontWeight: '600',
                    backgroundColor: row.accountStatus === 'active' ? 'var(--success-light)' : '#FEE2E2',
                    color: row.accountStatus === 'active' ? 'var(--success)' : '#DC2626',
                    textTransform: 'uppercase'
                }}>
                    {row.accountStatus === 'active' ? 'Actif' :
                     row.accountStatus === 'pending' ? 'En attente' : 'Suspendu'}
                </span>
            )
        }
    ];

    const renderActions = (row) => {
        const isLoading = actionLoading === row.id || deleting === row.id;

        if (isLoading) {
            return (
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', padding: '0.25rem' }}>
                    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                {/* Voir détails */}
                <button className="btn-icon" title="Voir détails" onClick={() => handleOpenDetailsModal(row)}>
                    <Eye size={16} />
                </button>

                {/* KYC : mutuellement exclusifs */}
                {row.kycStatus !== 'approved' && (
                    <button className="btn-icon" title="Approuver KYC" onClick={() => handleApproveKyc(row)} style={{ color: 'var(--success)' }}>
                        <CheckCircle size={16} />
                    </button>
                )}
                {row.kycStatus === 'approved' && (
                    <button className="btn-icon" title="Rejeter KYC" onClick={() => handleRejectKyc(row)} style={{ color: 'var(--warning)' }}>
                        <XCircle size={16} />
                    </button>
                )}

                {/* Statut : Activer / Suspendre / Réactiver */}
                {row.accountStatus === 'pending' && (
                    <button className="btn-icon" title="Activer" onClick={() => handleSuspendAccount(row)} style={{ color: 'var(--success)' }}>
                        <Power size={16} />
                    </button>
                )}
                {row.accountStatus === 'active' && (
                    <button className="btn-icon" title="Suspendre" onClick={() => handleSuspendAccount(row)} style={{ color: 'var(--warning)' }}>
                        <Clock size={16} />
                    </button>
                )}
                {(row.accountStatus === 'suspended' || row.accountStatus === 'blocked') && (
                    <button className="btn-icon" title="Réactiver" onClick={() => handleSuspendAccount(row)} style={{ color: 'var(--primary)' }}>
                        <RefreshCw size={16} />
                    </button>
                )}

                {/* Abonnement essai */}
                <button className="btn-icon" title="Abonnement essai" onClick={() => handleCreateTrialSubscription(row)}>
                    <Gift size={16} />
                </button>

                {/* Supprimer */}
                <button className="btn-icon" title="Supprimer" onClick={() => handleDeleteVendor(row.id)} style={{ color: 'var(--danger)' }}>
                    <Trash2 size={16} />
                </button>
            </div>
        );
    };

    // Loading state
    if (loading && vendors.length === 0) {
        return <PageLoader message="Chargement des vendeurs" />;
    }

    // Error state
    if (error && vendors.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', marginBottom: '0.5rem' }}>
                            Gestion des Vendeurs
                        </h1>
                        <p className="text-muted">Gérez les vendeurs, validez les KYC et surveillez l'activité.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchVendors()}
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
            <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
            <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', marginBottom: '0.5rem' }}>
                        Gestion des Vendeurs
                    </h1>
                    <p className="text-muted">Gérez les vendeurs, validez les KYC et surveillez l'activité. ({pagination.total} vendeurs)</p>
                </div>
            </div>

            {/* Stats Cards */}
            {statistics && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '1.5rem',
                    marginBottom: '2rem'
                }}>
                    <Card
                        style={{
                            padding: '1.25rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            border: statusFilter === 'all' && kycFilter === 'all' ? '2px solid var(--primary)' : '1px solid var(--border-color)'
                        }}
                        onClick={() => { setStatusFilter('all'); setKycFilter('all'); }}
                    >
                        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Total Vendeurs
                        </p>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                            {statistics.total_vendors ?? 0}
                        </h3>
                    </Card>
                    <Card
                        style={{
                            padding: '1.25rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            border: statusFilter === 'active' ? '2px solid var(--success)' : '1px solid var(--border-color)'
                        }}
                        onClick={() => { setStatusFilter('active'); setKycFilter('all'); }}
                    >
                        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Vendeurs Actifs
                        </p>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--success)' }}>
                            {statistics.active_vendors ?? 0}
                        </h3>
                    </Card>
                    <Card
                        style={{
                            padding: '1.25rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            border: kycFilter === 'pending' ? '2px solid var(--warning)' : '1px solid var(--border-color)'
                        }}
                        onClick={() => { setKycFilter('pending'); setStatusFilter('all'); }}
                    >
                        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            KYC en attente
                        </p>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--warning)' }}>
                            {statistics.kyc_pending ?? 0}
                        </h3>
                    </Card>
                    <Card
                        style={{
                            padding: '1.25rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            border: statusFilter === 'pending' ? '2px solid var(--primary)' : '1px solid var(--border-color)'
                        }}
                        onClick={() => { setStatusFilter('pending'); setKycFilter('all'); }}
                    >
                        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Nouveaux ce mois
                        </p>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--primary)' }}>
                            {statistics.new_this_month ?? 0}
                        </h3>
                    </Card>
                </div>
            )}

            <DataTable
                columns={columns}
                data={vendors}
                renderRowActions={renderActions}
                searchPlaceholder="Rechercher par nom, email ou entreprise..."
                renderToolbar={
                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <select
                            value={statusFilter}
                            onChange={(e) => handleStatusFilterChange(e.target.value)}
                            style={{
                                padding: '0.5rem 1rem',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                fontSize: '0.875rem',
                                minWidth: '180px',
                                backgroundColor: 'var(--bg-main)',
                                color: 'var(--text-main)',
                                cursor: 'pointer'
                            }}
                        >
                            <option value="all">Statut: Tous</option>
                            <option value="active">Statut: Actif</option>
                            <option value="pending">Statut: En attente</option>
                            <option value="suspended">Statut: Suspendu</option>
                            <option value="blocked">Statut: Bloqué</option>
                        </select>
                        <select
                            value={kycFilter}
                            onChange={(e) => handleKycFilterChange(e.target.value)}
                            style={{
                                padding: '0.5rem 1rem',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                fontSize: '0.875rem',
                                minWidth: '180px',
                                backgroundColor: 'var(--bg-main)',
                                color: 'var(--text-main)',
                                cursor: 'pointer'
                            }}
                        >
                            <option value="all">KYC: Tous</option>
                            <option value="approved">KYC: Approuvé</option>
                            <option value="pending">KYC: En attente</option>
                            <option value="incomplete">KYC: Incomplet</option>
                            <option value="rejected">KYC: Rejeté</option>
                        </select>
                        {(statusFilter !== 'all' || kycFilter !== 'all') && (
                            <>
                                <button
                                    onClick={handleResetFilters}
                                    style={{
                                        padding: '0.5rem 1rem',
                                        border: '1px solid var(--danger)',
                                        borderRadius: 'var(--radius-md)',
                                        fontSize: '0.875rem',
                                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                        color: 'var(--danger)',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem'
                                    }}
                                >
                                    <XCircle size={16} />
                                    Réinitialiser
                                </button>
                                <span style={{
                                    padding: '0.5rem 1rem',
                                    fontSize: '0.875rem',
                                    color: 'var(--text-secondary)',
                                    backgroundColor: 'var(--bg-secondary)',
                                    borderRadius: 'var(--radius-md)',
                                    fontWeight: '500'
                                }}>
                                    {pagination.total} résultat{pagination.total > 1 ? 's' : ''} trouvé{pagination.total > 1 ? 's' : ''}
                                </span>
                            </>
                        )}
                    </div>
                }
            />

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

            <VendorDetailsModal
                isOpen={isDetailsModalOpen}
                onClose={handleCloseDetailsModal}
                vendorId={selectedVendorId}
            />
        </div>
    );
};

export default VendorManagementPage;
