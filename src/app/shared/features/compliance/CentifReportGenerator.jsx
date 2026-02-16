import React, { useState } from 'react';
import Button from '../../../../components/ui/Button';
import { Download, FileText, Filter } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, startOfQuarter, endOfQuarter } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNotifications } from '../../../../context/NotificationContext';
import amlService from '../../../../services/amlService';

const CentifReportGenerator = ({ alerts = [], statistics = null, onClose }) => {
    const { showSuccess, showError, showLoading, dismissToast } = useNotifications();
    const [reportPeriod, setReportPeriod] = useState('current_month');
    const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
    const [includeResolved, setIncludeResolved] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);

    // Calculate date range based on period selection
    const getDateRange = () => {
        const now = new Date();
        switch (reportPeriod) {
            case 'current_month':
                return {
                    start: format(startOfMonth(now), 'yyyy-MM-dd'),
                    end: format(endOfMonth(now), 'yyyy-MM-dd')
                };
            case 'last_month':
                const lastMonth = subMonths(now, 1);
                return {
                    start: format(startOfMonth(lastMonth), 'yyyy-MM-dd'),
                    end: format(endOfMonth(lastMonth), 'yyyy-MM-dd')
                };
            case 'quarter':
                return {
                    start: format(startOfQuarter(now), 'yyyy-MM-dd'),
                    end: format(endOfQuarter(now), 'yyyy-MM-dd')
                };
            case 'custom':
            default:
                return { start: startDate, end: endDate };
        }
    };

    const handleGenerateReport = async () => {
        setIsGenerating(true);
        const loadingToast = showLoading('Génération du rapport CENTIF en cours...');

        try {
            const dateRange = getDateRange();

            // Try to generate report via API
            const response = await amlService.generateCentifReport({
                start_date: dateRange.start,
                end_date: dateRange.end,
                include_resolved: includeResolved
            });

            dismissToast(loadingToast);

            // If API returns a download URL or blob, handle it
            if (response.url) {
                // Open the PDF in a new tab
                window.open(response.url, '_blank');
                showSuccess('Rapport CENTIF généré avec succès !');
            } else if (response.data) {
                // If blob data, create download
                const blob = new Blob([response.data], { type: 'application/pdf' });
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `rapport-centif-${dateRange.start}-${dateRange.end}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);
                showSuccess('Rapport CENTIF téléchargé avec succès !');
            } else {
                showSuccess('Rapport CENTIF généré avec succès !');
            }

            if (onClose) {
                onClose();
            }
        } catch (err) {
            dismissToast(loadingToast);
            // Fallback to CSV export if PDF generation fails
            try {
                await handleExportCSV();
            } catch (csvErr) {
                showError(err.message || 'Erreur lors de la génération du rapport');
            }
        } finally {
            setIsGenerating(false);
        }
    };

    // Fallback CSV export
    const handleExportCSV = async () => {
        const dateRange = getDateRange();
        const filteredAlerts = alerts.filter(alert => {
            const alertDate = new Date(alert.createdAt);
            const inDateRange = alertDate >= new Date(dateRange.start) && alertDate <= new Date(dateRange.end);
            const matchesStatus = includeResolved || alert.status === 'pending';
            return inDateRange && matchesStatus;
        });

        // Build CSV content
        const BOM = '\uFEFF';
        const headers = ['Référence', 'Vendeur', 'Type', 'Description', 'Montant', 'Sévérité', 'Statut', 'Date', 'Résolution'];
        const rows = filteredAlerts.map(alert => [
            alert.id,
            alert.vendorName,
            alert.type,
            `"${(alert.description || '').replace(/"/g, '""')}"`,
            alert.amount || 0,
            alert.severity,
            alert.status,
            alert.createdAt ? format(new Date(alert.createdAt), 'dd/MM/yyyy', { locale: fr }) : '',
            alert.resolution || ''
        ]);

        const csvContent = BOM + headers.join(';') + '\n' + rows.map(row => row.join(';')).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `rapport-centif-${dateRange.start}-${dateRange.end}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        showSuccess('Rapport CENTIF exporté en CSV avec succès !');
    };

    // Use statistics from props or calculate from alerts
    const getAlertStats = () => {
        if (statistics) {
            return {
                total: (statistics.pending_count || 0) + (statistics.reviewed_count || 0),
                pending: statistics.pending_count || 0,
                reviewed: statistics.reviewed_count || 0,
                high: statistics.high_severity_count || 0,
                medium: alerts.filter(a => a.severity === 'medium').length,
                low: alerts.filter(a => a.severity === 'low').length
            };
        }
        return {
            total: alerts.length,
            pending: alerts.filter(a => a.status === 'pending').length,
            reviewed: alerts.filter(a => a.status === 'reviewed').length,
            high: alerts.filter(a => a.severity === 'high' || a.severity === 'critical').length,
            medium: alerts.filter(a => a.severity === 'medium').length,
            low: alerts.filter(a => a.severity === 'low').length
        };
    };

    const stats = getAlertStats();

    return (
        <div style={{
            backgroundColor: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2rem',
            border: '1px solid var(--border-color)',
            maxWidth: '800px',
            margin: '0 auto'
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                marginBottom: '2rem',
                paddingBottom: '1.5rem',
                borderBottom: '2px solid var(--border-color)'
            }}>
                <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--primary-lighter)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    <FileText size={28} color="var(--primary)" />
                </div>
                <div>
                    <h2 style={{
                        fontSize: '1.5rem',
                        fontWeight: '700',
                        marginBottom: '0.25rem',
                        color: 'var(--text-main)'
                    }}>
                        Rapport CENTIF
                    </h2>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                        Cellule Nationale de Traitement des Informations Financières
                    </p>
                </div>
            </div>

            {/* Stats Preview */}
            <div style={{
                backgroundColor: 'var(--bg-main)',
                borderRadius: 'var(--radius-md)',
                padding: '1.5rem',
                marginBottom: '2rem'
            }}>
                <h3 style={{
                    fontSize: '1rem',
                    fontWeight: '600',
                    marginBottom: '1rem',
                    color: 'var(--text-main)'
                }}>
                    Aperçu des Données
                </h3>

                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '1rem'
                }}>
                    <div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Total Alertes
                        </p>
                        <p style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--primary)' }}>
                            {stats.total}
                        </p>
                    </div>
                    <div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            En Attente
                        </p>
                        <p style={{ fontSize: '1.5rem', fontWeight: '700', color: '#D97706' }}>
                            {stats.pending}
                        </p>
                    </div>
                    <div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Haute Priorité
                        </p>
                        <p style={{ fontSize: '1.5rem', fontWeight: '700', color: '#DC2626' }}>
                            {stats.high}
                        </p>
                    </div>
                </div>
            </div>

            {/* Period Selection */}
            <div style={{ marginBottom: '2rem' }}>
                <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    marginBottom: '0.75rem',
                    color: 'var(--text-main)'
                }}>
                    Période du rapport
                </label>

                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                    {[
                        { value: 'current_month', label: 'Mois en cours' },
                        { value: 'last_month', label: 'Mois dernier' },
                        { value: 'quarter', label: 'Trimestre' },
                        { value: 'custom', label: 'Personnalisé' }
                    ].map((option) => (
                        <label
                            key={option.value}
                            style={{
                                flex: 1,
                                padding: '0.75rem',
                                border: reportPeriod === option.value ? '2px solid var(--primary)' : '2px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                backgroundColor: reportPeriod === option.value ? 'var(--primary-lighter)' : 'white',
                                textAlign: 'center',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                transition: 'all var(--transition-normal)'
                            }}
                        >
                            <input
                                type="radio"
                                name="period"
                                value={option.value}
                                checked={reportPeriod === option.value}
                                onChange={(e) => setReportPeriod(e.target.value)}
                                style={{ display: 'none' }}
                            />
                            {option.label}
                        </label>
                    ))}
                </div>

                {reportPeriod === 'custom' && (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '1rem',
                        marginTop: '1rem'
                    }}>
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                marginBottom: '0.5rem',
                                color: 'var(--text-main)'
                            }}>
                                Date de début
                            </label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    fontSize: '0.9375rem'
                                }}
                                className="input-field"
                            />
                        </div>
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.875rem',
                                fontWeight: '500',
                                marginBottom: '0.5rem',
                                color: 'var(--text-main)'
                            }}>
                                Date de fin
                            </label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    fontSize: '0.9375rem'
                                }}
                                className="input-field"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Options */}
            <div style={{ marginBottom: '2rem' }}>
                <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    marginBottom: '0.75rem',
                    color: 'var(--text-main)'
                }}>
                    Options du rapport
                </label>

                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem'
                }}>
                    <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '1rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        backgroundColor: 'white'
                    }}>
                        <input
                            type="checkbox"
                            checked={includeResolved}
                            onChange={(e) => setIncludeResolved(e.target.checked)}
                            style={{ width: '18px', height: '18px' }}
                        />
                        <div>
                            <div style={{ fontWeight: '500', fontSize: '0.9375rem' }}>
                                Inclure les alertes résolues
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                Ajouter les alertes déjà traitées dans le rapport
                            </div>
                        </div>
                    </label>
                </div>
            </div>

            {/* Info Box */}
            <div style={{
                backgroundColor: '#DBEAFE',
                border: '1px solid #3B82F6',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                marginBottom: '2rem'
            }}>
                <p style={{ fontSize: '0.875rem', color: '#1E40AF', fontWeight: '500' }}>
                    ℹ️ Le rapport sera généré au format PDF conforme aux exigences de la CENTIF. Il inclura toutes les alertes AML, les actions prises, et les justifications.
                </p>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '1rem' }}>
                <Button
                    variant="outline"
                    style={{ flex: 1 }}
                    disabled={isGenerating}
                >
                    <Filter size={18} /> Prévisualiser
                </Button>
                <Button
                    onClick={handleGenerateReport}
                    style={{ flex: 1 }}
                    disabled={isGenerating}
                >
                    <Download size={18} /> {isGenerating ? 'Génération...' : 'Générer le rapport'}
                </Button>
            </div>
        </div>
    );
};

export default CentifReportGenerator;
