import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../../../components/ui/Card';
import StatCard from '../../../components/dashboard/StatCard';
import ActivityTimeline from '../../../app/shared/components/dashboard/ActivityTimeline';
import PageLoader from '../../../components/ui/PageLoader';
import { TrendingUp, Users, FileText, Wallet, ArrowRight, AlertTriangle, CreditCard, Building2 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import dashboardService from '../../../services/dashboardService';
import { useAuth } from '../../../context/AuthContext';

const DashboardHome = () => {
    const navigate = useNavigate();
    const { user } = useAuth();

    // State
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [revenueData, setRevenueData] = useState([]);
    const [activities, setActivities] = useState([]);
    const [pendingActions, setPendingActions] = useState([]);
    const [error, setError] = useState(null);

    // Fetch dashboard data
    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const [statsData, revenueAnalytics, activityData, actionsData] = await Promise.all([
                dashboardService.getAdminStats(),
                dashboardService.getAdminRevenueAnalytics('week'),
                dashboardService.getAdminRecentActivity(8),
                dashboardService.getPendingActions()
            ]);

            setStats(statsData);
            setPendingActions(actionsData);

            // Transform revenue data for chart
            if (revenueAnalytics?.data && revenueAnalytics.data.length > 0) {
                const chartData = revenueAnalytics.data.map(item => ({
                    name: formatPeriodLabel(item.date || item.month),
                    ca: item.revenue || 0,
                    commissions: item.commissions || 0
                }));
                setRevenueData(chartData);
            }

            // Transform activities for timeline
            if (activityData && activityData.length > 0) {
                const defaultTitles = {
                    invoice: 'Nouvelle facture',
                    payment: 'Paiement reçu',
                    payout: 'Retrait effectué',
                    client: 'Nouveau client',
                    commission: 'Commission générée',
                };
                const transformedActivities = activityData.map((activity, index) => ({
                    id: activity.id || index,
                    type: activity.type,
                    title: activity.title || defaultTitles[activity.type] || 'Activité',
                    description: activity.description || (activity.amount ? `${new Intl.NumberFormat('fr-FR').format(activity.amount)} FCFA` : ''),
                    time: formatRelativeTime(activity.created_at),
                    color: getActivityColor(activity.type),
                    icon: getActivityIcon(activity.type)
                }));
                setActivities(transformedActivities);
            }
        } catch (err) {
            console.error('Failed to fetch dashboard data:', err);
            setError(err.message || 'Impossible de charger les données du tableau de bord');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    // Helper functions
    const formatPeriodLabel = (dateStr) => {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
            return days[date.getDay()];
        } catch {
            return dateStr.substring(0, 3);
        }
    };

    const formatRelativeTime = (dateStr) => {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            const now = new Date();
            const diffMs = now - date;
            const diffMins = Math.floor(diffMs / 60000);
            const diffHours = Math.floor(diffMs / 3600000);
            const diffDays = Math.floor(diffMs / 86400000);

            if (diffMins < 60) return `Il y a ${diffMins} min`;
            if (diffHours < 24) return `Il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
            return `Il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
        } catch {
            return dateStr;
        }
    };

    const getActivityColor = (type) => {
        switch (type) {
            case 'invoice': return 'primary';
            case 'payment': return 'secondary';
            case 'payout': return 'secondary';
            case 'commission': return 'secondary';
            case 'client': return 'primary';
            default: return 'primary';
        }
    };

    const getActivityIcon = (type) => {
        switch (type) {
            case 'invoice': return FileText;
            case 'payment': return CreditCard;
            case 'payout': return Wallet;
            case 'commission': return TrendingUp;
            case 'client': return Users;
            default: return FileText;
        }
    };

    const formatCurrency = (amount) => {
        const value = Number(amount);
        if (isNaN(value) || amount === null || amount === undefined) {
            return '0 FCFA';
        }
        return new Intl.NumberFormat('fr-FR').format(value) + ' FCFA';
    };

    // Loading state
    if (loading) {
        return <PageLoader message="Chargement du tableau de bord..." />;
    }

    // Error state
    if (error) {
        return (
            <div className="fade-in">
                <div style={{ marginBottom: '2.5rem' }}>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Vue d'ensemble</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Bienvenue, {user?.name || 'Admin'}.</p>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertTriangle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <button className="btn btn-primary" onClick={fetchDashboardData}>
                        Réessayer
                    </button>
                </Card>
            </div>
        );
    }

    return (
        <div className="fade-in">
            <div style={{ marginBottom: '2.5rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Vue d'ensemble</h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Bienvenue, {user?.name || 'Admin'}. Voici ce qui se passe aujourd'hui.</p>
            </div>

            {/* Pending Actions Alert */}
            {pendingActions.length > 0 && (
                <div style={{
                    display: 'flex',
                    gap: '1rem',
                    marginBottom: '2rem',
                    flexWrap: 'wrap'
                }}>
                    {pendingActions.map((action, index) => (
                        <div
                            key={index}
                            onClick={() => navigate(action.route)}
                            style={{
                                flex: '1 1 200px',
                                padding: '1rem 1.25rem',
                                backgroundColor: action.priority === 'high' ? '#FEF3C7' : '#DBEAFE',
                                border: `1px solid ${action.priority === 'high' ? '#F59E0B' : '#3B82F6'}`,
                                borderRadius: 'var(--radius-lg)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                cursor: 'pointer',
                                transition: 'all var(--transition-normal)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            <AlertTriangle size={20} color={action.priority === 'high' ? '#D97706' : '#2563EB'} />
                            <div>
                                <p style={{ fontWeight: '600', fontSize: '0.875rem', color: action.priority === 'high' ? '#92400E' : '#1E40AF' }}>
                                    {action.count} {action.label}
                                </p>
                            </div>
                            <ArrowRight size={16} color={action.priority === 'high' ? '#D97706' : '#2563EB'} style={{ marginLeft: 'auto' }} />
                        </div>
                    ))}
                </div>
            )}

            {/* KPI Section */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
                <div onClick={() => navigate('/admin/dashboard/payouts')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Reversements en attente"
                        value={formatCurrency(stats?.pending_payouts_amount || 0)}
                        trend={stats?.pending_payouts > 0 ? 'up' : 'neutral'}
                        trendValue={`${stats?.pending_payouts || 0} demande${(stats?.pending_payouts || 0) > 1 ? 's' : ''}`}
                        icon={Wallet}
                        color="secondary"
                    />
                </div>
                <div onClick={() => navigate('/admin/dashboard/invoices')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Factures Totales"
                        value={(stats?.total_invoices || 0).toLocaleString('fr-FR')}
                        trend={stats?.pending_verifications > 0 ? 'up' : 'neutral'}
                        trendValue={`${stats?.pending_verifications || 0} en vérification`}
                        icon={FileText}
                        color="primary"
                    />
                </div>
                <div onClick={() => navigate('/admin/dashboard/vendors')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Vendeurs Actifs"
                        value={(stats?.active_vendors || 0).toLocaleString('fr-FR')}
                        trend={stats?.pending_vendors > 0 ? 'up' : 'neutral'}
                        trendValue={`${stats?.pending_vendors || 0} en attente`}
                        icon={Building2}
                        color="secondary"
                    />
                </div>
                <div onClick={() => navigate('/admin/dashboard/commissions')} style={{ cursor: 'pointer' }}>
                    <StatCard
                        title="Commissions Totales"
                        value={formatCurrency(stats?.total_commissions || 0)}
                        trend="up"
                        trendValue="Ce mois"
                        icon={TrendingUp}
                        color="success"
                    />
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
                {/* Main Chart */}
                <div className="card hover-lift" style={{ gridColumn: 'span 2', padding: '1.75rem', transition: 'all var(--transition-normal)' }}>
                    <div className="flex-between" style={{ marginBottom: '2rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>Performance Financière</h3>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Recettes des 7 derniers jours</p>
                        </div>
                        <button
                            className="btn"
                            onClick={() => navigate('/admin/dashboard/reports')}
                            style={{
                                padding: '0.5rem 1.25rem',
                                fontSize: '0.875rem',
                                border: '1px solid var(--border-color)',
                                background: 'var(--gradient-secondary)',
                                color: 'white',
                                borderRadius: 'var(--radius-md)',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'all var(--transition-normal)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.3)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            Voir les rapports
                        </button>
                    </div>

                    <div style={{ height: '350px', width: '100%' }}>
                        {revenueData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={revenueData}>
                                    <defs>
                                        <linearGradient id="colorCa" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#00BA71" stopOpacity={0.3} />
                                            <stop offset="50%" stopColor="#3B82F6" stopOpacity={0.15} />
                                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="strokeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                            <stop offset="0%" stopColor="#00BA71" />
                                            <stop offset="100%" stopColor="#3B82F6" />
                                        </linearGradient>
                                    </defs>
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
                                        tickFormatter={(value) => value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(0)}K` : value}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: 'var(--radius-lg)',
                                            border: 'none',
                                            boxShadow: 'var(--shadow-lg)',
                                            padding: '0.75rem 1rem',
                                            background: 'white'
                                        }}
                                        formatter={(value) => [formatCurrency(value), 'CA']}
                                        cursor={{ stroke: '#3B82F6', strokeWidth: 2, opacity: 0.3 }}
                                        labelStyle={{ fontWeight: '600', color: 'var(--text-main)', marginBottom: '0.25rem' }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="ca"
                                        stroke="url(#strokeGradient)"
                                        strokeWidth={3}
                                        fillOpacity={1}
                                        fill="url(#colorCa)"
                                        animationDuration={1500}
                                        animationEasing="ease-out"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                                <p>Aucune donnée de revenus disponible</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Activity Timeline */}
                <div style={{ gridColumn: '1 / -1' }}>
                    <ActivityTimeline
                        activities={activities}
                        viewAllLink="/admin/dashboard/invoices"
                    />
                </div>
            </div>
        </div>
    );
};

export default DashboardHome;
