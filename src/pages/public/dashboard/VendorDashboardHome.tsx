import React, { useState, useEffect } from 'react';
import Card from '../../../components/ui/Card';
import PageLoader from '../../../components/ui/PageLoader';
import StatCard from '../../../app/shared/components/dashboard/StatCard';
import ActivityTimeline from '../../../app/shared/components/dashboard/ActivityTimeline';
import { TrendingUp, Users, FileText, Wallet, Plus, ArrowRight, DollarSign, CreditCard, AlertCircle, CheckCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthProvider';
import dashboardService, { VendorDashboardStats, RevenueAnalytics, ActivityItem } from '../../../services/dashboardService';

// Format currency
const formatCurrency = (amount: number | null | undefined): string => {
    const value = Number(amount);
    if (isNaN(value) || amount === null || amount === undefined) {
        return '0 FCFA';
    }
    return new Intl.NumberFormat('fr-FR', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value) + ' FCFA';
};

// Format percentage with sign
const formatPercentage = (value: number): string => {
    const sign = value >= 0 ? '+' : '';
    return `${sign}${value.toFixed(1)}%`;
};

// Map activity type to icon and color
const getActivityConfig = (type: string) => {
    const config: Record<string, { icon: any; color: string }> = {
        invoice: { icon: FileText, color: 'primary' },
        payment: { icon: DollarSign, color: 'secondary' },
        payout: { icon: Wallet, color: 'warning' },
        client: { icon: Users, color: 'primary' },
        commission: { icon: CreditCard, color: 'secondary' },
    };
    return config[type] || { icon: CheckCircle, color: 'primary' };
};

// Get default title based on activity type
const getDefaultTitle = (type: string): string => {
    const titles: Record<string, string> = {
        invoice: 'Nouvelle facture',
        payment: 'Paiement reçu',
        payout: 'Retrait effectué',
        client: 'Nouveau client',
        commission: 'Commission générée',
    };
    return titles[type] || 'Activité';
};

// Format relative time
const formatRelativeTime = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours} h`;
    if (diffDays < 7) return `Il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
    return date.toLocaleDateString('fr-FR');
};

