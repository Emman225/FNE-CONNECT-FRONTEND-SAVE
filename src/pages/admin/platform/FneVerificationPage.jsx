import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import StatusBadge from '../../../app/shared/features/documents/StatusBadge';
import DataTable from '../../../components/ui/DataTable/DataTable';
import showAlert from '../../../utils/sweetAlert';
import { useNotifications } from '../../../context/NotificationContext';
import FneUploadModal from '../../../app/shared/features/invoices/FneUploadModal';
import InvoiceDetailsModal from './InvoiceDetailsModal';
import { Eye, CheckCircle, XCircle, Mail, Upload, AlertCircle, RefreshCw, FileText, Info, FileSearch, Loader2 } from 'lucide-react';
import Spinner from '../../../components/ui/Spinner';
import { formatCurrency } from '../../../utils/financialUtils';
import invoiceService from '../../../services/invoiceService';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const FneVerificationPage = () => {
    const navigate = useNavigate();
    const { showSuccess, showError } = useNotifications();

    // State
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
    const [actionLoading, setActionLoading] = useState({});

    // Fetch invoices pending FNE verification
    const fetchRequests = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // Get invoices pending FNE verification
            const invoices = await invoiceService.getPendingVerification();

            // Transform for display
            const transformedRequests = invoices.map(invoice => {
                // Mapper le statut selon l'état de la facture - utiliser le statut réel
                let displayStatus = invoice.status;

                // Mapper les statuts spéciaux
                if (invoice.status === 'fne_sent') {
                    displayStatus = 'fne_sent'; // Facture FNE Envoyée
                } else if (invoice.status === 'fne_received') {
                    displayStatus = 'fne_received'; // FNE Reçu
                } else if (invoice.status === 'certified') {
                    displayStatus = 'certified'; // Facture certifiée
                } else if (invoice.status === 'rejected') {
                    displayStatus = 'rejected';
                } else if (invoice.status === 'certification_failed') {
                    displayStatus = 'certification_failed';
                } else if (invoice.status === 'certifying') {
                    displayStatus = 'certifying';
                } else if (invoice.status === 'paid_verifying' || invoice.status === 'pending_verification') {
                    displayStatus = 'paid_verifying'; // Payé - En vérification
                }

                return {
                    id: invoice.id,
                    number: invoice.invoice_number,
                    vendor: invoice.vendor?.company_name || 'N/A',
                    vendorId: invoice.vendor_id,
                    client: invoice.client?.name || invoice.client_name || 'N/A',
                    amount: parseFloat(invoice.total_ttc) || 0,
                    netToPay: parseFloat(invoice.total_ttc) || 0,
                    status: displayStatus,
                    type: invoice.type,
                    date: invoice.issue_date ? format(new Date(invoice.issue_date), 'dd/MM/yyyy', { locale: fr }) : (invoice.created_at ? format(new Date(invoice.created_at), 'dd/MM/yyyy', { locale: fr }) : 'N/A'),
                    fneNumber: invoice.fne_reference || invoice.fne_number,
                    fneQrCode: invoice.fne_qr_code,
                    _original: invoice
                };
            });

            setRequests(transformedRequests);
        } catch (err) {
            console.error('Failed to fetch FNE verification requests:', err);
            setError(err.message || 'Impossible de charger les demandes de vérification FNE');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const handleOpenUpload = (invoice) => {
        setSelectedInvoice(invoice);
        setIsUploadModalOpen(true);
    };

    const handleOpenDetails = (invoice) => {
        setSelectedInvoiceId(invoice.id);
        setIsDetailsModalOpen(true);
    };

    const handleValidate = async (id) => {
        const result = await showAlert.confirm(
            "Validation FNE",
            "Valider cette facture ? Elle sera certifiée et vous pourrez envoyer le bon de livraison au client.",
            "Valider"
        );

        if (result.isConfirmed) {
            setActionLoading(prev => ({ ...prev, [id]: 'validate' }));

            // Show loading modal during the API call
            showAlert.loading("Certification en cours", "Veuillez patienter pendant la certification FNE...");

            try {
                await invoiceService.verifyAndCertify(id, 'approve', undefined, true);
                setRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'certified' } : r));

                await showAlert.success("Facture validée", "La facture a été certifiée. Vous allez être redirigé pour envoyer le document au client.");

                // Navigate to preview and auto-send exact preview PDF by email
                navigate(`/admin/dashboard/invoices/${id}?autoSend=true`);
            } catch (err) {
                await showAlert.error("Erreur", err.message || "Erreur lors de la validation");
            } finally {
                setActionLoading(prev => ({ ...prev, [id]: null }));
            }
        }
    };

    const handleReject = async (id) => {
        const result = await showAlert.prompt(
            "Motif du rejet",
            "Veuillez indiquer la raison du rejet de cette facture :",
            "Ex: Coordonnées bancaires incorrectes..."
        );

        if (result.isConfirmed && result.value) {
            setActionLoading(prev => ({ ...prev, [id]: 'reject' }));

            // Show loading modal
            showAlert.loading("Rejet en cours", "Veuillez patienter...");

            try {
                await invoiceService.verifyAndCertify(id, 'reject', result.value);
                setRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'rejected' } : r));

                await showAlert.success("Facture rejetée", "Le vendeur a été notifié du rejet.");
            } catch (err) {
                await showAlert.error("Erreur", err.message || "Erreur lors du rejet");
            } finally {
                setActionLoading(prev => ({ ...prev, [id]: null }));
            }
        }
    };

    const handleRetryCertification = async (id) => {
        setActionLoading(prev => ({ ...prev, [id]: 'retry' }));

        showAlert.loading("Relance en cours", "Veuillez patienter pendant la relance de certification...");

        try {
            await invoiceService.retryCertification(id);
            await fetchRequests();
            await showAlert.success("Certification relancée", "La certification FNE a été relancée avec succès.");
        } catch (err) {
            await showAlert.error("Erreur", err.message || "Erreur lors de la relance de certification");
        } finally {
            setActionLoading(prev => ({ ...prev, [id]: null }));
        }
    };

    const handleResendEmail = (invoice) => {
        navigate(`/admin/dashboard/invoices/${invoice.id}?share=true`);
    };

    const filteredRequests = filterStatus === 'all'
        ? requests
        : filterStatus === 'verifying'
            ? requests.filter(req => req.status === 'paid_verifying' || req.status === 'certifying')
            : filterStatus === 'transmitted'
                ? requests.filter(req => isCertifiedStatus(req.status))
                : filterStatus === 'rejected'
                    ? requests.filter(req => req.status === 'rejected' || req.status === 'certification_failed')
                    : requests.filter(req => req.status === filterStatus);

    const columns = [
        {
            key: 'number',
            label: 'Facture / Vendeur',
            sortable: true,
            render: (row) => (
                <div>
                    <div style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.number}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{row.vendor}</div>
                </div>
            )
        },
        {
            key: 'client',
            label: 'Client / Date',
            sortable: true,
            render: (row) => (
                <div>
                    <div style={{ color: 'var(--text-main)', fontSize: '0.9rem' }}>{row.client}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.date}</div>
                </div>
            )
        },
        {
            key: 'amount',
            label: 'Montant',
            sortable: true,
            render: (row) => <div style={{ fontWeight: '600' }}>{formatCurrency(row.amount)}</div>
        },
        {
            key: 'fneNumber',
            label: 'N° FNE',
            render: (row) => row.fneNumber ? (
                <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--success)' }}>
                    {row.fneNumber}
                </span>
            ) : (
                <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>En attente</span>
            )
        },
        {
            key: 'status',
            label: 'Statut',
            sortable: true,
            render: (row) => {
                // Labels personnalisés pour les statuts certifiés
                let customLabel;
                if (['fne_generated', 'fne_sent', 'certified'].includes(row.status)) {
                    customLabel = 'Facture Certifiée';
                } else if (row.status === 'fne_received') {
                    customLabel = 'FNE Reçu';
                }
                return <StatusBadge status={row.status} label={customLabel} />;
            }
        }
    ];

    // Statuts indiquant qu'une facture est validée/certifiée (ne doit plus afficher les boutons valider/rejeter)
    const isCertifiedStatus = (status) => {
        return ['fne_generated', 'fne_sent', 'fne_received', 'certified'].includes(status);
    };

    const getRowActions = (row) => {
        // Si la facture est déjà certifiée/validée, afficher les actions post-validation
        if (isCertifiedStatus(row.status)) {
            return [
                {
                    icon: <FileSearch size={18} />,
                    label: 'Voir détails & documents',
                    onClick: (row) => handleOpenDetails(row),
                    variant: 'info'
                },
                {
                    icon: <Eye size={18} />,
                    label: 'Voir facture complète',
                    onClick: (row) => navigate(`/admin/dashboard/invoices/${row.id}`)
                },
                {
                    icon: <Mail size={18} />,
                    label: 'Renvoyer par mail',
                    onClick: (row) => handleResendEmail(row)
                },
                {
                    icon: <Upload size={18} />,
                    label: 'Téléverser Facture FNE',
                    onClick: (row) => handleOpenUpload(row),
                    variant: 'primary'
                }
            ];
        }
        // Sinon, afficher les boutons de validation/rejet
        return [
            {
                icon: <FileSearch size={18} />,
                label: 'Voir détails & documents',
                onClick: (row) => handleOpenDetails(row),
                variant: 'info'
            },
            {
                icon: <Eye size={18} />,
                label: 'Voir facture complète',
                onClick: (row) => navigate(`/admin/dashboard/invoices/${row.id}`)
            },
            {
                icon: <CheckCircle size={18} />,
                label: 'Valider',
                onClick: (row) => handleValidate(row.id),
                variant: 'success'
            },
            {
                icon: <XCircle size={18} />,
                label: 'Rejeter',
                onClick: (row) => handleReject(row.id),
                variant: 'danger'
            }
        ];
    };

    // Statistics
    const stats = {
        total: requests.length,
        verifying: requests.filter(r => r.status === 'paid_verifying' || r.status === 'certifying').length,
        generated: requests.filter(r => isCertifiedStatus(r.status)).length,
        rejected: requests.filter(r => r.status === 'rejected' || r.status === 'certification_failed').length,
        totalAmount: requests.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0)
    };

    // Loading state
    if (loading && requests.length === 0) {
        return <PageLoader message="Chargement des demandes de vérification FNE" />;
    }

    // Error state
    if (error && requests.length === 0) {
        return (
            <div className="fade-in">
                <div style={{ marginBottom: '2.5rem' }}>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>
                        Vérification FNE
                    </h1>
                    <p className="text-muted">Vérifiez les informations des factures payées avant la génération FNE officielle.</p>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchRequests()}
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
        <div className="fade-in">
            <div style={{ marginBottom: '2.5rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>
                    Vérification FNE
                </h1>
                <p className="text-muted">Vérifiez les informations des factures payées avant la génération FNE officielle.</p>
            </div>

            {/* Info Banner - FNE Simulation */}
            <div style={{
                backgroundColor: '#FEF3C7',
                border: '1px solid #F59E0B',
                borderRadius: 'var(--radius-lg)',
                padding: '1rem 1.5rem',
                marginBottom: '2rem',
                display: 'flex',
                alignItems: 'start',
                gap: '1rem'
            }}>
                <Info size={24} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: '600', color: '#92400E', marginBottom: '0.5rem' }}>
                        Mode Simulation FNE
                    </p>
                    <p style={{ fontSize: '0.875rem', color: '#B45309', lineHeight: '1.6' }}>
                        La connexion à l'API officielle FNE (Facture Normalisée Électronique) n'est pas encore configurée.
                        Les validations sont simulées pour les tests. Une fois l'intégration terminée, les factures seront
                        automatiquement certifiées par le système FNE officiel.
                    </p>
                </div>
            </div>

            {/* Stats Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1.5rem',
                marginBottom: '2rem'
            }}>
                <Card style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--primary-lighter)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <FileText size={24} color="var(--primary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Total Demandes
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {stats.total}
                            </h3>
                        </div>
                    </div>
                </Card>
                <Card style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--warning-light)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <FileText size={24} color="var(--warning)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                En vérification
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--warning)' }}>
                                {stats.verifying}
                            </h3>
                        </div>
                    </div>
                </Card>
                <Card style={{ padding: '1.25rem' }}>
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
                                FNE Générées
                            </p>
                            <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--success)' }}>
                                {stats.generated}
                            </h3>
                        </div>
                    </div>
                </Card>
                <Card style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            padding: '0.75rem',
                            backgroundColor: 'var(--secondary-lighter)',
                            borderRadius: 'var(--radius-lg)'
                        }}>
                            <FileText size={24} color="var(--secondary)" />
                        </div>
                        <div>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                Montant Total
                            </p>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)' }}>
                                {formatCurrency(stats.totalAmount)}
                            </h3>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Filters Toolbar */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                <button
                    onClick={() => setFilterStatus('all')}
                    className={`btn ${filterStatus === 'all' ? 'btn-primary' : 'btn-light'}`}
                    style={{ borderRadius: '2rem', padding: '0.5rem 1.25rem', backgroundColor: filterStatus === 'all' ? 'var(--primary)' : 'white' }}
                >
                    Toutes
                </button>
                <button
                    onClick={() => setFilterStatus('verifying')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'verifying' ? 'var(--primary-lighter)' : 'white',
                        color: filterStatus === 'verifying' ? 'var(--primary)' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)'
                    }}
                >
                    Vérification
                </button>
                <button
                    onClick={() => setFilterStatus('transmitted')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'transmitted' ? 'var(--success-light)' : 'white',
                        color: filterStatus === 'transmitted' ? 'var(--success)' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)'
                    }}
                >
                    FNE Transmise
                </button>
                <button
                    onClick={() => setFilterStatus('rejected')}
                    className={`btn`}
                    style={{
                        borderRadius: '2rem',
                        padding: '0.5rem 1.25rem',
                        backgroundColor: filterStatus === 'rejected' ? 'var(--danger-light, #FEE2E2)' : 'white',
                        color: filterStatus === 'rejected' ? 'var(--danger, #DC2626)' : 'var(--text-muted)',
                        border: '1px solid var(--border-color)'
                    }}
                >
                    Rejetée ({stats.rejected})
                </button>
            </div>

            <Card style={{ padding: '0px', overflow: 'hidden' }}>
                <DataTable
                    columns={columns}
                    data={filteredRequests}
                    searchPlaceholder="Rechercher une facture ou un vendeur..."
                    renderRowActions={(row) => {
                        const isRowLoading = !!actionLoading[row.id];
                        return (
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                {isRowLoading ? (
                                    <Spinner size="sm" />
                                ) : (
                                    getRowActions(row).map((action, idx) => (
                                        <button
                                            key={idx}
                                            className="btn-icon"
                                            title={action.label}
                                            disabled={isRowLoading}
                                            style={{
                                                color: action.variant === 'success' ? 'var(--success)'
                                                    : action.variant === 'danger' ? 'var(--danger)'
                                                    : action.variant === 'primary' ? 'var(--primary)'
                                                    : action.variant === 'info' ? '#3B82F6'
                                                    : 'var(--text-secondary)',
                                                opacity: isRowLoading ? 0.5 : 1,
                                                cursor: isRowLoading ? 'not-allowed' : 'pointer'
                                            }}
                                            onClick={() => action.onClick(row)}
                                        >
                                            {action.icon}
                                        </button>
                                    ))
                                )}
                            </div>
                        );
                    }}
                />
            </Card>

            <FneUploadModal
                isOpen={isUploadModalOpen}
                onClose={() => setIsUploadModalOpen(false)}
                invoice={selectedInvoice}
            />

            <InvoiceDetailsModal
                isOpen={isDetailsModalOpen}
                onClose={() => {
                    setIsDetailsModalOpen(false);
                    setSelectedInvoiceId(null);
                }}
                invoiceId={selectedInvoiceId}
                onValidate={handleValidate}
                onReject={handleReject}
            />
        </div>
    );
};

export default FneVerificationPage;
