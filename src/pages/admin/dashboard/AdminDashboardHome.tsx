import React, { useState, useEffect } from 'react';
import Card from '../../../components/ui/Card';
import PageLoader from '../../../components/ui/PageLoader';
import StatCard from '../../../app/shared/components/dashboard/StatCard';
import { Users, ShieldAlert, Activity, Building, UserPlus, FileCheck, Settings, AlertCircle, Wallet, FileText } from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, Legend } from 'recharts';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthProvider';
import dashboardService, { AdminDashboardStats, RevenueAnalytics, PendingAction, TopVendor } from '../../../services/dashboardService';

// Format currency
const formatCurrency = (amount: number): string => {
    if (amount >= 1000000) {
        return `${(amount / 1000000).toFixed(1)}M FCFA`;
    }
    if (amount >= 1000) {
        return `${(amount / 1000).toFixed(0)}k FCFA`;
    }
    return `${amount} FCFA`;
};

const formatFullCurrency = (amount: number): string => {
    return new Intl.NumberFormat('fr-FR', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount) + ' FCFA';
};

const AdminDashboardHome = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState<AdminDashboardStats | null>(null);
    const [revenueData, setRevenueData] = useState<RevenueAnalytics | null>(null);
    const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
    const [topVendors, setTopVendors] = useState<TopVendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setLoading(true);
                setError(null);

                // Fetch all data in parallel
                const [statsData, revenueAnalytics, actions, vendors] = await Promise.all([
                    dashboardService.getAdminStats(),
                    dashboardService.getAdminRevenueAnalytics('week'),
                    dashboardService.getPendingActions(),
                    dashboardService.getTopVendors(5),
                ]);

                setStats(statsData);
                setRevenueData(revenueAnalytics);
                setPendingActions(actions);
                setTopVendors(vendors);
            } catch (err: any) {
                console.error('Failed to fetch admin dashboard data:', err);
                setError(err.message || 'Impossible de charger les données du tableau de bord');
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    // Transform revenue data for chart
    const chartData = revenueData?.data?.map(item => ({
        name: item.date || item.month || '',
        revenue: item.revenue,
        commissions: item.commissions,
        invoices: item.invoices_count,
    })) || [];

    if (loading) {
        return <PageLoader message="Chargement du tableau de bord admin" />;
    }

    if (error) {
        return (
            <div className="fade-in">
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <button className="btn btn-primary" onClick={() => window.location.reload()}>
                        Réessayer
                    </button>
                </Card>
            </div>
        );
    }

    // Get priority action items
    const pendingVendors = pendingActions.find(a => a.type === 'kyc')?.count || stats?.pending_vendors || 0;
    const pendingVerifications = pendingActions.find(a => a.type === 'fne_verification')?.count || stats?.pending_verifications || 0;
    const pendingPayouts = pendingActions.find(a => a.type === 'payout')?.count || stats?.pending_payouts || 0;

    return (
        <div className="fade-in">
            {/* Header Section */}
            <div style={{
                marginBottom: '2.5rem',
                background: 'linear-gradient(135deg, var(--secondary) 0%, var(--secondary-dark) 100%)',
                padding: '2rem',
                borderRadius: 'var(--radius-xl)',
                color: 'white',
                boxShadow: '0 10px 25px -5px rgba(100, 116, 139, 0.5)'
            }}>
                <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.025em', marginBottom: '0.5rem', color: 'white' }}>
                    Administration Globale
                </h1>
                <p style={{ opacity: 0.9, fontSize: '1.1rem' }}>
                    Vue d'ensemble de la plateforme FNE Connect.
                </p>
            </div>

            {/* Admin Specific KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
                <StatCard
                    title="Vendeurs Actifs"
                    value={String(stats?.active_vendors || 0)}
                    trend="up"
                    trendValue={`/${stats?.total_vendors || 0} total`}
                    icon={Building}
                    color="primary"
                />
                <StatCard
                    title="Volume Global"
                    value={formatCurrency(stats?.total_revenue || 0)}
                    trend="up"
                    trendValue={`${formatCurrency(stats?.total_commissions || 0)} comm.`}
                    icon={Activity}
                    color="success"
                />
                <StatCard
                    title="Reversements en attente"
                    value={String(stats?.pending_payouts || 0)}
                    trend={stats?.pending_payouts && stats.pending_payouts > 5 ? 'down' : 'neutral'}
                    trendValue={formatCurrency(stats?.pending_payouts_amount || 0)}
                    icon={Wallet}
                    color="warning"
                />
                <StatCard
                    title="Vérifications FNE"
                    value={String(stats?.pending_verifications || 0)}
                    trend={stats?.pending_verifications && stats.pending_verifications > 10 ? 'down' : 'neutral'}
                    trendValue="En attente"
                    icon={FileText}
                    color="secondary"
                />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                {/* Platform Activity Chart */}
                <Card style={{ padding: '1.5rem' }}>
                    <div className="flex-between" style={{ marginBottom: '2rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                                Activité de la Plateforme
                            </h3>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Revenus et Commissions cette semaine</p>
                        </div>
                        {revenueData && (
                            <div style={{ textAlign: 'right' }}>
                                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Total période</p>
                                <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--secondary)' }}>
                                    {formatFullCurrency(revenueData.total_revenue)}
                                </p>
                            </div>
                        )}
                    </div>

                    <div style={{ height: '300px', width: '100%', minHeight: '300px', minWidth: '1px', position: 'relative' }}>
                        {chartData.length > 0 ? (
                            <ResponsiveContainer width="100%" height={300} minWidth={1}>
                                <LineChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" opacity={0.3} />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748B', fontSize: 13, fontWeight: 500 }}
                                        dy={10}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748B', fontSize: 13, fontWeight: 500 }}
                                        dx={-10}
                                        tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
                                    />
                                    <Tooltip
                                        cursor={{ stroke: 'var(--primary)', strokeWidth: 2 }}
                                        contentStyle={{
                                            borderRadius: '12px',
                                            border: 'none',
                                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                                            padding: '12px'
                                        }}
                                        formatter={(value: number, name: string) => [
                                            formatFullCurrency(value),
                                            name === 'revenue' ? 'Revenus' : 'Commissions'
                                        ]}
                                    />
                                    <Legend />
                                    <Line
                                        type="monotone"
                                        dataKey="revenue"
                                        stroke="var(--primary)"
                                        strokeWidth={3}
                                        dot={{ r: 4, fill: 'var(--primary)', strokeWidth: 2, stroke: '#fff' }}
                                        name="Revenus"
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="commissions"
                                        stroke="var(--secondary)"
                                        strokeWidth={3}
                                        dot={{ r: 4, fill: 'var(--secondary)', strokeWidth: 2, stroke: '#fff' }}
                                        name="Commissions"
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        ) : (
                            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                <p style={{ color: 'var(--text-muted)' }}>Aucune donnée pour cette période</p>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Top Vendors */}
                <Card style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1.5rem' }}>
                        Meilleurs Vendeurs
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {topVendors.length > 0 ? (
                            topVendors.map((vendor, index) => (
                                <div key={vendor.id} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    padding: '0.75rem',
                                    backgroundColor: 'var(--bg-secondary)',
                                    borderRadius: 'var(--radius-md)',
                                    gap: '0.75rem'
                                }}>
                                    <div style={{
                                        width: '28px',
                                        height: '28px',
                                        borderRadius: '50%',
                                        backgroundColor: index < 3 ? 'var(--primary)' : 'var(--text-muted)',
                                        color: 'white',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '0.75rem',
                                        fontWeight: '700'
                                    }}>
                                        {index + 1}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{
                                            fontSize: '0.875rem',
                                            fontWeight: '600',
                                            color: 'var(--text-main)',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            {vendor.company_name}
                                        </p>
                                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            {vendor.account_number}
                                        </p>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <p style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--success)' }}>
                                            {formatCurrency(vendor.total_revenue)}
                                        </p>
                                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            {vendor.total_invoices} factures
                                        </p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                                Aucun vendeur
                            </p>
                        )}
                    </div>
                    <Link to="/admin/dashboard/vendors" style={{ display: 'block', marginTop: '1rem' }}>
                        <button className="btn btn-light" style={{ width: '100%' }}>
                            Voir tous les vendeurs
                        </button>
                    </Link>
                </Card>
            </div>

            {/* Administration Quick Actions */}
            <Card style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1.5rem' }}>
                    Gestion Rapide
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                    <Link to="/admin/dashboard/vendors">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <UserPlus size={20} style={{ marginRight: '1rem', color: 'var(--primary)' }} />
                            Valider Nouveaux Vendeurs
                            {pendingVendors > 0 && (
                                <span style={{ marginLeft: 'auto', background: 'var(--primary)', color: 'white', padding: '2px 8px', borderRadius: '10px', fontSize: '0.75rem' }}>
                                    {pendingVendors}
                                </span>
                            )}
                        </button>
                    </Link>
                    <Link to="/admin/dashboard/payouts">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <Wallet size={20} style={{ marginRight: '1rem', color: 'var(--warning)' }} />
                            Reversements en attente
                            {pendingPayouts > 0 && (
                                <span style={{ marginLeft: 'auto', background: 'var(--warning)', color: 'white', padding: '2px 8px', borderRadius: '10px', fontSize: '0.75rem' }}>
                                    {pendingPayouts}
                                </span>
                            )}
                        </button>
                    </Link>
                    <Link to="/admin/dashboard/fne-verification">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <FileCheck size={20} style={{ marginRight: '1rem', color: 'var(--success)' }} />
                            Vérification FNE
                            {pendingVerifications > 0 && (
                                <span style={{ marginLeft: 'auto', background: 'var(--success)', color: 'white', padding: '2px 8px', borderRadius: '10px', fontSize: '0.75rem' }}>
                                    {pendingVerifications}
                                </span>
                            )}
                        </button>
                    </Link>
                    <Link to="/admin/dashboard/compliance/aml">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <ShieldAlert size={20} style={{ marginRight: '1rem', color: 'var(--danger)' }} />
                            Alertes AML
                        </button>
                    </Link>
                    <Link to="/admin/dashboard/reports">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <FileText size={20} style={{ marginRight: '1rem', color: 'var(--secondary)' }} />
                            Rapports & Export
                        </button>
                    </Link>
                    <Link to="/admin/dashboard/config">
                        <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                            <Settings size={20} style={{ marginRight: '1rem', color: 'var(--text-secondary)' }} />
                            Configuration Système
                        </button>
                    </Link>
                </div>
            </Card>
        </div>
    );
};

export default AdminDashboardHome;
