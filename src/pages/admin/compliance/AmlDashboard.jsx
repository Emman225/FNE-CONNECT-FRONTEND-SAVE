import React, { useState, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import { AlertTriangle, Shield, Users, Eye, Lock, CheckCircle, FileText, AlertCircle, X, Settings, Save } from 'lucide-react';
import Spinner from '../../../components/ui/Spinner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNotifications } from '../../../context/NotificationContext';
import DataTable from '../../../components/ui/DataTable/DataTable';
import amlService from '../../../services/amlService';
import api from '../../../services/api';
import CentifReportGenerator from '../../../app/shared/features/compliance/CentifReportGenerator';

const AmlDashboard = () => {
    const { showSuccess, showError } = useNotifications();

    // State
    const [alerts, setAlerts] = useState([]);
    const [statistics, setStatistics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);

    // AML Settings
    const [amlSettings, setAmlSettings] = useState(null);
    const [settingsLoading, setSettingsLoading] = useState(false);

    // Modals
    const [selectedAlert, setSelectedAlert] = useState(null);
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
    const [isCentifModalOpen, setIsCentifModalOpen] = useState(false);
    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

    // Form state
    const [reviewForm, setReviewForm] = useState({ resolution: '', notes: '' });
    const [blockNotes, setBlockNotes] = useState('');
    const [settingsForm, setSettingsForm] = useState({
        aml_monitoring_enabled: true,
        daily_threshold: 1000000,
        weekly_threshold: 5000000,
        monthly_threshold: 20000000,
        single_transaction_threshold: 500000
    });

    // Fetch AML settings
    const fetchSettings = useCallback(async () => {
        try {
            const settings = await amlService.getSettings();
            setAmlSettings(settings);
            setSettingsForm({
                aml_monitoring_enabled: settings.aml_monitoring_enabled ?? settings.enabled ?? true,
                daily_threshold: settings.daily_threshold || 1000000,
                weekly_threshold: settings.weekly_threshold || 5000000,
                monthly_threshold: settings.monthly_threshold || 20000000,
                single_transaction_threshold: settings.single_transaction_threshold || 500000
            });
        } catch (err) {
            // Error handled silently
        }
    }, []);

    // Fetch alerts from API
    const fetchAlerts = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const [alertsResponse, statsResponse] = await Promise.all([
                amlService.getAll({ per_page: 100 }),
                amlService.getStatistics()
            ]);

            // Transform alerts for display
            const transformedAlerts = alertsResponse.data.map(alert => ({
                id: alert.reference || alert.id,
                alertId: alert.id,
                type: alert.type,
                vendorId: alert.vendor_id,
                vendorName: alert.vendor?.company_name || alert.vendor?.user?.name || 'N/A',
                vendorAccountNumber: alert.vendor?.account_number || 'N/A',
                amount: alert.amount,
                severity: alert.severity,
                description: alert.description,
                createdAt: alert.created_at,
                status: alert.status,
                reviewedBy: alert.reviewer?.name,
                reviewedAt: alert.reviewed_at,
                resolution: alert.resolution,
                _original: alert
            }));

            setAlerts(transformedAlerts);
            setStatistics(statsResponse);
        } catch (err) {
            setError(err.message || 'Impossible de charger les alertes AML');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAlerts();
        fetchSettings();
    }, [fetchAlerts, fetchSettings]);

    // Calculate stats from API response
    const pendingCount = statistics?.pending_count || 0;
    const reviewedCount = statistics?.reviewed_count || 0;
    const highSeverityCount = statistics?.high_severity_count || 0;
    const vendorsMonitored = statistics?.vendors_monitored || 0;

    const getSeverityColor = (severity) => {
        switch (severity) {
            case 'critical': return { bg: '#7F1D1D', color: '#FFFFFF', border: '#991B1B' };
            case 'high': return { bg: '#FEE2E2', color: '#DC2626', border: '#EF4444' };
            case 'medium': return { bg: '#FEF3C7', color: '#D97706', border: '#F59E0B' };
            case 'low': return { bg: '#DBEAFE', color: '#1E40AF', border: '#3B82F6' };
            default: return { bg: '#F3F4F6', color: '#6B7280', border: '#9CA3AF' };
        }
    };

    const handleReviewAlert = (alert) => {
        setSelectedAlert(alert);
        setReviewForm({ resolution: '', notes: '' });
        setIsReviewModalOpen(true);
    };

    const handleBlockAccount = (alert) => {
        setSelectedAlert(alert);
        setBlockNotes('');
        setIsBlockModalOpen(true);
    };

    const submitReview = async () => {
        if (!reviewForm.resolution) {
            showError('Veuillez sélectionner une résolution');
            return;
        }

        try {
            setActionLoading(true);
            await amlService.review(selectedAlert.alertId, {
                resolution: reviewForm.resolution,
                notes: reviewForm.notes
            });
            showSuccess(`Alerte ${selectedAlert.id} examinée avec succès`);
            setIsReviewModalOpen(false);
            setSelectedAlert(null);
            fetchAlerts();
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'examen de l\'alerte');
        } finally {
            setActionLoading(false);
        }
    };

    const submitEscalate = async () => {
        try {
            setActionLoading(true);
            await amlService.escalate(selectedAlert.alertId, reviewForm.notes);
            showSuccess(`Alerte ${selectedAlert.id} escaladée avec succès`);
            setIsReviewModalOpen(false);
            setSelectedAlert(null);
            fetchAlerts();
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'escalade de l\'alerte');
        } finally {
            setActionLoading(false);
        }
    };

    const submitBlock = async () => {
        try {
            setActionLoading(true);
            // Block vendor account and mark alert as suspicious
            await amlService.blockVendor(selectedAlert.alertId, blockNotes);
            showSuccess(`Compte vendeur ${selectedAlert.vendorName} bloqué avec succès`);
            setIsBlockModalOpen(false);
            setSelectedAlert(null);
            fetchAlerts();
        } catch (err) {
            showError(err.message || 'Erreur lors du blocage du compte');
        } finally {
            setActionLoading(false);
        }
    };

    const closeModal = () => {
        setIsReviewModalOpen(false);
        setIsBlockModalOpen(false);
        setIsSettingsModalOpen(false);
        setSelectedAlert(null);
        setReviewForm({ resolution: '', notes: '' });
        setBlockNotes('');
    };

    const openSettingsModal = () => {
        if (amlSettings) {
            setSettingsForm({
                aml_monitoring_enabled: amlSettings.aml_monitoring_enabled ?? amlSettings.enabled ?? true,
                daily_threshold: amlSettings.daily_threshold || 1000000,
                weekly_threshold: amlSettings.weekly_threshold || 5000000,
                monthly_threshold: amlSettings.monthly_threshold || 20000000,
                single_transaction_threshold: amlSettings.single_transaction_threshold || 500000
            });
        }
        setIsSettingsModalOpen(true);
    };

    const saveSettings = async () => {
        try {
            setSettingsLoading(true);
            await api.put('/admin/settings/aml', {
                aml_monitoring_enabled: settingsForm.aml_monitoring_enabled,
                aml_daily_threshold: settingsForm.daily_threshold,
                aml_weekly_threshold: settingsForm.weekly_threshold,
                aml_monthly_threshold: settingsForm.monthly_threshold,
                aml_single_transaction_threshold: settingsForm.single_transaction_threshold
            });
            showSuccess('Paramètres AML mis à jour avec succès');
            setIsSettingsModalOpen(false);
            fetchSettings();
        } catch (err) {
            showError(err.message || 'Erreur lors de la mise à jour des paramètres');
        } finally {
            setSettingsLoading(false);
        }
    };

    // Format number with spaces
    const formatNumber = (num) => {
        return num?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') || '0';
    };

    // Loading state
    if (loading && alerts.length === 0) {
        return <PageLoader message="Chargement des alertes AML" />;
    }

    // Error state
    if (error && alerts.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>
                            Conformité AML
                        </h1>
                        <p className="text-muted">Surveillance anti-blanchiment et conformité réglementaire.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchAlerts()}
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
                        Conformité AML
                    </h1>
                    <p className="text-muted">Surveillance anti-blanchiment et conformité réglementaire.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={openSettingsModal} className="btn btn-light" style={{ border: '1px solid var(--border-color)' }}>
                        <Settings size={18} /> Seuils
                    </button>
                    <button onClick={() => setIsCentifModalOpen(true)} className="btn btn-primary">
                        <FileText size={18} /> Rapport CENTIF
                    </button>
                </div>
            </div>

            {/* Alert Banner for High Priority */}
            {highSeverityCount > 0 && (
                <div style={{
                    backgroundColor: '#FEE2E2',
                    border: '2px solid #EF4444',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1.5rem',
                    marginBottom: '2rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem'
                }}>
                    <AlertTriangle size={32} color="#DC2626" />
                    <div style={{ flex: 1 }}>
                        <p style={{ fontWeight: '700', color: '#991B1B', marginBottom: '0.25rem', fontSize: '1.125rem' }}>
                            {highSeverityCount} alerte(s) de haute priorité
                        </p>
                        <p style={{ fontSize: '0.875rem', color: '#7F1D1D' }}>
                            Action immédiate requise - Risque de blanchiment détecté
                        </p>
                    </div>
                </div>
            )}

            {/* Stats Cards */}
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
                            backgroundColor: '#FEE2E2',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <AlertTriangle size={24} color="#DC2626" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Alertes en Attente
                            </p>
                            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', color: '#DC2626' }}>
                                {pendingCount}
                            </h3>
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
                            <CheckCircle size={24} color="var(--success)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Alertes Traitées
                            </p>
                            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', color: 'var(--success)' }}>
                                {reviewedCount}
                            </h3>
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
                            <Shield size={24} color="#D97706" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Haute Priorité
                            </p>
                            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', color: '#D97706' }}>
                                {highSeverityCount}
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
                            <Users size={24} color="var(--primary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Vendeurs Surveillés
                            </p>
                            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', color: 'var(--primary)' }}>
                                {vendorsMonitored}
                            </h3>
                        </div>
                    </div>
                </Card>
            </div>

            {/* AML Thresholds Card */}
            {amlSettings && (
                <Card style={{ padding: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <Settings size={20} color="var(--primary)" />
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '600' }}>Seuils de Détection AML</h3>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.25rem 0.75rem',
                                borderRadius: '9999px',
                                fontSize: '0.75rem',
                                fontWeight: '600',
                                backgroundColor: amlSettings.aml_monitoring_enabled || amlSettings.enabled ? '#D1FAE5' : '#FEE2E2',
                                color: amlSettings.aml_monitoring_enabled || amlSettings.enabled ? '#059669' : '#DC2626'
                            }}>
                                <span style={{
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    backgroundColor: 'currentColor'
                                }} />
                                {amlSettings.aml_monitoring_enabled || amlSettings.enabled ? 'Surveillance active' : 'Surveillance inactive'}
                            </span>
                            <button onClick={openSettingsModal} className="btn btn-sm btn-light" style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}>
                                Modifier
                            </button>
                        </div>
                    </div>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '1rem'
                    }}>
                        <div style={{
                            padding: '1rem',
                            backgroundColor: 'var(--bg-light)',
                            borderRadius: 'var(--radius-md)',
                            borderLeft: '4px solid var(--primary)'
                        }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                                Transaction unique
                            </p>
                            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                                {formatNumber(amlSettings.single_transaction_threshold)} FCFA
                            </p>
                        </div>
                        <div style={{
                            padding: '1rem',
                            backgroundColor: 'var(--bg-light)',
                            borderRadius: 'var(--radius-md)',
                            borderLeft: '4px solid #3B82F6'
                        }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                                Seuil journalier
                            </p>
                            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                                {formatNumber(amlSettings.daily_threshold)} FCFA
                            </p>
                        </div>
                        <div style={{
                            padding: '1rem',
                            backgroundColor: 'var(--bg-light)',
                            borderRadius: 'var(--radius-md)',
                            borderLeft: '4px solid #F59E0B'
                        }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                                Seuil hebdomadaire
                            </p>
                            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                                {formatNumber(amlSettings.weekly_threshold)} FCFA
                            </p>
                        </div>
                        <div style={{
                            padding: '1rem',
                            backgroundColor: 'var(--bg-light)',
                            borderRadius: 'var(--radius-md)',
                            borderLeft: '4px solid #DC2626'
                        }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                                Seuil mensuel
                            </p>
                            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                                {formatNumber(amlSettings.monthly_threshold)} FCFA
                            </p>
                        </div>
                    </div>
                </Card>
            )}

            {/* Alerts Table */}
            <Card style={{ padding: '0px', overflow: 'hidden' }}>
                <DataTable
                    title="Alertes AML Récentes"
                    columns={[
                        {
                            key: 'id',
                            label: 'Référence',
                            sortable: true,
                            render: (row) => <span style={{ fontWeight: '600', color: 'var(--primary)' }}>{row.id}</span>
                        },
                        {
                            key: 'vendorName',
                            label: 'Vendeur',
                            sortable: true,
                            render: (row) => (
                                <div>
                                    <div style={{ fontWeight: '600' }}>{row.vendorName}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{row.vendorAccountNumber}</div>
                                </div>
                            )
                        },
                        {
                            key: 'type',
                            label: 'Type d\'Alerte',
                            sortable: true,
                            render: (row) => <span style={{ textTransform: 'capitalize' }}>{amlService.getTypeLabel(row.type)}</span>
                        },
                        {
                            key: 'description',
                            label: 'Description',
                            render: (row) => <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', maxWidth: '250px' }}>{row.description}</div>
                        },
                        {
                            key: 'createdAt',
                            label: 'Date',
                            sortable: true,
                            render: (row) => {
                                const date = row.createdAt ? new Date(row.createdAt) : null;
                                return date && !isNaN(date.getTime())
                                    ? format(date, 'dd MMM yyyy', { locale: fr })
                                    : 'N/A';
                            }
                        },
                        {
                            key: 'severity',
                            label: 'Sévérité',
                            sortable: true,
                            align: 'center',
                            render: (row) => {
                                const style = getSeverityColor(row.severity);
                                return (
                                    <span style={{
                                        display: 'inline-flex',
                                        padding: '0.25rem 0.75rem',
                                        borderRadius: '9999px',
                                        fontSize: '0.75rem',
                                        fontWeight: '600',
                                        backgroundColor: style.bg,
                                        color: style.color,
                                        border: `1px solid ${style.border}`,
                                        textTransform: 'uppercase'
                                    }}>
                                        {amlService.getSeverityLabel(row.severity)}
                                    </span>
                                );
                            }
                        },
                        {
                            key: 'status',
                            label: 'Statut',
                            sortable: true,
                            align: 'center',
                            render: (row) => (
                                <span style={{
                                    display: 'inline-flex',
                                    padding: '0.25rem 0.75rem',
                                    borderRadius: '9999px',
                                    fontSize: '0.75rem',
                                    fontWeight: '600',
                                    backgroundColor: row.status === 'pending' ? '#FEF3C7' : row.status === 'escalated' ? '#FEE2E2' : 'var(--success-light)',
                                    color: row.status === 'pending' ? '#D97706' : row.status === 'escalated' ? '#DC2626' : 'var(--success)',
                                    textTransform: 'uppercase'
                                }}>
                                    {amlService.getStatusLabel(row.status)}
                                </span>
                            )
                        }
                    ]}
                    data={alerts}
                    renderRowActions={(row) => (
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            {row.status === 'pending' || row.status === 'reviewing' ? (
                                <>
                                    <button onClick={() => handleReviewAlert(row)} className="btn-icon" title="Examiner"><Eye size={16} /></button>
                                    <button onClick={() => handleBlockAccount(row)} className="btn-icon" style={{ color: 'var(--danger)' }} title="Bloquer"><Lock size={16} /></button>
                                </>
                            ) : row.reviewedBy ? (
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>
                                    Par {row.reviewedBy}<br />
                                    {row.reviewedAt && !isNaN(new Date(row.reviewedAt).getTime())
                                        ? format(new Date(row.reviewedAt), 'dd/MM/yyyy', { locale: fr })
                                        : ''}
                                </div>
                            ) : null}
                        </div>
                    )}
                />
            </Card>

            {/* Review Modal */}
            {isReviewModalOpen && selectedAlert && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: 'var(--radius-lg)',
                        padding: '2rem',
                        maxWidth: '600px',
                        width: '100%',
                        maxHeight: '90vh',
                        overflow: 'auto'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ color: 'var(--text-main)', margin: 0 }}>Examiner l'Alerte</h3>
                            <button onClick={closeModal} className="btn-icon"><X size={20} /></button>
                        </div>

                        {/* Alert Info */}
                        <div style={{ backgroundColor: 'var(--bg-light)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.875rem' }}>
                                <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Référence:</span>
                                    <strong style={{ marginLeft: '0.5rem', color: 'var(--primary)' }}>{selectedAlert.id}</strong>
                                </div>
                                <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Vendeur:</span>
                                    <strong style={{ marginLeft: '0.5rem' }}>{selectedAlert.vendorName}</strong>
                                </div>
                                <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Type:</span>
                                    <strong style={{ marginLeft: '0.5rem' }}>{amlService.getTypeLabel(selectedAlert.type)}</strong>
                                </div>
                                <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Sévérité:</span>
                                    <strong style={{ marginLeft: '0.5rem' }}>{amlService.getSeverityLabel(selectedAlert.severity)}</strong>
                                </div>
                            </div>
                            <div style={{ marginTop: '0.75rem', fontSize: '0.875rem' }}>
                                <span style={{ color: 'var(--text-secondary)' }}>Description:</span>
                                <p style={{ margin: '0.25rem 0 0 0' }}>{selectedAlert.description}</p>
                            </div>
                        </div>

                        {/* Resolution Selection */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)' }}>
                                Résolution *
                            </label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                {[
                                    { value: 'false_positive', label: 'Faux Positif', color: '#10B981', bg: '#D1FAE5' },
                                    { value: 'legitimate', label: 'Légitime', color: '#3B82F6', bg: '#DBEAFE' },
                                    { value: 'suspicious', label: 'Suspect', color: '#F59E0B', bg: '#FEF3C7' },
                                    { value: 'reported_centif', label: 'Signalé CENTIF', color: '#DC2626', bg: '#FEE2E2' }
                                ].map(option => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setReviewForm({ ...reviewForm, resolution: option.value })}
                                        style={{
                                            padding: '0.75rem',
                                            borderRadius: 'var(--radius-md)',
                                            border: reviewForm.resolution === option.value ? `2px solid ${option.color}` : '2px solid var(--border-color)',
                                            backgroundColor: reviewForm.resolution === option.value ? option.bg : 'white',
                                            color: option.color,
                                            fontWeight: '600',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s'
                                        }}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Notes */}
                        <div style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)' }}>
                                Notes d'examen
                            </label>
                            <textarea
                                value={reviewForm.notes}
                                onChange={(e) => setReviewForm({ ...reviewForm, notes: e.target.value })}
                                placeholder="Ajoutez vos observations et conclusions..."
                                rows={4}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    resize: 'vertical',
                                    fontFamily: 'inherit'
                                }}
                            />
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                onClick={closeModal}
                                className="btn btn-light"
                                style={{ flex: 1 }}
                                disabled={actionLoading}
                            >
                                Annuler
                            </button>
                            <button
                                onClick={submitEscalate}
                                className="btn"
                                style={{ flex: 1, backgroundColor: '#F59E0B', borderColor: '#F59E0B', color: 'white' }}
                                disabled={actionLoading}
                            >
                                {actionLoading ? <Spinner size="xs" color="current" /> : <AlertTriangle size={16} />}
                                <span style={{ marginLeft: '0.5rem' }}>Escalader</span>
                            </button>
                            <button
                                onClick={submitReview}
                                className="btn btn-primary"
                                style={{ flex: 1 }}
                                disabled={actionLoading || !reviewForm.resolution}
                            >
                                {actionLoading ? <Spinner size="xs" color="white" /> : <CheckCircle size={16} />}
                                <span style={{ marginLeft: '0.5rem' }}>Valider</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Block Account Modal */}
            {isBlockModalOpen && selectedAlert && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: 'var(--radius-lg)',
                        padding: '2rem',
                        maxWidth: '500px',
                        width: '100%'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ color: 'var(--danger)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Lock size={24} /> Bloquer le Compte
                            </h3>
                            <button onClick={closeModal} className="btn-icon"><X size={20} /></button>
                        </div>

                        <div style={{
                            backgroundColor: '#FEE2E2',
                            border: '1px solid #FCA5A5',
                            borderRadius: 'var(--radius-md)',
                            padding: '1rem',
                            marginBottom: '1.5rem'
                        }}>
                            <p style={{ color: '#991B1B', margin: 0, fontSize: '0.875rem' }}>
                                <strong>Attention !</strong> Cette action va marquer l'alerte comme suspecte et signaler le compte pour blocage. Le vendeur ne pourra plus effectuer de transactions.
                            </p>
                        </div>

                        <div style={{ marginBottom: '1rem' }}>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Vendeur concerné:</p>
                            <p style={{ fontWeight: '600', margin: 0 }}>{selectedAlert.vendorName}</p>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{selectedAlert.vendorAccountNumber}</p>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)' }}>
                                Motif du blocage *
                            </label>
                            <textarea
                                value={blockNotes}
                                onChange={(e) => setBlockNotes(e.target.value)}
                                placeholder="Décrivez le motif du blocage..."
                                rows={3}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-color)',
                                    resize: 'vertical',
                                    fontFamily: 'inherit'
                                }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                onClick={closeModal}
                                className="btn btn-light"
                                style={{ flex: 1 }}
                                disabled={actionLoading}
                            >
                                Annuler
                            </button>
                            <button
                                onClick={submitBlock}
                                className="btn"
                                style={{ flex: 1, backgroundColor: 'var(--danger)', borderColor: 'var(--danger)', color: 'white' }}
                                disabled={actionLoading || !blockNotes.trim()}
                            >
                                {actionLoading ? <Spinner size="xs" color="white" /> : <Lock size={16} />}
                                <span style={{ marginLeft: '0.5rem' }}>Confirmer le Blocage</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CENTIF Report Modal */}
            {isCentifModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        backgroundColor: 'var(--bg-main)',
                        borderRadius: 'var(--radius-lg)',
                        maxWidth: '850px',
                        width: '100%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                        position: 'relative'
                    }}>
                        <button
                            onClick={() => setIsCentifModalOpen(false)}
                            className="btn-icon"
                            style={{
                                position: 'absolute',
                                top: '1rem',
                                right: '1rem',
                                zIndex: 10,
                                backgroundColor: 'white',
                                borderRadius: '50%',
                                padding: '0.5rem',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                            }}
                        >
                            <X size={20} />
                        </button>
                        <div style={{ padding: '1rem' }}>
                            <CentifReportGenerator
                                alerts={alerts}
                                statistics={statistics}
                                onClose={() => setIsCentifModalOpen(false)}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* AML Settings Modal */}
            {isSettingsModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: 'var(--radius-lg)',
                        padding: '2rem',
                        maxWidth: '600px',
                        width: '100%',
                        maxHeight: '90vh',
                        overflow: 'auto'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Settings size={24} color="var(--primary)" /> Configuration des Seuils AML
                            </h3>
                            <button onClick={closeModal} className="btn-icon"><X size={20} /></button>
                        </div>

                        {/* Info banner */}
                        <div style={{
                            backgroundColor: '#EFF6FF',
                            border: '1px solid #BFDBFE',
                            borderRadius: 'var(--radius-md)',
                            padding: '1rem',
                            marginBottom: '1.5rem'
                        }}>
                            <p style={{ color: '#1E40AF', margin: 0, fontSize: '0.875rem' }}>
                                <strong>Note :</strong> Les seuils définis ici déclenchent automatiquement des alertes AML lors de la création de factures par les vendeurs.
                            </p>
                        </div>

                        {/* Toggle monitoring */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '1rem',
                            backgroundColor: 'var(--bg-light)',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '1.5rem'
                        }}>
                            <div>
                                <p style={{ fontWeight: '600', margin: 0, color: 'var(--text-main)' }}>Surveillance AML</p>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                                    Activer la détection automatique des transactions suspectes
                                </p>
                            </div>
                            <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                                <input
                                    type="checkbox"
                                    checked={settingsForm.aml_monitoring_enabled}
                                    onChange={(e) => setSettingsForm({ ...settingsForm, aml_monitoring_enabled: e.target.checked })}
                                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                                />
                                <span style={{
                                    width: '44px',
                                    height: '24px',
                                    backgroundColor: settingsForm.aml_monitoring_enabled ? 'var(--primary)' : '#D1D5DB',
                                    borderRadius: '9999px',
                                    position: 'relative',
                                    transition: 'background-color 0.2s'
                                }}>
                                    <span style={{
                                        position: 'absolute',
                                        top: '2px',
                                        left: settingsForm.aml_monitoring_enabled ? '22px' : '2px',
                                        width: '20px',
                                        height: '20px',
                                        backgroundColor: 'white',
                                        borderRadius: '50%',
                                        transition: 'left 0.2s',
                                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                                    }} />
                                </span>
                            </label>
                        </div>

                        {/* Threshold inputs */}
                        <div style={{ display: 'grid', gap: '1rem', marginBottom: '1.5rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    Seuil par transaction (FCFA)
                                </label>
                                <input
                                    type="number"
                                    value={settingsForm.single_transaction_threshold}
                                    onChange={(e) => setSettingsForm({ ...settingsForm, single_transaction_threshold: parseInt(e.target.value) || 0 })}
                                    min="0"
                                    step="100000"
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-color)',
                                        fontSize: '1rem'
                                    }}
                                />
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                                    Alerte si une transaction dépasse ce montant
                                </p>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    Seuil journalier (FCFA)
                                </label>
                                <input
                                    type="number"
                                    value={settingsForm.daily_threshold}
                                    onChange={(e) => setSettingsForm({ ...settingsForm, daily_threshold: parseInt(e.target.value) || 0 })}
                                    min="0"
                                    step="100000"
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-color)',
                                        fontSize: '1rem'
                                    }}
                                />
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                                    Alerte si le total journalier d'un vendeur dépasse ce montant
                                </p>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    Seuil hebdomadaire (FCFA)
                                </label>
                                <input
                                    type="number"
                                    value={settingsForm.weekly_threshold}
                                    onChange={(e) => setSettingsForm({ ...settingsForm, weekly_threshold: parseInt(e.target.value) || 0 })}
                                    min="0"
                                    step="1000000"
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-color)',
                                        fontSize: '1rem'
                                    }}
                                />
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                                    Alerte si le total hebdomadaire d'un vendeur dépasse ce montant
                                </p>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--text-main)', fontSize: '0.875rem' }}>
                                    Seuil mensuel (FCFA)
                                </label>
                                <input
                                    type="number"
                                    value={settingsForm.monthly_threshold}
                                    onChange={(e) => setSettingsForm({ ...settingsForm, monthly_threshold: parseInt(e.target.value) || 0 })}
                                    min="0"
                                    step="5000000"
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-color)',
                                        fontSize: '1rem'
                                    }}
                                />
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                                    Alerte si le total mensuel d'un vendeur dépasse ce montant
                                </p>
                            </div>
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                onClick={closeModal}
                                className="btn btn-light"
                                style={{ flex: 1 }}
                                disabled={settingsLoading}
                            >
                                Annuler
                            </button>
                            <button
                                onClick={saveSettings}
                                className="btn btn-primary"
                                style={{ flex: 1 }}
                                disabled={settingsLoading}
                            >
                                {settingsLoading ? <Spinner size="xs" color="white" /> : <Save size={16} />}
                                <span style={{ marginLeft: '0.5rem' }}>Enregistrer</span>
                            </button>
                        </div>
                    </div>
                </div>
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

export default AmlDashboard;
