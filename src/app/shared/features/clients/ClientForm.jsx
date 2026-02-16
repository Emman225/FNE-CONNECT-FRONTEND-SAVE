import React, { useState, useEffect, useRef, useCallback } from 'react';
import Card from '../../../../components/ui/Card';
import Spinner from '../../../../components/ui/Spinner';
import { UserPlus, Save, Building, User, Globe, Landmark, Store, Search, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDashboardPath } from '../../../../hooks/useDashboardPath';
import showAlert from '../../../../utils/sweetAlert';
import clientService from '../../../../services/clientService';
import vendorAdminService from '../../../../services/vendorAdminService';

// Constants mirroring those in invoice.types.ts
const BillingType = {
    B2B: 'B2B', // Business to Business
    B2C: 'B2C', // Business to Consumer
    B2F: 'B2F', // Business to Foreign
    B2G: 'B2G'  // Business to Government
};

const BILLING_TYPE_LABELS = {
    [BillingType.B2B]: 'Entreprise (B2B)',
    [BillingType.B2C]: 'Consommateur final (B2C)',
    [BillingType.B2F]: 'Client international (B2F)',
    [BillingType.B2G]: 'État & collectivités (B2G)'
};

const CURRENCY_OPTIONS = [
    { value: 'XOF', label: 'XOF - Franc CFA', description: 'Afrique de l\'Ouest' },
    { value: 'XAF', label: 'XAF - Franc CFA', description: 'Afrique Centrale' },
    { value: 'EUR', label: 'EUR - Euro', description: 'Europe' },
    { value: 'USD', label: 'USD - Dollar américain', description: 'États-Unis' },
    { value: 'GBP', label: 'GBP - Livre sterling', description: 'Royaume-Uni' },
    { value: 'GNF', label: 'GNF - Franc guinéen', description: 'Guinée' },
    { value: 'NGN', label: 'NGN - Naira', description: 'Nigeria' }
];

const TAX_REGIME_OPTIONS = [
    { value: 'entreprenant', label: "Le régime de l'entreprenant" },
    { value: 'microentreprise', label: 'Le régime des microentreprises' },
    { value: 'particulier', label: 'Particulier' },
    { value: 'reel_simplifie', label: "Le régime réel simplifié d'imposition" },
    { value: 'reel_normal', label: "Le régime réel normal d'imposition" }
];