const VendorDashboardHome = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState<VendorDashboardStats | null>(null);
    const [revenueData, setRevenueData] = useState<RevenueAnalytics | null>(null);
    const [activities, setActivities] = useState<ActivityItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setLoading(true);
                setError(null);

                // Fetch all data in parallel
                const [statsData, revenueAnalytics, activityData] = await Promise.all([
                    dashboardService.getVendorStats(),
                    dashboardService.getRevenueAnalytics('week'),
                    dashboardService.getRecentActivity(8),
                ]);

                setStats(statsData);
                setRevenueData(revenueAnalytics);
                setActivities(activityData);
            } catch (err: any) {
                console.error('Failed to fetch dashboard data:', err);
                setError(err.message || 'Impossible de charger les données du tableau de bord');
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    // Transform activities for ActivityTimeline component
    const formattedActivities = activities.map((activity, index) => {
        const config = getActivityConfig(activity.type);
        return {
            id: activity.id || index + 1,
            type: activity.type,
            title: activity.title || getDefaultTitle(activity.type),
            description: activity.description || (activity.amount ? formatCurrency(activity.amount) : ''),
            time: formatRelativeTime(activity.created_at),
            color: config.color,
            icon: config.icon,
        };
    });

    // Transform revenue data for chart
    const chartData = revenueData?.data?.map(item => ({
        name: item.date || item.month || '',
        sales: item.revenue,
    })) || [];

    if (loading) {
        return <PageLoader message="Chargement du tableau de bord" />;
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

    return (
        <div className="fade-in">
            {/* Header Section */}
            <div style={{
                marginBottom: '2.5rem',
                background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)',
                padding: '2rem',
                borderRadius: 'var(--radius-xl)',
                color: 'white',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: '0 10px 25px -5px rgba(59, 130, 246, 0.5)'
            }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                        <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.025em', color: 'white', margin: 0 }}>
                            Bonjour, {user?.name || 'Vendeur'} 👋
                        </h1>
                        {user?.vendor?.account_number && (
                            <span style={{
                                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                padding: '0.25rem 0.75rem',
                                borderRadius: '20px',
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                fontFamily: 'monospace'
                            }}>
                                {user.vendor.account_number}
                            </span>
                        )}
                    </div>
                    <p style={{ opacity: 0.9, fontSize: '1.1rem' }}>
                        Voici vos performances de vente cette semaine.
                    </p>
                </div>
                <Link to="/dashboard/invoices/new" style={{ textDecoration: 'none' }}>
                    <button className="btn" style={{
                        backgroundColor: 'white',
                        color: 'var(--primary)',
                        fontWeight: '700',
                        padding: '0.75rem 1.5rem',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                    }}>
                        <Plus size={20} />
                        Nouvelle Facture
                    </button>
                </Link>
            </div>

            {/* Vendor Specific KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
                <div onClick={() => navigate('/dashboard/payouts')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Solde Actuel"
                        value={formatCurrency(stats?.balance ?? 0)}
                        trend="neutral"
                        trendValue={stats?.pending_balance ? `+${formatCurrency(stats.pending_balance)} en attente` : 'Disponible'}
                        icon={Wallet}
                        color="primary"
                    />
                </div>
                <div onClick={() => navigate('/dashboard/payments')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Mes Ventes"
                        value={formatCurrency(stats?.total_revenue || 0)}
                        trend={revenueData?.growth_rate && revenueData.growth_rate > 0 ? 'up' : revenueData?.growth_rate && revenueData.growth_rate < 0 ? 'down' : 'neutral'}
                        trendValue={revenueData?.growth_rate !== undefined ? formatPercentage(revenueData.growth_rate) : '--'}
                        icon={DollarSign}
                        color="success"
                    />
                </div>
                <div onClick={() => navigate('/dashboard/commissions')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Commissions"
                        value={formatCurrency(stats?.total_commissions || 0)}
                        trend="neutral"
                        trendValue="Ce mois"
                        icon={CreditCard}
                        color="warning"
                    />
                </div>
                <div onClick={() => navigate('/dashboard/clients')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Clients"
                        value={String(stats?.clients_count || 0)}
                        trend="up"
                        trendValue="Total"
                        icon={Users}
                        color="primary"
                    />
                </div>
                <div onClick={() => navigate('/dashboard/invoices?status=pending')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Factures Impayées"
                        value={String(stats?.pending_invoices || 0)}
                        trend={stats?.overdue_invoices && stats.overdue_invoices > 0 ? 'down' : 'neutral'}
                        trendValue={stats?.overdue_invoices ? `${stats.overdue_invoices} en retard` : 'À jour'}
                        icon={FileText}
                        color="danger"
                    />
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
                {/* Sales Chart */}
                <Card style={{ padding: '1.5rem', gridColumn: 'span 2' }}>
                    <div className="flex-between" style={{ marginBottom: '2rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                                Évolution des Ventes
                            </h3>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Vos performances sur les 7 derniers jours</p>
                        </div>
                        {revenueData && (
                            <div style={{ textAlign: 'right' }}>
                                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Total période</p>
                                <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--primary)' }}>
                                    {formatCurrency(revenueData.total_revenue)}
                                </p>
                            </div>
                        )}
                    </div>

                    <div style={{ height: '350px', width: '100%' }}>
                        {chartData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData}>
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
                                        cursor={{ fill: 'var(--bg-secondary)', opacity: 0.4 }}
                                        contentStyle={{
                                            borderRadius: '12px',
                                            border: 'none',
                                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                                            padding: '12px'
                                        }}
                                        formatter={(value: number) => [formatCurrency(value), 'Ventes']}
                                    />
                                    <Bar
                                        dataKey="sales"
                                        fill="var(--primary)"
                                        radius={[6, 6, 0, 0]}
                                        barSize={40}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                <p style={{ color: 'var(--text-muted)' }}>Aucune donnée de vente pour cette période</p>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Quick Actions Card */}
                <Card style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1.5rem' }}>
                        Actions Rapides
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <Link to="/dashboard/quotes/new">
                            <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                                <FileText size={20} style={{ marginRight: '1rem', color: 'var(--primary)' }} />
                                Créer un Devis
                            </button>
                        </Link>
                        <Link to="/dashboard/clients/new">
                            <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                                <Users size={20} style={{ marginRight: '1rem', color: 'var(--success)' }} />
                                Ajouter un Client
                            </button>
                        </Link>
                        <Link to="/dashboard/payments">
                            <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                                <CreditCard size={20} style={{ marginRight: '1rem', color: 'var(--warning)' }} />
                                Voir mes Paiements
                            </button>
                        </Link>
                        <Link to="/dashboard/payouts">
                            <button className="btn btn-light" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem' }}>
                                <Wallet size={20} style={{ marginRight: '1rem', color: 'var(--secondary)' }} />
                                Demander un Retrait
                            </button>
                        </Link>
                    </div>

                    {/* Balance Summary */}
                    {stats && (
                        <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Solde disponible</p>
                            <p style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--primary)' }}>
                                {formatCurrency(stats.balance)}
                            </p>
                            {stats.pending_payouts > 0 && (
                                <p style={{ fontSize: '0.75rem', color: 'var(--warning)', marginTop: '0.25rem' }}>
                                    {stats.pending_payouts} retrait(s) en attente
                                </p>
                            )}
                        </div>
                    )}
                </Card>

                {/* Recent Activity */}
                <div style={{ gridColumn: '1 / -1' }}>
                    <ActivityTimeline
                        activities={formattedActivities}
                        viewAllLink="/dashboard/invoices"
                    />
                </div>
            </div>
        </div>
    );
};

export default VendorDashboardHome;
