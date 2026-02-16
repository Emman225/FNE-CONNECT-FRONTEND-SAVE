import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import StatusBadge from '../../../app/shared/features/documents/StatusBadge';
import { Wallet, Filter, Download, Info, AlertCircle, RefreshCw } from 'lucide-react';
import commissionService from '../../../services/commissionService';
import { formatCurrency } from '../../../utils/financialUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useAuth } from '../../../auth/AuthProvider';

import DataTable from '../../../components/ui/DataTable/DataTable';

const CommissionListPage = () => {
    const { isAdmin, user } = useAuth();
    // State
    const [commissions, setCommissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statistics, setStatistics] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 15
    });

    // Filter state
    const [showFilters, setShowFilters] = useState(false);
    const [filters, setFilters] = useState({
        status: '',
        date_from: '',
        date_to: ''
    });
    const [activeFilters, setActiveFilters] = useState({});

    // Fetch commissions (use admin or vendor endpoints based on role)
    const fetchCommissions = useCallback(async (page = 1, appliedFilters = {}) => {
        try {
            setLoading(true);
            setError(null);

            // Use admin methods if user is admin, vendor methods otherwise
            const getCommissions = isAdmin() ? commissionService.adminGetAll : commissionService.getAll;
            const getStats = isAdmin() ? commissionService.adminGetStatistics : commissionService.getStatistics;

            // Build query params with filters
            const queryParams = {
                page,
                per_page: pagination.perPage,
                ...appliedFilters
            };

            // Remove empty filters
            Object.keys(queryParams).forEach(key => {
                if (queryParams[key] === '' || queryParams[key] === undefined) {
                    delete queryParams[key];
                }
            });

            const [commissionsResponse, statsResponse] = await Promise.all([
                getCommissions(queryParams),
                getStats()
            ]);

            // Transform commissions for display
            // For vendor endpoints, use the logged-in user's vendor account number
            const vendorAccountNumber = user?.vendor?.account_number;

            const transformedCommissions = commissionsResponse.data.map(commission => ({
                id: commission.id,
                invoiceNumber: commission.invoice?.invoice_number || 'N/A',
                invoiceId: commission.invoice_id,
                // Admin endpoint returns vendor directly, vendor endpoint uses logged-in user's vendor
                accountNumber: commission.vendor?.account_number || commission.invoice?.vendor?.account_number || vendorAccountNumber || 'N/A',
                vendorName: commission.vendor?.company_name || commission.invoice?.vendor?.company_name || user?.vendor?.company_name || 'N/A',
                clientName: commission.invoice?.client?.name || 'N/A',
                rate: commission.rate,
                amount: commission.amount,
                status: commission.status,
                createdAt: commission.created_at,
                paidAt: commission.paid_at,
                vendorBalance: null,
                _original: commission
            }));

            setCommissions(transformedCommissions);
            setStatistics(statsResponse);
            setPagination({
                currentPage: commissionsResponse.current_page,
                lastPage: commissionsResponse.last_page,
                total: commissionsResponse.total,
                perPage: commissionsResponse.per_page
            });
        } catch (err) {
            console.error('Failed to fetch commissions:', err);
            setError(err.message || 'Impossible de charger les commissions');
        } finally {
            setLoading(false);
        }
    }, [pagination.perPage, isAdmin, user]);

    useEffect(() => {
        fetchCommissions(1, activeFilters);
    }, [fetchCommissions, activeFilters]);

    const handlePageChange = (page) => {
        fetchCommissions(page, activeFilters);
    };

    // Apply filters
    const handleApplyFilters = () => {
        setActiveFilters({ ...filters });
        setShowFilters(false);
    };

    // Reset filters
    const handleResetFilters = () => {
        setFilters({ status: '', date_from: '', date_to: '' });
        setActiveFilters({});
        setShowFilters(false);
    };

    // Export to CSV
    const handleExport = useCallback(() => {
        if (commissions.length === 0) {
            alert('Aucune commission à exporter');
            return;
        }

        // Build CSV content
        const headers = isAdmin()
            ? ['Référence', 'Facture', 'Vendeur', 'N° Compte', 'Date', 'Taux', 'Montant', 'Statut']
            : ['Référence', 'Facture', 'N° Compte', 'Date', 'Taux', 'Montant', 'Statut'];

        const rows = commissions.map(c => {
            const date = c.createdAt ? format(new Date(c.createdAt), 'dd/MM/yyyy', { locale: fr }) : 'N/A';
            const rate = `${((c.rate || 0) * 100).toFixed(1)}%`;
            const amount = formatCurrency(c.amount || 0);
            const statusLabel = c.status === 'paid' ? 'Payée' : c.status === 'pending' ? 'En attente' : c.status;

            if (isAdmin()) {
                return [c.id, c.invoiceNumber, c.vendorName, c.accountNumber, date, rate, amount, statusLabel];
            }
            return [c.id, c.invoiceNumber, c.accountNumber, date, rate, amount, statusLabel];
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
        link.download = `commissions_${format(new Date(), 'yyyy-MM-dd')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [commissions, isAdmin]);

    // Build columns based on user role
    const baseColumns = [
        {
            key: 'id',
            label: 'Référence',
            sortable: true,
            width: '140px',
            render: (row) => <span style={{ fontWeight: '600', color: 'var(--primary)' }}>{row.id}</span>
        },
        {
            key: 'invoiceNumber',
            label: 'Facture',
            sortable: true,
            width: '140px',
            render: (row) => <span style={{ fontWeight: '500' }}>{row.invoiceNumber}</span>
        }
    ];

    // Add vendor column for admin users
    const vendorColumn = {
        key: 'vendorName',
        label: 'Vendeur',
        sortable: true,
        width: '180px',
        render: (row) => (
            <div>
                <div style={{ fontWeight: '500' }}>{row.vendorName}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.accountNumber}</div>
            </div>
        )
    };

    const remainingColumns = [
        {
            key: 'createdAt',
            label: 'Date',
            sortable: true,
            width: '120px',
            render: (row) => {
                const date = row.createdAt ? new Date(row.createdAt) : null;
                const isValidDate = date && !isNaN(date.getTime());
                return isValidDate ? format(date, 'dd MMM yyyy', { locale: fr }) : 'N/A';
            }
        },
        {
            key: 'rate',
            label: 'Taux',
            align: 'right',
            width: '100px',
            render: (row) => `${((row.rate || 0) * 100).toFixed(1)}%`
        },
        {
            key: 'amount',
            label: 'Montant',
            align: 'right',
            sortable: true,
            width: '140px',
            render: (row) => <span style={{ fontWeight: '600' }}>{formatCurrency(row.amount || 0)}</span>
        },
        {
            key: 'status',
            label: 'Statut',
            align: 'center',
            sortable: true,
            width: '140px',
            render: (row) => <StatusBadge status={row.status} />
        }
    ];

    // Combine columns - add vendor column for admins
    const columns = isAdmin()
        ? [...baseColumns, vendorColumn, ...remainingColumns]
        : [...baseColumns, { key: 'accountNumber', label: 'N° Compte', sortable: true, width: '140px', render: (row) => <span style={{ fontWeight: '500', color: 'var(--text-secondary)' }}>{row.accountNumber || 'N/A'}</span> }, ...remainingColumns];

    const renderRowActions = (commission) => {
        if (commission.status === 'paid' && commission.paidAt) {
            const paidDate = new Date(commission.paidAt);
            const isValidDate = !isNaN(paidDate.getTime());
            return (
                <span style={{ fontSize: '0.875rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ✓ Payée {isValidDate ? `le ${format(paidDate, 'dd/MM/yyyy', { locale: fr })}` : ''}
                </span>
            );
        }
        if (commission.status === 'pending') {
            return (
                <span style={{ fontSize: '0.875rem', color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    En attente
                </span>
            );
        }
        return null;
    };

    // Calculate totals
    const totalPaid = parseFloat(statistics?.total_paid) || commissions.filter(c => c.status === 'paid').reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0);
    const totalPending = parseFloat(statistics?.total_pending) || commissions.filter(c => c.status === 'pending').reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0);
    const avgRateRaw = statistics?.average_rate != null
        ? parseFloat(statistics.average_rate) * 100
        : (commissions.length > 0
            ? (commissions.reduce((sum, c) => sum + (parseFloat(c.rate) || 0), 0) / commissions.length) * 100
            : 0);
    const avgRate = isNaN(avgRateRaw) ? 0 : avgRateRaw;

    // Loading state
    if (loading && commissions.length === 0) {
        return <PageLoader message="Chargement des commissions" />;
    }

    // Error state
    if (error && commissions.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>
                            {isAdmin() ? 'Gestion des Commissions' : 'Commissions FNE CONNECT'}
                        </h1>
                        <p className="text-muted">
                            {isAdmin()
                                ? 'Visualisez et gérez toutes les commissions de la plateforme.'
                                : 'Gérez vos commissions et paiements à FNE CONNECT.'}
                        </p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchCommissions()}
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
                        {isAdmin() ? 'Gestion des Commissions' : 'Commissions FNE CONNECT'}
                    </h1>
                    <p className="text-muted">
                        {isAdmin()
                            ? 'Visualisez et gérez toutes les commissions de la plateforme.'
                            : 'Gérez vos commissions et paiements à FNE CONNECT.'}
                    </p>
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
                        {Object.keys(activeFilters).filter(k => activeFilters[k]).length > 0 && (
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
                                {Object.keys(activeFilters).filter(k => activeFilters[k]).length}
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
                        <h3 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-main)' }}>Filtres</h3>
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
                                Statut
                            </label>
                            <select
                                value={filters.status}
                                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    backgroundColor: 'var(--bg-main)',
                                    color: 'var(--text-main)'
                                }}
                            >
                                <option value="">Tous les statuts</option>
                                <option value="paid">Payée</option>
                                <option value="pending">En attente</option>
                            </select>
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-secondary)' }}>
                                Date début
                            </label>
                            <input
                                type="date"
                                value={filters.date_from}
                                onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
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
                                value={filters.date_to}
                                onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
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

            {/* Info banner */}
            <div style={{
                backgroundColor: '#EFF6FF',
                border: '1px solid #3B82F6',
                borderRadius: 'var(--radius-lg)',
                padding: '1rem 1.5rem',
                marginBottom: '2rem',
                display: 'flex',
                alignItems: 'start',
                gap: '1rem'
            }}>
                <Info size={24} color="#3B82F6" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: '600', color: '#1E40AF', marginBottom: '0.5rem' }}>
                        Comment fonctionnent les commissions ?
                    </p>
                    <p style={{ fontSize: '0.875rem', color: '#1E3A8A', lineHeight: '1.6' }}>
                        Les commissions sont automatiquement payées <strong>lors de la génération de chaque facture</strong>.
                        Cette page affiche uniquement l'historique des commissions déjà payées pour assurer la transparence de vos transactions.
                    </p>
                </div>
            </div>

            {/* Stats Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1.5rem',
                marginBottom: '2.5rem'
            }}>
                <Card style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--success-light)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <Wallet size={24} color="var(--success)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Total Commissions Payées
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--success)' }}>
                                {formatCurrency(totalPaid)}
                            </h3>
                        </div>
                    </div>
                </Card>

                <Card style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--primary-lighter)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <Wallet size={24} color="var(--primary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Nombre de Factures
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {pagination.total}
                            </h3>
                        </div>
                    </div>
                </Card>

                <Card style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: '#F3E8FF',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <Wallet size={24} color="#9333EA" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Taux Moyen
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#9333EA' }}>
                                {avgRate.toFixed(1)}%
                            </h3>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Commissions Table */}
            <Card style={{ padding: '1.5rem', overflow: 'hidden' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                    Historique des Commissions
                </h3>

                <DataTable
                    columns={columns}
                    data={commissions}
                    renderRowActions={renderRowActions}
                    searchPlaceholder="Rechercher une commission..."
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
        </div>
    );
};

export default CommissionListPage;
