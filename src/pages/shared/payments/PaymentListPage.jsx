import React, { useState, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import TransactionTable from '../../../app/shared/features/payments/TransactionTable';
import { Download, Wallet, Loader, Plus } from 'lucide-react';
import { useAuth } from '../../../auth/AuthProvider';
import { isAdminRole } from '../../../types/roles';
import WithdrawalModal from '../../../app/shared/features/payments/WithdrawalModal';
import RegisterPaymentModal from '../../../app/shared/features/payments/RegisterPaymentModal';
import paymentService from '../../../services/paymentService';
import toast from 'react-hot-toast';

const PaymentListPage = () => {
    const { user } = useAuth();
    const isAdmin = user && isAdminRole(user.role);
    const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
    const [isRegisterPaymentModalOpen, setIsRegisterPaymentModalOpen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    // State for data
    const [transactions, setTransactions] = useState([]);
    const [statistics, setStatistics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [perPage] = useState(15);

    // Filters state
    const [filters, setFilters] = useState({
        status: '',
        method: '',
        date_from: '',
        date_to: '',
        search: '',
    });

    // Get vendor account number and balance from user for vendor dashboard (vendor endpoints don't return vendor data)
    const vendorAccountNumber = user?.vendor?.account_number;
    const vendorBalance = user?.vendor?.balance;

    // Format payment for TransactionTable
    const formatPaymentForTable = (payment) => ({
        id: payment.id,
        type: 'in', // Payments received are always 'in'
        reference: payment.transaction_ref || `PAY-${payment.id.substring(0, 8)}`,
        party: payment.invoice?.client?.name || 'Client inconnu',
        description: `Paiement Facture #${payment.invoice?.invoice_number || 'N/A'}`,
        period: new Date(payment.created_at).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }),
        method: formatPaymentMethod(payment.method),
        provider: formatProvider(payment.method),
        date: new Date(payment.paid_at || payment.created_at).toLocaleString('fr-FR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }),
        amount: payment.amount,
        status: payment.status === 'confirmed' ? 'completed' : payment.status,
        // Admin endpoint returns vendor directly, vendor endpoint uses logged-in user's vendor
        accountNumber: payment.vendor?.account_number || payment.invoice?.vendor?.account_number || vendorAccountNumber || 'N/A',
        // Use vendor balance from user context, or statistics (total_amount for vendor, total_confirmed for admin)
        vendorBalance: vendorBalance || statistics?.total_amount || statistics?.total_confirmed || 0,
    });

    const formatPaymentMethod = (method) => {
        const methods = {
            'wave': 'Mobile Money',
            'orange_money': 'Mobile Money',
            'mtn_momo': 'Mobile Money',
            'moov_money': 'Mobile Money',
            'bank_transfer': 'Virement Bancaire',
            'cash': 'Espèces',
            'check': 'Chèque',
            'cinetpay': 'CinetPay',
        };
        return methods[method] || method;
    };

    const formatProvider = (method) => {
        const providers = {
            'wave': 'Wave',
            'orange_money': 'Orange Money',
            'mtn_momo': 'MTN MoMo',
            'moov_money': 'Moov Money',
            'bank_transfer': 'Virement',
            'cash': 'Espèces',
            'check': 'Chèque',
            'cinetpay': 'CinetPay',
        };
        return providers[method] || method;
    };

    // Fetch payments
    const fetchPayments = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const params = {
                page,
                per_page: perPage,
                ...Object.fromEntries(
                    Object.entries(filters).filter(([_, v]) => v !== '')
                )
            };

            const response = isAdmin
                ? await paymentService.adminGetAll(params)
                : await paymentService.getAll(params);

            setTransactions(response.data || []);
            setCurrentPage(response.current_page || 1);
            setTotalPages(response.last_page || 1);
        } catch (err) {
            console.error('Error fetching payments:', err);
            setError(err.message || 'Erreur lors du chargement des paiements');
            toast.error('Erreur lors du chargement des paiements');
        } finally {
            setLoading(false);
        }
    }, [filters, perPage, isAdmin]);

    // Fetch statistics
    const fetchStatistics = useCallback(async () => {
        try {
            const stats = isAdmin
                ? await paymentService.adminGetStatistics()
                : await paymentService.getStatistics();
            setStatistics(stats);
        } catch (err) {
            console.error('Error fetching statistics:', err);
            // Don't show error for statistics, just log it
        }
    }, [isAdmin]);

    // Load data on mount
    useEffect(() => {
        fetchPayments(1);
        fetchStatistics();
    }, [fetchPayments, fetchStatistics]);

    // Refresh data
    const handleRefresh = () => {
        fetchPayments(currentPage);
        fetchStatistics();
    };

    // Export transactions to CSV
    const handleExport = () => {
        if (isExporting || transactions.length === 0) return;

        setIsExporting(true);

        const headers = [
            'Référence',
            'Date',
            'Client',
            'Description',
            'Méthode',
            'Montant (FCFA)',
            'Statut'
        ];

        const csvData = transactions.map(payment => {
            const formatted = formatPaymentForTable(payment);
            return [
                formatted.reference,
                formatted.date,
                formatted.party,
                formatted.description,
                formatted.method,
                payment.amount,
                payment.status === 'confirmed' ? 'Confirmé' : payment.status === 'pending' ? 'En attente' : payment.status
            ];
        });

        const csvContent = [
            headers.join(';'),
            ...csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        ].join('\n');

        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `paiements_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        setTimeout(() => setIsExporting(false), 500);
    };

    // Calculate available balance from statistics
    // Vendor endpoint returns total_amount, admin endpoint returns total_confirmed
    const availableBalance = vendorBalance || statistics?.total_amount || statistics?.total_confirmed || 0;
    const totalReceived = statistics?.total_received || statistics?.total_amount || 0;
    // Calculate pending from statistics (by_status or total_pending) or from transactions
    const totalPending = statistics?.total_pending ||
        statistics?.by_status?.find(s => s.status === 'pending')?.amount ||
        transactions.filter(t => t.status === 'pending').reduce((sum, t) => sum + (t.amount || 0), 0);

    // Format transactions for the table
    const formattedTransactions = transactions.map(formatPaymentForTable);

    return (
        <div>
            <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Paiements</h1>
                    <p className="text-muted">Historique de vos transactions et encaissements.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button
                        className="btn btn-light"
                        style={{ border: '1px solid var(--border-color)' }}
                        onClick={handleExport}
                        disabled={loading || isExporting || transactions.length === 0}
                    >
                        <Download size={18} /> {isExporting ? 'Export...' : 'Exporter'}
                    </button>
                    {isAdmin && (
                        <button
                            className="btn btn-primary"
                            onClick={() => setIsRegisterPaymentModalOpen(true)}
                        >
                            <Plus size={18} /> Enregistrer un paiement
                        </button>
                    )}
                </div>
            </div>

            {/* Summary Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: isAdmin ? '1fr' : 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '1.5rem',
                marginBottom: '2.5rem'
            }}>
                {!isAdmin && (
                    <Card style={{ backgroundColor: 'var(--secondary)', color: 'white', padding: '1.5rem', border: 'none', boxShadow: 'var(--shadow-lg)' }}>
                        <div className="flex-between" style={{ alignItems: 'start', marginBottom: '1.5rem' }}>
                            <div>
                                <p style={{ opacity: 0.8, fontSize: '0.875rem', marginBottom: '0.25rem' }}>Solde Disponible</p>
                                <h2 style={{ fontSize: '2.25rem', fontWeight: '700', letterSpacing: '-0.02em' }}>
                                    {loading ? '...' : availableBalance.toLocaleString()} FCFA
                                </h2>
                            </div>
                            <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: '12px' }}>
                                <Wallet size={24} color="white" />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <button
                                className="btn"
                                onClick={() => setIsWithdrawModalOpen(true)}
                                style={{ backgroundColor: 'white', color: 'var(--secondary)', border: 'none', fontWeight: '600', padding: '0.5rem 1rem' }}
                            >
                                Retirer des fonds
                            </button>
                        </div>
                    </Card>
                )}

                <Card style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>Volume mensuel</h3>
                    <div className="flex-between" style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Total recu</span>
                        <span style={{ color: 'var(--success)', fontWeight: '700', fontSize: '1.125rem' }}>
                            +{loading ? '...' : totalReceived.toLocaleString()} FCFA
                        </span>
                    </div>
                    <div className="flex-between" style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>En attente</span>
                        <span style={{ color: 'var(--warning)', fontWeight: '700', fontSize: '1.125rem' }}>
                            {loading ? '...' : totalPending.toLocaleString()} FCFA
                        </span>
                    </div>
                    <div className="flex-between">
                        <span style={{ color: 'var(--text-secondary)' }}>Confirmés</span>
                        <span style={{ color: 'var(--primary)', fontWeight: '700', fontSize: '1.125rem' }}>
                            {loading ? '...' : availableBalance.toLocaleString()} FCFA
                        </span>
                    </div>
                </Card>
            </div>

            <Card style={{ padding: '1.5rem', overflow: 'hidden' }}>
                <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)' }}>Transactions Récentes</h3>
                    {totalPages > 1 && (
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <button
                                className="btn btn-light btn-sm"
                                onClick={() => fetchPayments(currentPage - 1)}
                                disabled={currentPage <= 1 || loading}
                            >
                                Précédent
                            </button>
                            <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                                Page {currentPage} / {totalPages}
                            </span>
                            <button
                                className="btn btn-light btn-sm"
                                onClick={() => fetchPayments(currentPage + 1)}
                                disabled={currentPage >= totalPages || loading}
                            >
                                Suivant
                            </button>
                        </div>
                    )}
                </div>

                {loading && transactions.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <Loader size={32} className="spin" style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                        <p style={{ color: 'var(--text-secondary)' }}>Chargement des transactions...</p>
                    </div>
                ) : error ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <p style={{ color: 'var(--danger)', marginBottom: '1rem' }}>{error}</p>
                        <button className="btn btn-primary" onClick={() => fetchPayments(1)}>
                            Réessayer
                        </button>
                    </div>
                ) : formattedTransactions.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <p style={{ color: 'var(--text-secondary)' }}>Aucune transaction trouvée.</p>
                    </div>
                ) : (
                    <TransactionTable transactions={formattedTransactions} />
                )}
            </Card>

            <WithdrawalModal
                isOpen={isWithdrawModalOpen}
                onClose={() => setIsWithdrawModalOpen(false)}
                balance={availableBalance}
                onSuccess={handleRefresh}
            />

            {isAdmin && (
                <RegisterPaymentModal
                    isOpen={isRegisterPaymentModalOpen}
                    onClose={() => setIsRegisterPaymentModalOpen(false)}
                    onSuccess={handleRefresh}
                />
            )}

            <style>{`
                .spin {
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default PaymentListPage;
