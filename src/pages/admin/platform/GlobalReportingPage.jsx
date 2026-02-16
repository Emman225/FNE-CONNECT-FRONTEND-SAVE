import React, { useState, useEffect, useCallback, useRef } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import { TrendingUp, DollarSign, Users, FileText, Download, RefreshCw, AlertCircle, Printer } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '../../../utils/financialUtils';
import DataTable from '../../../components/ui/DataTable/DataTable';
import api from '../../../services/api';

// Labels des périodes pour l'affichage
const periodLabels = {
    all: 'Toutes périodes',
    day: "Aujourd'hui",
    week: 'Cette semaine',
    month: 'Ce mois',
    year: 'Cette année'
};

const GlobalReportingPage = () => {
    const [period, setPeriod] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [exporting, setExporting] = useState(false);
    const reportRef = useRef(null);

    // Data states
    const [dashboardStats, setDashboardStats] = useState(null);
    const [revenueData, setRevenueData] = useState([]);
    const [topVendors, setTopVendors] = useState([]);

    // Fetch all data
    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // Fetch all data in parallel with period filter
            const [dashboardRes, revenueRes, topVendorsRes] = await Promise.all([
                api.get('/admin/dashboard', { period }),
                api.get('/admin/dashboard/revenue', { period }),
                api.get('/admin/dashboard/top-vendors', { period, limit: 5 })
            ]);

            setDashboardStats(dashboardRes.data);

            // Transform revenue data for chart
            const invoicesData = revenueRes.data?.invoices || [];
            const commissionsData = revenueRes.data?.commissions || [];

            // Merge invoices and commissions by period
            const mergedRevenue = invoicesData.map(inv => {
                const comm = commissionsData.find(c => c.period === inv.period);
                return {
                    period: inv.period,
                    revenue: parseFloat(inv.total) || 0,
                    commissions: parseFloat(comm?.total) || 0,
                    count: parseInt(inv.count) || 0
                };
            }).reverse(); // Reverse to show oldest first

            setRevenueData(mergedRevenue);

            // Transform top vendors data
            const vendorsData = topVendorsRes.data?.by_revenue || [];
            const formattedVendors = vendorsData.map((vendor, index) => ({
                rank: index + 1,
                accountNumber: vendor.account_number || 'N/A',
                name: vendor.user?.name || vendor.company_name || 'N/A',
                revenue: parseFloat(vendor.total_revenue) || 0,
                commissions: parseFloat(vendor.total_commissions) || 0,
                documents: parseInt(vendor.invoice_count) || 0
            }));

            setTopVendors(formattedVendors);
        } catch (err) {
            setError(err.message || 'Erreur lors du chargement des données');
        } finally {
            setLoading(false);
        }
    }, [period]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Calculate totals from real data (doit être avant handleExportPDF)
    const totalRevenue = dashboardStats?.invoices?.total_amount || 0;
    const totalCommissions = dashboardStats?.commissions?.total || 0;
    const totalVendors = dashboardStats?.vendors?.total || 0;
    const activeVendors = dashboardStats?.vendors?.active || 0;
    const pendingVendors = dashboardStats?.vendors?.pending || 0;

    // Vendor distribution for pie chart
    const vendorDistribution = [
        { name: 'Actifs', value: activeVendors, color: '#059669' },
        { name: 'En attente', value: pendingVendors, color: '#F59E0B' },
        { name: 'Autres', value: Math.max(0, totalVendors - activeVendors - pendingVendors), color: '#6B7280' }
    ].filter(item => item.value > 0);

    // Document stats
    const documentStats = [
        { type: 'Factures', count: dashboardStats?.invoices?.total || 0, amount: dashboardStats?.invoices?.total_amount || 0 },
        { type: 'Certifiées', count: dashboardStats?.invoices?.certified || 0, amount: 0 },
        { type: 'En attente', count: dashboardStats?.invoices?.pending_verification || 0, amount: 0 }
    ];

    // Export PDF function
    const handleExportPDF = useCallback(() => {
        setExporting(true);

        // Créer une nouvelle fenêtre pour l'impression
        const printWindow = window.open('', '_blank');

        if (!printWindow) {
            alert('Veuillez autoriser les popups pour exporter le rapport.');
            setExporting(false);
            return;
        }

        const periodLabel = periodLabels[period] || period;
        const now = new Date().toLocaleDateString('fr-FR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        // Construire le contenu HTML du rapport
        const htmlContent = `
            <!DOCTYPE html>
            <html lang="fr">
            <head>
                <meta charset="UTF-8">
                <title>Rapport Global - FNE Connect</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #333; }
                    .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #00796B; padding-bottom: 20px; }
                    .header h1 { color: #00796B; font-size: 28px; margin-bottom: 10px; }
                    .header p { color: #666; font-size: 14px; }
                    .period-badge { display: inline-block; background: #E0F2F1; color: #00796B; padding: 5px 15px; border-radius: 20px; font-weight: 600; margin-top: 10px; }
                    .section { margin-bottom: 30px; }
                    .section h2 { color: #00796B; font-size: 18px; margin-bottom: 15px; border-left: 4px solid #00796B; padding-left: 10px; }
                    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 30px; }
                    .kpi-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; text-align: center; }
                    .kpi-label { font-size: 12px; color: #666; margin-bottom: 5px; }
                    .kpi-value { font-size: 24px; font-weight: 700; color: #00796B; }
                    .kpi-sub { font-size: 11px; color: #999; margin-top: 5px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                    th, td { border: 1px solid #e5e7eb; padding: 12px; text-align: left; }
                    th { background: #00796B; color: white; font-weight: 600; }
                    tr:nth-child(even) { background: #f9fafb; }
                    .text-right { text-align: right; }
                    .text-center { text-align: center; }
                    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #999; font-size: 12px; }
                    @media print { body { padding: 20px; } .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Rapport Global - FNE Connect</h1>
                    <p>Généré le ${now}</p>
                    <div class="period-badge">Période: ${periodLabel}</div>
                </div>

                <div class="kpi-grid">
                    <div class="kpi-card">
                        <div class="kpi-label">CA Total Factures</div>
                        <div class="kpi-value">${formatCurrency(totalRevenue)}</div>
                        <div class="kpi-sub">${dashboardStats?.invoices?.total || 0} factures</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Commissions Totales</div>
                        <div class="kpi-value">${formatCurrency(totalCommissions)}</div>
                        <div class="kpi-sub">Ce mois: ${formatCurrency(dashboardStats?.commissions?.this_month || 0)}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Paiements Confirmés</div>
                        <div class="kpi-value">${formatCurrency(dashboardStats?.payments?.total_amount || 0)}</div>
                        <div class="kpi-sub">Ce mois: ${formatCurrency(dashboardStats?.payments?.this_month || 0)}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Vendeurs</div>
                        <div class="kpi-value">${totalVendors}</div>
                        <div class="kpi-sub">${activeVendors} actifs, ${pendingVendors} en attente</div>
                    </div>
                </div>

                <div class="section">
                    <h2>Statistiques Documents</h2>
                    <table>
                        <tr>
                            <th>Type</th>
                            <th class="text-right">Nombre</th>
                        </tr>
                        ${documentStats.map(stat => `
                            <tr>
                                <td>${stat.type}</td>
                                <td class="text-right">${stat.count}</td>
                            </tr>
                        `).join('')}
                    </table>
                </div>

                <div class="section">
                    <h2>Top 5 Vendeurs (${periodLabel})</h2>
                    ${topVendors.length > 0 ? `
                        <table>
                            <tr>
                                <th class="text-center">Rang</th>
                                <th>N° Compte</th>
                                <th>Vendeur</th>
                                <th class="text-right">CA Généré</th>
                                <th class="text-right">Commissions</th>
                                <th class="text-center">Documents</th>
                            </tr>
                            ${topVendors.map(vendor => `
                                <tr>
                                    <td class="text-center">${vendor.rank}</td>
                                    <td>${vendor.accountNumber}</td>
                                    <td>${vendor.name}</td>
                                    <td class="text-right">${formatCurrency(vendor.revenue)}</td>
                                    <td class="text-right">${formatCurrency(vendor.commissions)}</td>
                                    <td class="text-center">${vendor.documents}</td>
                                </tr>
                            `).join('')}
                        </table>
                    ` : '<p style="color: #999; text-align: center; padding: 20px;">Aucun vendeur pour cette période</p>'}
                </div>

                <div class="footer">
                    <p>FNE Connect - Plateforme de Facturation Normalisée Électronique</p>
                    <p>Ce rapport est généré automatiquement. Pour toute question, contactez l'administrateur.</p>
                </div>
            </body>
            </html>
        `;

        printWindow.document.write(htmlContent);
        printWindow.document.close();

        // Attendre le chargement complet avant d'imprimer
        printWindow.onload = () => {
            printWindow.print();
            setExporting(false);
        };

        // Fallback si onload ne se déclenche pas
        setTimeout(() => {
            if (exporting) {
                printWindow.print();
                setExporting(false);
            }
        }, 1000);
    }, [period, totalRevenue, totalCommissions, totalVendors, activeVendors, pendingVendors, dashboardStats, documentStats, topVendors, exporting]);

    const columns = [
        {
            key: 'rank',
            label: 'Rang',
            render: (row) => (
                <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: row.rank === 1 ? '#FFD700' : row.rank === 2 ? '#C0C0C0' : row.rank === 3 ? '#CD7F32' : 'var(--bg-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '700',
                    color: row.rank <= 3 ? 'white' : 'var(--text-secondary)'
                }}>
                    {row.rank}
                </div>
            )
        },
        {
            key: 'accountNumber',
            label: 'N° Compte',
            render: (row) => <span style={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'var(--primary)' }}>{row.accountNumber}</span>
        },
        {
            key: 'name',
            label: 'Vendeur',
            sortable: true,
            render: (row) => <span style={{ fontWeight: '600' }}>{row.name}</span>
        },
        {
            key: 'revenue',
            label: 'CA Généré',
            sortable: true,
            align: 'right',
            render: (row) => <span style={{ fontWeight: '600', color: 'var(--primary)' }}>{formatCurrency(row.revenue)}</span>
        },
        {
            key: 'commissions',
            label: 'Commissions',
            sortable: true,
            align: 'right',
            render: (row) => <span style={{ fontWeight: '600', color: 'var(--secondary)' }}>{formatCurrency(row.commissions)}</span>
        },
        {
            key: 'documents',
            label: 'Documents',
            align: 'center',
            sortable: true,
            render: (row) => (
                <span style={{
                    padding: '0.25rem 0.75rem',
                    borderRadius: '9999px',
                    backgroundColor: 'var(--bg-main)',
                    fontSize: '0.875rem',
                    fontWeight: '600'
                }}>
                    {row.documents}
                </span>
            )
        }
    ];

    // Loading state
    if (loading && !dashboardStats) {
        return <PageLoader message="Chargement du reporting..." />;
    }

    // Error state
    if (error && !dashboardStats) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>
                            Reporting Global
                        </h1>
                        <p className="text-muted">Vue d'ensemble des performances de la plateforme.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button variant="primary" onClick={fetchData} icon={<RefreshCw size={18} />}>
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
                        Reporting Global
                    </h1>
                    <p className="text-muted">Vue d'ensemble des performances de la plateforme.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        style={{
                            padding: '0.75rem 1rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.9375rem'
                        }}
                        className="input-field"
                    >
                        <option value="all">Toutes périodes</option>
                        <option value="day">Aujourd'hui</option>
                        <option value="week">Cette semaine</option>
                        <option value="month">Ce mois</option>
                        <option value="year">Cette année</option>
                    </select>
                    <Button onClick={handleExportPDF} disabled={loading || exporting}>
                        {exporting ? (
                            <>
                                <RefreshCw size={18} className="animate-spin" /> Export en cours...
                            </>
                        ) : (
                            <>
                                <Printer size={18} /> Exporter PDF
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* KPI Cards */}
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
                            <TrendingUp size={24} color="var(--primary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                CA Total Factures
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {formatCurrency(totalRevenue)}
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                {dashboardStats?.invoices?.total || 0} factures
                            </p>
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
                            <DollarSign size={24} color="var(--secondary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Commissions Totales
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {formatCurrency(totalCommissions)}
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                Ce mois: {formatCurrency(dashboardStats?.commissions?.this_month || 0)}
                            </p>
                        </div>
                    </div>
                </Card>

                <Card style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: '#FEF3C7',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <FileText size={24} color="#D97706" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Paiements Confirmés
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {formatCurrency(dashboardStats?.payments?.total_amount || 0)}
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                Ce mois: {formatCurrency(dashboardStats?.payments?.this_month || 0)}
                            </p>
                        </div>
                    </div>
                </Card>

                <Card style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--success-light)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <Users size={24} color="var(--success)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Vendeurs
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {totalVendors}
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--success)', marginTop: '0.25rem' }}>
                                {activeVendors} actifs, {pendingVendors} en attente
                            </p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Charts Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
                {/* Revenue Chart */}
                <Card style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Évolution du CA et Commissions
                    </h3>
                    {revenueData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={300}>
                            <LineChart data={revenueData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                                <XAxis dataKey="period" stroke="#6B7280" />
                                <YAxis stroke="#6B7280" />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'white',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)'
                                    }}
                                    formatter={(value) => formatCurrency(value)}
                                />
                                <Legend />
                                <Line type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2} name="CA" />
                                <Line type="monotone" dataKey="commissions" stroke="var(--secondary)" strokeWidth={2} name="Commissions" />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                            Aucune donnée disponible pour cette période
                        </div>
                    )}
                </Card>

                {/* Vendor Distribution */}
                <Card style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Répartition des Vendeurs
                    </h3>
                    {vendorDistribution.length > 0 ? (
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={vendorDistribution}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    label={({ name, value }) => `${name}: ${value}`}
                                    outerRadius={100}
                                    fill="#8884d8"
                                    dataKey="value"
                                >
                                    {vendorDistribution.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                            Aucun vendeur enregistré
                        </div>
                    )}
                </Card>
            </div>

            {/* Document Stats */}
            <Card style={{ padding: '1.5rem', marginBottom: '2.5rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                    Statistiques Documents
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={documentStats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="type" stroke="#6B7280" />
                        <YAxis stroke="#6B7280" />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: 'white',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)'
                            }}
                        />
                        <Legend />
                        <Bar dataKey="count" fill="var(--primary)" name="Nombre" />
                    </BarChart>
                </ResponsiveContainer>
            </Card>

            {/* Top Vendors */}
            <Card style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '1.5rem 1.5rem 0' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text-main)' }}>
                        Top 5 Vendeurs ({periodLabels[period]})
                    </h3>
                </div>

                {topVendors.length > 0 ? (
                    <DataTable
                        columns={columns}
                        data={topVendors}
                        searchPlaceholder="Rechercher un vendeur..."
                    />
                ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        Aucun vendeur trouvé pour cette période
                    </div>
                )}
            </Card>
        </div>
    );
};

export default GlobalReportingPage;