const ClientForm = ({ clientId, isViewOnly = false, onSuccess, onCancel }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { basePath } = useDashboardPath();
    const isEditMode = !!clientId;

    // Check if we're on admin route
    const isAdminRoute = location.pathname.startsWith('/admin');

    // State mirroring InvoiceForm structure for client info
    const [formData, setFormData] = useState({
        billingType: BillingType.B2B,
        vendorId: '', // For admin only
        clientInfo: {
            clientName: '',
            phone: '',
            email: '',
            ncc: '',
            currency: 'XOF',
            exchangeRate: 1,
            additionalNotes: '',
            address: '',
            taxRegime: ''
        }
    });
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Vendors state (for admin only)
    const [vendors, setVendors] = useState([]);
    const [loadingVendors, setLoadingVendors] = useState(false);

    // Client search/selection state (like InvoiceForm)
    const [clientSearch, setClientSearch] = useState('');
    const [clients, setClients] = useState([]);
    const [showClientDropdown, setShowClientDropdown] = useState(false);
    const [isLoadingClients, setIsLoadingClients] = useState(false);
    const [selectedClient, setSelectedClient] = useState(null);
    const [isNewClient, setIsNewClient] = useState(!isEditMode);
    const [editingClientId, setEditingClientId] = useState(clientId || null);

    const clientDropdownRef = useRef(null);
    const searchTimeoutRef = useRef(null);

    // Click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (clientDropdownRef.current && !clientDropdownRef.current.contains(event.target)) {
                setShowClientDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Load initial clients
    useEffect(() => {
        const loadInitialClients = async () => {
            try {
                const response = await clientService.getAll({ per_page: 10 });
                setClients(response.data || []);
            } catch (err) {
                // Silently fail
            }
        };
        if (!isViewOnly) {
            loadInitialClients();
        }
    }, [isViewOnly]);

    // Debounced client search
    const searchClients = useCallback((query) => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }
        if (!query || query.length < 2) {
            return;
        }
        searchTimeoutRef.current = setTimeout(async () => {
            setIsLoadingClients(true);
            try {
                const results = await clientService.search(query);
                setClients(results);
            } catch (err) {
                // Silently fail
            } finally {
                setIsLoadingClients(false);
            }
        }, 300);
    }, []);

    useEffect(() => {
        searchClients(clientSearch);
    }, [clientSearch, searchClients]);

    // Load vendors for admin route
    useEffect(() => {
        const loadVendors = async () => {
            if (!isAdminRoute) return;

            setLoadingVendors(true);
            try {
                const response = await vendorAdminService.getAll({ status: 'active', per_page: 100 });
                setVendors(response.data || []);
            } catch (err) {
                // Silently fail - vendors dropdown will be empty
            } finally {
                setLoadingVendors(false);
            }
        };

        loadVendors();
    }, [isAdminRoute]);

    useEffect(() => {
        const fetchClient = async () => {
            if (!clientId) return;

            try {
                setLoading(true);
                setLoadError(null);
                const client = await clientService.getById(clientId);

                // Map backend type to billing type
                let billingType = BillingType.B2C;
                if (client.type === 'entreprise' || client.type === 'B2B') {
                    billingType = BillingType.B2B;
                } else if (client.type === 'B2F' || client.country !== 'CI') {
                    billingType = BillingType.B2F;
                } else if (client.type === 'B2G') {
                    billingType = BillingType.B2G;
                }

                setFormData({
                    billingType,
                    vendorId: client.vendor_id || '',
                    clientInfo: {
                        clientName: client.name || client.company_name || `${client.first_name || ''} ${client.last_name || ''}`.trim(),
                        phone: client.phone || '',
                        email: client.email || '',
                        ncc: client.ncc || '',
                        currency: client.currency || 'XOF',
                        exchangeRate: 1,
                        additionalNotes: client.notes || '',
                        address: client.address || '',
                        taxRegime: client.tax_regime || ''
                    }
                });
                setSelectedClient(client);
                setIsNewClient(false);
                setEditingClientId(clientId);
            } catch (err) {
                setLoadError(err.message || 'Impossible de charger les données du client');
            } finally {
                setLoading(false);
            }
        };

        fetchClient();
    }, [clientId]);

    // Handle selecting an existing client from the dropdown
    const handleClientSelect = (client) => {
        setSelectedClient(client);
        setIsNewClient(false);
        setEditingClientId(client.id);
        setShowClientDropdown(false);
        setClientSearch('');

        // Map backend type to billing type
        let billingType = BillingType.B2C;
        if (client.type === 'entreprise' || client.type === 'B2B') {
            billingType = BillingType.B2B;
        } else if (client.type === 'B2F' || client.country !== 'CI') {
            billingType = BillingType.B2F;
        } else if (client.type === 'B2G') {
            billingType = BillingType.B2G;
        }

        setFormData({
            billingType,
            vendorId: client.vendor_id || '',
            clientInfo: {
                clientName: client.name || client.company_name || `${client.first_name || ''} ${client.last_name || ''}`.trim(),
                phone: client.phone || '',
                email: client.email || '',
                ncc: client.ncc || '',
                currency: client.currency || 'XOF',
                exchangeRate: 1,
                additionalNotes: client.notes || '',
                address: client.address || '',
                taxRegime: client.tax_regime || ''
            }
        });
    };

    // Handle "Nouveau client" button
    const handleNewClient = () => {
        setSelectedClient(null);
        setIsNewClient(true);
        setEditingClientId(null);
        setClientSearch('');
        setFormData({
            billingType: BillingType.B2B,
            vendorId: formData.vendorId,
            clientInfo: {
                clientName: '',
                phone: '',
                email: '',
                ncc: '',
                currency: 'XOF',
                exchangeRate: 1,
                additionalNotes: '',
                address: '',
                taxRegime: ''
            }
        });
    };

    const handleBillingTypeChange = (type) => {
        if (isViewOnly) return;
        setFormData(prev => ({
            ...prev,
            billingType: type,
            clientInfo: {
                ...prev.clientInfo,
                ncc: type === BillingType.B2B ? prev.clientInfo.ncc : '',
                currency: type === BillingType.B2F ? prev.clientInfo.currency : 'XOF',
                exchangeRate: type === BillingType.B2F ? prev.clientInfo.exchangeRate : 1
            }
        }));
    };

    const handleClientInfoChange = (field, value) => {
        if (isViewOnly) return;
        setFormData(prev => ({
            ...prev,
            clientInfo: {
                ...prev.clientInfo,
                [field]: value
            }
        }));
    };

    const getBillingTypeIcon = (type) => {
        switch (type) {
            case BillingType.B2B: return <Building size={20} />;
            case BillingType.B2C: return <User size={20} />;
            case BillingType.B2F: return <Globe size={20} />;
            case BillingType.B2G: return <Landmark size={20} />;
            default: return <Building size={20} />;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isViewOnly || submitting) return;

        const isUpdating = !!editingClientId;

        // Validate vendor selection for admin (only when creating new)
        if (isAdminRoute && !isUpdating && !formData.vendorId) {
            await showAlert.error('Erreur', 'Veuillez sélectionner un vendeur');
            return;
        }

        setSubmitting(true);
        try {
            // Map billing type to backend type
            const isEntreprise = formData.billingType === BillingType.B2B || formData.billingType === BillingType.B2G;

            // Prepare data for API
            const apiData = {
                type: isEntreprise ? 'entreprise' : 'particulier',
                phone: formData.clientInfo.phone,
                email: formData.clientInfo.email || undefined,
                address: formData.clientInfo.address || undefined,
                ncc: formData.clientInfo.ncc || undefined,
                tax_regime: formData.clientInfo.taxRegime || undefined,
                currency: formData.clientInfo.currency || 'XOF',
                notes: formData.clientInfo.additionalNotes || undefined,
            };

            // Add vendor_id for admin route
            if (isAdminRoute && formData.vendorId) {
                apiData.vendor_id = formData.vendorId;
            }

            // Set name fields based on type
            if (isEntreprise) {
                apiData.company_name = formData.clientInfo.clientName;
            } else {
                // For particulier, try to split name into first_name and last_name
                const nameParts = formData.clientInfo.clientName.trim().split(' ');
                apiData.first_name = nameParts[0] || '';
                apiData.last_name = nameParts.slice(1).join(' ') || '';
            }

            let result;
            if (isUpdating) {
                result = await clientService.update(editingClientId, apiData);
            } else {
                result = await clientService.create(apiData);
            }

            await showAlert.success(
                isUpdating ? 'Client Modifié' : 'Client Ajouté',
                isUpdating ? 'Les informations du client ont été mises à jour.' : 'Le nouveau client a été enregistré avec succès.'
            );

            if (onSuccess) {
                onSuccess(result);
            } else {
                navigate(`${basePath}/clients`);
            }
        } catch (err) {
            // Handle validation errors with specific field messages
            let errorMessage = err.message || 'Impossible de sauvegarder le client';

            // Check if there are specific field errors from the API
            if (err.errors) {
                const errorMessages = [];
                if (err.errors.phone) {
                    errorMessages.push(err.errors.phone[0] || 'Téléphone invalide');
                }
                if (err.errors.email) {
                    errorMessages.push(err.errors.email[0] || 'Email invalide');
                }
                if (errorMessages.length > 0) {
                    errorMessage = errorMessages.join('\n');
                }
            }

            await showAlert.error('Erreur de validation', errorMessage);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <Card style={{ padding: '2rem', textAlign: 'center' }}>
                <Spinner size="lg" color="primary" />
                <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Chargement des données du client...</p>
            </Card>
        );
    }

    if (loadError) {
        return (
            <Card style={{ padding: '2rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--danger)', marginBottom: '1rem' }}>{loadError}</p>
                <button className="btn btn-light" onClick={onCancel}>Fermer</button>
            </Card>
        );
    }

    return (
        <Card style={{ padding: '2rem' }}>
            <form onSubmit={handleSubmit}>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '2rem', fontWeight: '700', color: 'var(--text-main)' }}>
                    {isViewOnly ? 'Détails du Client' : (editingClientId ? 'Modifier le Client' : 'Nouveau Client')}
                </h3>

                {/* SECTION: VENDEUR (Admin only) */}
                {isAdminRoute && !editingClientId && (
                    <div style={{ marginBottom: '2rem' }}>
                        <label style={{ fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', display: 'block', color: 'var(--text-secondary)' }}>
                            <Store size={16} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                            Vendeur <span style={{ color: 'red' }}>*</span>
                        </label>
                        <select
                            value={formData.vendorId}
                            onChange={(e) => setFormData(prev => ({ ...prev, vendorId: e.target.value }))}
                            disabled={isViewOnly || loadingVendors}
                            style={{
                                width: '100%',
                                padding: '0.75rem',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white',
                                fontSize: '0.95rem'
                            }}
                            required
                        >
                            <option value="">
                                {loadingVendors ? 'Chargement des vendeurs...' : 'Sélectionner un vendeur'}
                            </option>
                            {vendors.map(vendor => (
                                <option key={vendor.id} value={vendor.id}>
                                    {vendor.company_name} ({vendor.user?.email || vendor.account_number})
                                </option>
                            ))}
                        </select>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                            Le client sera associé au vendeur sélectionné
                        </div>
                    </div>
                )}

                {/* SECTION: TYPE DE FACTURATION */}
                <div style={{ marginBottom: '2rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', display: 'block', color: 'var(--text-secondary)' }}>
                        Type de Client <span style={{ color: 'red' }}>*</span>
                    </label>
                    <select
                        value={formData.billingType}
                        onChange={(e) => handleBillingTypeChange(e.target.value)}
                        disabled={isViewOnly}
                        style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white',
                            fontSize: '0.95rem'
                        }}
                        required
                    >
                        {Object.entries(BILLING_TYPE_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {getBillingTypeIcon(formData.billingType)}
                        {BILLING_TYPE_LABELS[formData.billingType]}
                    </div>
                </div>

                {/* SECTION: INFORMATIONS CLIENT */}
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
                        <div style={{ color: 'var(--primary)' }}>
                            {getBillingTypeIcon(formData.billingType)}
                        </div>
                        <div>
                            <h4 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>Informations client</h4>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>Sélectionnez un client existant ou créez-en un nouveau</p>
                        </div>
                    </div>

                    {!isViewOnly && (
                        <div style={{ marginBottom: '1.5rem' }}>

                            {/* Selected Client Badge */}
                            {selectedClient && !isNewClient && (
                                <div style={{
                                    marginTop: '0.75rem',
                                    padding: '0.75rem 1rem',
                                    background: '#eff6ff',
                                    border: '1px solid #3b82f6',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between'
                                }}>
                                    <div>
                                        <span style={{ fontWeight: 600, color: '#1e40af' }}>
                                            Client sélectionné :
                                        </span>
                                        <span style={{ marginLeft: '0.5rem', color: '#1e293b' }}>
                                            {selectedClient.name || selectedClient.company_name}
                                        </span>
                                        {selectedClient.ncc && (
                                            <span style={{ marginLeft: '1rem', fontSize: '0.85rem', color: '#059669' }}>
                                                NCC: {selectedClient.ncc}
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedClient(null);
                                            setEditingClientId(null);
                                            setIsNewClient(true);
                                            setFormData(prev => ({
                                                ...prev,
                                                clientInfo: {
                                                    clientName: '',
                                                    phone: '',
                                                    email: '',
                                                    ncc: '',
                                                    currency: 'XOF',
                                                    exchangeRate: 1,
                                                    additionalNotes: '',
                                                    address: '',
                                                    taxRegime: ''
                                                }
                                            }));
                                        }}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#6b7280',
                                            cursor: 'pointer',
                                            padding: '0.25rem'
                                        }}
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            )}

                        </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '1.5rem' }}>
                        {/* NCC (uniquement pour B2B) */}
                        {formData.billingType === BillingType.B2B && (
                            <>
                                <div style={{ gridColumn: 'span 1' }}>
                                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                        NCC du client <span style={{ color: 'red' }}>*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.clientInfo.ncc || ''}
                                        onChange={(e) => handleClientInfoChange('ncc', e.target.value)}
                                        disabled={isViewOnly}
                                        placeholder="Numéro de Compte Contribuable"
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem',
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                        }}
                                        required
                                    />
                                </div>
                                <div style={{ gridColumn: 'span 1' }}>
                                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                        Régime fiscal <span style={{ color: 'red' }}>*</span>
                                    </label>
                                    <select
                                        value={formData.clientInfo.taxRegime || ''}
                                        onChange={(e) => handleClientInfoChange('taxRegime', e.target.value)}
                                        disabled={isViewOnly}
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem',
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                        }}
                                        required
                                    >
                                        <option value="">Sélectionner</option>
                                        {TAX_REGIME_OPTIONS.map(option => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </>
                        )}

                        {/* Nom du client */}
                        <div style={{ gridColumn: 'span 1' }}>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                Nom de la société / du client <span style={{ color: 'red' }}>*</span>
                            </label>
                            <input
                                type="text"
                                value={formData.clientInfo.clientName}
                                onChange={(e) => handleClientInfoChange('clientName', e.target.value)}
                                disabled={isViewOnly}
                                placeholder="Nom complet"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                }}
                                required
                            />
                        </div>

                        {/* Téléphone */}
                        <div style={{ gridColumn: 'span 1' }}>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                Téléphone {formData.billingType === BillingType.B2B && <span style={{ color: 'red' }}>*</span>}
                            </label>
                            <input
                                type="tel"
                                value={formData.clientInfo.phone || ''}
                                onChange={(e) => handleClientInfoChange('phone', e.target.value)}
                                disabled={isViewOnly}
                                placeholder="+225..."
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                }}
                                required={formData.billingType === BillingType.B2B}
                            />
                        </div>

                        {/* Email */}
                        <div style={{ gridColumn: 'span 1' }}>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                Email {formData.billingType === BillingType.B2B && <span style={{ color: 'red' }}>*</span>}
                            </label>
                            <input
                                type="email"
                                value={formData.clientInfo.email || ''}
                                onChange={(e) => handleClientInfoChange('email', e.target.value)}
                                disabled={isViewOnly}
                                placeholder="email@example.com"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                }}
                                required={formData.billingType === BillingType.B2B}
                            />
                        </div>

                        {/* Adresse */}
                        <div style={{ gridColumn: 'span 1' }}>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                Adresse / Localisation
                            </label>
                            <input
                                type="text"
                                value={formData.clientInfo.address || ''}
                                onChange={(e) => handleClientInfoChange('address', e.target.value)}
                                disabled={isViewOnly}
                                placeholder="Commune, Quartier..."
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                }}
                            />
                        </div>

                        {/* Devise (uniquement pour B2F) */}
                        {formData.billingType === BillingType.B2F && (
                            <>
                                <div style={{ gridColumn: 'span 1' }}>
                                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                        Devise <span style={{ color: 'red' }}>*</span>
                                    </label>
                                    <select
                                        value={formData.clientInfo.currency || 'XOF'}
                                        onChange={(e) => handleClientInfoChange('currency', e.target.value)}
                                        disabled={isViewOnly}
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem',
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                        }}
                                        required
                                    >
                                        {CURRENCY_OPTIONS.map(option => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div style={{ gridColumn: 'span 1' }}>
                                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                        Taux de change <span style={{ color: 'red' }}>*</span>
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={formData.clientInfo.exchangeRate || 1}
                                        onChange={(e) => handleClientInfoChange('exchangeRate', parseFloat(e.target.value))}
                                        disabled={isViewOnly}
                                        placeholder="1.00"
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem',
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white'
                                        }}
                                        required
                                    />
                                </div>
                            </>
                        )}

                        {/* Autres mentions */}
                        <div style={{ gridColumn: 'span 2' }}>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                Autres mentions
                            </label>
                            <textarea
                                value={formData.clientInfo.additionalNotes || ''}
                                onChange={(e) => handleClientInfoChange('additionalNotes', e.target.value)}
                                disabled={isViewOnly}
                                placeholder="Informations complémentaires..."
                                rows={3}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: isViewOnly ? 'var(--bg-main)' : 'white',
                                    resize: 'vertical'
                                }}
                            />
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                    <button
                        type="button"
                        className="btn btn-light"
                        onClick={() => onCancel ? onCancel() : navigate(`${basePath}/clients`)}
                        style={{ border: '1px solid var(--border-color)' }}
                        disabled={submitting}
                    >
                        {isViewOnly ? 'Fermer' : 'Annuler'}
                    </button>
                    {!isViewOnly && (
                        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {submitting ? (
                                <>
                                    <Spinner size="sm" color="white" /> Enregistrement...
                                </>
                            ) : (
                                <>
                                    <Save size={18} /> {editingClientId ? 'Enregistrer les modifications' : 'Enregistrer le client'}
                                </>
                            )}
                        </button>
                    )}
                </div>
            </form>
        </Card>
    );
};

export default ClientForm;
