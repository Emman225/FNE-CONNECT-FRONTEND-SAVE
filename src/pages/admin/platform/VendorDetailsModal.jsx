import React, { useState, useEffect } from 'react';
import {
    X,
    User,
    Building2,
    Phone,
    Mail,
    MapPin,
    FileText,
    Download,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    AlertCircle,
    CreditCard,
    Smartphone,
    Globe,
    Hash,
    Calendar,
    Shield,
    Briefcase,
    ExternalLink
} from 'lucide-react';
import Spinner from '../../../components/ui/Spinner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import vendorAdminService from '../../../services/vendorAdminService';
import { formatCurrency } from '../../../utils/financialUtils';

const VendorDetailsModal = ({ isOpen, onClose, vendorId }) => {
    const [vendor, setVendor] = useState(null);
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('info');

    useEffect(() => {
        if (isOpen && vendorId) {
            fetchVendorDetails();
        }
    }, [isOpen, vendorId]);

    const fetchVendorDetails = async () => {
        try {
            setLoading(true);
            setError(null);

            const [vendorData, docsData] = await Promise.all([
                vendorAdminService.getById(vendorId),
                vendorAdminService.getDocuments(vendorId)
            ]);

            setVendor(vendorData);
            setDocuments(docsData || []);
        } catch (err) {
            console.error('Failed to fetch vendor details:', err);
            setError(err.message || 'Impossible de charger les détails du vendeur');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = (document) => {
        if (document.file_url) {
            window.open(document.file_url, '_blank');
        }
    };

    const handlePreview = (document) => {
        if (document.file_url) {
            window.open(document.file_url, '_blank');
        }
    };

    const getStatusBadge = (status) => {
        const styles = {
            active: { bg: '#D1FAE5', color: '#065F46', label: 'Actif' },
            pending: { bg: '#FEF3C7', color: '#92400E', label: 'En attente' },
            suspended: { bg: '#FEE2E2', color: '#991B1B', label: 'Suspendu' },
            blocked: { bg: '#FEE2E2', color: '#991B1B', label: 'Bloqué' }
        };
        const style = styles[status] || styles.pending;
        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: '600',
                backgroundColor: style.bg,
                color: style.color,
                textTransform: 'uppercase'
            }}>
                {style.label}
            </span>
        );
    };

    const getKycStatusBadge = (status) => {
        const styles = {
            approved: { bg: '#D1FAE5', color: '#065F46', label: 'Approuvé', icon: CheckCircle },
            pending: { bg: '#FEF3C7', color: '#92400E', label: 'En attente', icon: Clock },
            incomplete: { bg: '#FEF3C7', color: '#92400E', label: 'Incomplet', icon: AlertCircle },
            rejected: { bg: '#FEE2E2', color: '#991B1B', label: 'Rejeté', icon: XCircle }
        };
        const style = styles[status] || styles.pending;
        const Icon = style.icon;
        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: '600',
                backgroundColor: style.bg,
                color: style.color,
                textTransform: 'uppercase'
            }}>
                <Icon size={14} />
                {style.label}
            </span>
        );
    };

    const getDocStatusBadge = (status) => {
        const styles = {
            approved: { bg: '#D1FAE5', color: '#065F46', label: 'Approuvé' },
            pending: { bg: '#FEF3C7', color: '#92400E', label: 'En attente' },
            rejected: { bg: '#FEE2E2', color: '#991B1B', label: 'Rejeté' }
        };
        const style = styles[status] || styles.pending;
        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.125rem 0.5rem',
                borderRadius: '9999px',
                fontSize: '0.7rem',
                fontWeight: '600',
                backgroundColor: style.bg,
                color: style.color,
                textTransform: 'uppercase'
            }}>
                {style.label}
            </span>
        );
    };

    const getVendorTypeLabel = (type) => {
        const types = {
            'B2B': 'Vente à entreprise (B2B)',
            'B2C': 'Vente à particulier (B2C)',
            'B2F': 'Vente à l\'international (B2F)',
            'B2G': 'Vente à institution gouvernementale (B2G)'
        };
        return types[type] || type;
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        try {
            return format(new Date(date), 'dd MMM yyyy à HH:mm', { locale: fr });
        } catch {
            return date;
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return 'N/A';
        const sizes = ['Octets', 'Ko', 'Mo', 'Go'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return Math.round(bytes / Math.pow(1024, i)) + ' ' + sizes[i];
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: '1rem'
        }}>
            <div style={{
                backgroundColor: 'var(--bg-main)',
                borderRadius: 'var(--radius-lg)',
                width: '100%',
                maxWidth: '900px',
                maxHeight: '90vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '1.5rem',
                    borderBottom: '1px solid var(--border-color)',
                    backgroundColor: 'var(--primary)',
                    color: 'white'
                }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700' }}>
                            Détails du Vendeur
                        </h2>
                        {vendor && (
                            <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.875rem' }}>
                                {vendor.account_number} - {vendor.company_name}
                            </p>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            color: 'white'
                        }}
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div style={{
                    display: 'flex',
                    borderBottom: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-secondary)'
                }}>
                    {[
                        { id: 'info', label: 'Informations', icon: User },
                        { id: 'company', label: 'Entreprise', icon: Building2 },
                        { id: 'banking', label: 'Bancaire', icon: CreditCard },
                        { id: 'documents', label: `Documents (${documents.length})`, icon: FileText }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                flex: 1,
                                padding: '1rem',
                                border: 'none',
                                background: activeTab === tab.id ? 'var(--bg-main)' : 'transparent',
                                borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.5rem',
                                color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-secondary)',
                                fontWeight: activeTab === tab.id ? '600' : '400',
                                fontSize: '0.875rem',
                                transition: 'all 0.2s'
                            }}
                        >
                            <tab.icon size={18} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div style={{
                    flex: 1,
                    overflow: 'auto',
                    padding: '1.5rem'
                }}>
                    {loading ? (
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
                            <div style={{ textAlign: 'center' }}>
                                <Spinner size="lg" color="primary" />
                                <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Chargement des détails...</p>
                            </div>
                        </div>
                    ) : error ? (
                        <div style={{ textAlign: 'center', padding: '2rem' }}>
                            <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                            <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur</h3>
                            <p style={{ color: 'var(--text-muted)' }}>{error}</p>
                        </div>
                    ) : vendor && (
                        <>
                            {/* Tab: Informations */}
                            {activeTab === 'info' && (
                                <div>
                                    {/* Status Cards */}
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Statut du compte
                                            </p>
                                            {getStatusBadge(vendor.status)}
                                        </div>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Statut KYC
                                            </p>
                                            {getKycStatusBadge(vendor.kyc_status)}
                                        </div>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Solde disponible
                                            </p>
                                            <p style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--success)', margin: 0 }}>
                                                {formatCurrency(vendor.balance || 0)}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Account Number */}
                                    <div style={{
                                        padding: '1.25rem',
                                        background: 'linear-gradient(135deg, var(--primary) 0%, #00956A 100%)',
                                        borderRadius: 'var(--radius-md)',
                                        marginBottom: '1.5rem',
                                        textAlign: 'center'
                                    }}>
                                        <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.8)', marginBottom: '0.25rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '1px' }}>
                                            Numéro de Compte
                                        </p>
                                        <p style={{
                                            fontSize: '1.5rem',
                                            fontWeight: '800',
                                            color: '#ffffff',
                                            margin: 0,
                                            fontFamily: 'monospace',
                                            letterSpacing: '2px'
                                        }}>
                                            {vendor.account_number}
                                        </p>
                                    </div>

                                    {/* User Info */}
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <User size={18} /> Informations de l'utilisateur
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={User} label="Nom complet" value={vendor.user?.name} />
                                        <InfoItem icon={Mail} label="Email" value={vendor.user?.email} />
                                        <InfoItem icon={Phone} label="Téléphone" value={vendor.user?.phone} />
                                        <InfoItem icon={Calendar} label="Inscrit le" value={formatDate(vendor.created_at)} />
                                    </div>

                                    {/* Contact Person */}
                                    {(vendor.contact_name || vendor.contact_phone) && (
                                        <>
                                            <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <Briefcase size={18} /> Personne de contact
                                            </h4>
                                            <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                                gap: '1rem',
                                                marginBottom: '1.5rem'
                                            }}>
                                                <InfoItem icon={User} label="Nom" value={vendor.contact_name} />
                                                <InfoItem icon={Briefcase} label="Fonction" value={vendor.contact_function} />
                                                <InfoItem icon={Phone} label="Téléphone" value={vendor.contact_phone} />
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}

                            {/* Tab: Entreprise */}
                            {activeTab === 'company' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Building2 size={18} /> Informations de l'entreprise
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Building2} label="Raison sociale" value={vendor.company_name} />
                                        <InfoItem icon={Building2} label="Nom commercial" value={vendor.trade_name} />
                                        <InfoItem icon={Hash} label="NCC" value={vendor.ncc} />
                                        <InfoItem icon={FileText} label="RCCM" value={vendor.rccm} />
                                        <InfoItem icon={Briefcase} label="Type de vendeur" value={getVendorTypeLabel(vendor.vendor_type)} />
                                        <InfoItem icon={Briefcase} label="Type d'activité" value={vendor.activity_type} />
                                        <InfoItem icon={Globe} label="Site web" value={vendor.website} isLink />
                                    </div>

                                    {vendor.activity_description && (
                                        <div style={{ marginBottom: '1.5rem' }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                                Description de l'activité
                                            </p>
                                            <p style={{
                                                padding: '1rem',
                                                backgroundColor: 'var(--bg-secondary)',
                                                borderRadius: 'var(--radius-md)',
                                                fontSize: '0.875rem',
                                                color: 'var(--text-main)',
                                                margin: 0
                                            }}>
                                                {vendor.activity_description}
                                            </p>
                                        </div>
                                    )}

                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <MapPin size={18} /> Adresse
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={MapPin} label="Adresse" value={vendor.address} fullWidth />
                                        <InfoItem icon={MapPin} label="Ville" value={vendor.city} />
                                        <InfoItem icon={MapPin} label="Code postal" value={vendor.postal_code} />
                                        <InfoItem icon={Globe} label="Pays" value={vendor.country || 'Côte d\'Ivoire'} />
                                    </div>

                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Phone size={18} /> Contact professionnel
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem'
                                    }}>
                                        <InfoItem icon={Phone} label="Téléphone professionnel" value={vendor.business_phone} />
                                        <InfoItem icon={Mail} label="Email professionnel" value={vendor.business_email} />
                                    </div>
                                </div>
                            )}

                            {/* Tab: Bancaire */}
                            {activeTab === 'banking' && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <CreditCard size={18} /> Informations bancaires
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Building2} label="Nom de la banque" value={vendor.bank_name} />
                                        <InfoItem icon={Hash} label="Numéro de compte" value={vendor.bank_account_number} />
                                        <InfoItem icon={Hash} label="IBAN" value={vendor.bank_iban} />
                                    </div>

                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Smartphone size={18} /> Mobile Money
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem',
                                        marginBottom: '1.5rem'
                                    }}>
                                        <InfoItem icon={Smartphone} label="Opérateur" value={vendor.mobile_money_provider} />
                                        <InfoItem icon={Phone} label="Numéro Mobile Money" value={vendor.mobile_money_number} />
                                    </div>

                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Shield size={18} /> Configuration FNE
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                        gap: '1rem'
                                    }}>
                                        <InfoItem icon={Hash} label="Commission (%)" value={vendor.commission_rate ? `${(vendor.commission_rate * 100).toFixed(2)}%` : '2.50%'} />
                                        <InfoItem
                                            icon={Shield}
                                            label="API FNE validée"
                                            value={vendor.fne_api_validated ? 'Oui' : 'Non'}
                                        />
                                        {vendor.fne_api_validated_at && (
                                            <InfoItem icon={Calendar} label="Validée le" value={formatDate(vendor.fne_api_validated_at)} />
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tab: Documents */}
                            {activeTab === 'documents' && (
                                <div>
                                    {documents.length === 0 ? (
                                        <div style={{ textAlign: 'center', padding: '3rem' }}>
                                            <FileText size={48} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
                                            <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Aucun document</h3>
                                            <p style={{ color: 'var(--text-muted)' }}>Ce vendeur n'a pas encore uploadé de documents KYC.</p>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {documents.map(doc => (
                                                <div
                                                    key={doc.id}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        padding: '1rem',
                                                        backgroundColor: 'var(--bg-secondary)',
                                                        borderRadius: 'var(--radius-md)',
                                                        border: '1px solid var(--border-color)'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
                                                        <div style={{
                                                            width: '48px',
                                                            height: '48px',
                                                            borderRadius: 'var(--radius-md)',
                                                            backgroundColor: 'var(--primary-light)',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center'
                                                        }}>
                                                            <FileText size={24} style={{ color: 'var(--primary)' }} />
                                                        </div>
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                                                                <span style={{ fontWeight: '600', color: 'var(--text-main)' }}>
                                                                    {doc.document_type_label || doc.document_type}
                                                                </span>
                                                                {getDocStatusBadge(doc.status)}
                                                            </div>
                                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>
                                                                {doc.original_name || 'Document'}
                                                            </p>
                                                            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
                                                                {formatFileSize(doc.file_size)} • Uploadé le {formatDate(doc.created_at)}
                                                            </p>
                                                            {doc.rejection_reason && (
                                                                <p style={{
                                                                    fontSize: '0.75rem',
                                                                    color: 'var(--danger)',
                                                                    margin: '0.5rem 0 0',
                                                                    padding: '0.5rem',
                                                                    backgroundColor: '#FEE2E2',
                                                                    borderRadius: 'var(--radius-sm)'
                                                                }}>
                                                                    Motif: {doc.rejection_reason}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                        <button
                                                            onClick={() => handlePreview(doc)}
                                                            style={{
                                                                padding: '0.5rem',
                                                                border: '1px solid var(--border-color)',
                                                                borderRadius: 'var(--radius-sm)',
                                                                backgroundColor: 'var(--bg-main)',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                color: 'var(--text-secondary)'
                                                            }}
                                                            title="Voir le document"
                                                        >
                                                            <Eye size={18} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDownload(doc)}
                                                            style={{
                                                                padding: '0.5rem',
                                                                border: '1px solid var(--primary)',
                                                                borderRadius: 'var(--radius-sm)',
                                                                backgroundColor: 'var(--primary)',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                color: 'white'
                                                            }}
                                                            title="Télécharger"
                                                        >
                                                            <Download size={18} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div style={{
                    padding: '1rem 1.5rem',
                    borderTop: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '1rem',
                    backgroundColor: 'var(--bg-secondary)'
                }}>
                    <button
                        onClick={onClose}
                        className="btn btn-light"
                        style={{ border: '1px solid var(--border-color)' }}
                    >
                        Fermer
                    </button>
                </div>
            </div>
        </div>
    );
};

// Info Item Component
const InfoItem = ({ icon: Icon, label, value, isLink, fullWidth }) => (
    <div style={{
        padding: '0.75rem',
        backgroundColor: 'var(--bg-secondary)',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-color)',
        gridColumn: fullWidth ? '1 / -1' : 'auto'
    }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Icon size={14} style={{ color: 'var(--text-muted)' }} />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                {label}
            </span>
        </div>
        {isLink && value ? (
            <a
                href={value.startsWith('http') ? value : `https://${value}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                    fontSize: '0.875rem',
                    color: 'var(--primary)',
                    fontWeight: '500',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                }}
            >
                {value} <ExternalLink size={12} />
            </a>
        ) : (
            <span style={{ fontSize: '0.875rem', color: value ? 'var(--text-main)' : 'var(--text-muted)', fontWeight: '500' }}>
                {value || 'Non renseigné'}
            </span>
        )}
    </div>
);

export default VendorDetailsModal;
