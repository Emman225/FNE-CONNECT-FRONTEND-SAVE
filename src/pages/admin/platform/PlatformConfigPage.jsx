import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import PageLoader from '../../../components/ui/PageLoader';
import DataTable from '../../../components/ui/DataTable/DataTable';
import { Settings, Save, RotateCcw, Search, Loader2, Trash2, Plus, Edit2, Banknote } from 'lucide-react';
import { useNotifications } from '../../../context/NotificationContext';
import vendorAdminService from '../../../services/vendorAdminService';
import settingsAdminService from '../../../services/settingsAdminService';
import showAlert from '../../../utils/sweetAlert';

// Default stamp duty brackets (used if no settings exist)
const DEFAULT_STAMP_DUTY_BRACKETS = [
    { id: 1, min: 0, max: 5000, duty: 0 },
    { id: 2, min: 5001, max: 50000, duty: 200 },
    { id: 3, min: 50001, max: 100000, duty: 500 },
    { id: 4, min: 100001, max: 500000, duty: 1000 },
    { id: 5, min: 500001, max: 1000000, duty: 2000 },
    { id: 6, min: 1000001, max: null, duty: 5000 } // null = Infinity
];

const PlatformConfigPage = () => {
    const { showSuccess, showError } = useNotifications();

    // Loading states
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchingVendors, setSearchingVendors] = useState(false);

    // Vendors data
    const [vendors, setVendors] = useState([]);
    const [vendorSearch, setVendorSearch] = useState('');
    const [showVendorResults, setShowVendorResults] = useState(false);

    const [config, setConfig] = useState({
        // Commission Settings
        defaultCommissionRate: 3,
        minCommissionAmount: 1000,
        maxCommissionAmount: 1000000,

        // Specific Commissions (vendors with custom rates)
        specificCommissions: [],

        // Tax Settings
        tvaRate: 18,
        applyTvaByDefault: true,
        airsiRate: 1,
        applyAirsiByDefault: true,

        // AML Settings
        amlDailyTransactionLimit: 5000000,
        amlMonthlyTransactionLimit: 50000000,
        amlSuspiciousAmountThreshold: 10000000,
        amlAutoBlockEnabled: false,

        // Document Settings
        quoteValidityDays: 30,
        proformaValidityDays: 45,
        invoicePaymentTermsDays: 30,

        // Platform Settings
        platformName: 'FNE CONNECT',
        supportEmail: 'support@fneconnect.sn',
        supportPhone: '+221 33 123 45 67',
        maintenanceMode: false
    });

    const [newSpecific, setNewSpecific] = useState({ vendorId: '', rate: 0 });
    const [selectedVendor, setSelectedVendor] = useState(null);
    const [addingCommission, setAddingCommission] = useState(false);
    const [deletingCommissionId, setDeletingCommissionId] = useState(null);

    // Stamp duty brackets state
    const [stampDutyBrackets, setStampDutyBrackets] = useState(DEFAULT_STAMP_DUTY_BRACKETS);
    const [newBracket, setNewBracket] = useState({ min: '', max: '', duty: '' });
    const [editingBracketId, setEditingBracketId] = useState(null);
    const [editingBracket, setEditingBracket] = useState({ min: '', max: '', duty: '' });
    const [savingStampDuty, setSavingStampDuty] = useState(false);

    // Load initial data
    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true);

                // Load vendors with custom commission rates
                const vendorsResponse = await vendorAdminService.getAll({ per_page: 500 });
                const vendorsList = vendorsResponse.data || [];
                setVendors(vendorsList);

                // Get the default rate to compare against
                const defaultRate = 0.025; // 2.5% default from migration

                // Find vendors with custom commission rates
                // (rate > 0 and != default rate means it's a custom rate)
                const vendorsWithCustomRates = vendorsList
                    .filter(v => {
                        const rate = parseFloat(v.commission_rate);
                        // Exclude vendors with no rate, zero rate, or the default rate
                        return rate > 0 && Math.abs(rate - defaultRate) > 0.0001;
                    })
                    .map(v => ({
                        id: v.id,
                        vendorId: v.id,
                        vendorName: v.trade_name || v.company_name || v.user?.name || 'N/A',
                        accountNumber: v.account_number,
                        rate: parseFloat(v.commission_rate) * 100 // Convert from decimal to percentage
                    }));

                // Load commission settings
                try {
                    const commissionSettings = await settingsAdminService.getCommissionSettings();
                    setConfig(prev => ({
                        ...prev,
                        defaultCommissionRate: commissionSettings.default_commission_rate || 3,
                        minCommissionAmount: commissionSettings.minimum_commission || 0,
                        maxCommissionAmount: commissionSettings.maximum_commission || 1000000,
                        specificCommissions: vendorsWithCustomRates
                    }));
                } catch {
                    // If settings don't exist, use defaults
                    setConfig(prev => ({
                        ...prev,
                        specificCommissions: vendorsWithCustomRates
                    }));
                }

                // Load stamp duty brackets
                try {
                    const stampDutySettings = await settingsAdminService.getByKey('stamp_duty_brackets');
                    if (stampDutySettings && stampDutySettings.value) {
                        const brackets = typeof stampDutySettings.value === 'string'
                            ? JSON.parse(stampDutySettings.value)
                            : stampDutySettings.value;
                        if (Array.isArray(brackets) && brackets.length > 0) {
                            setStampDutyBrackets(brackets.map((b, idx) => ({ ...b, id: b.id || idx + 1 })));
                        }
                    }
                } catch {
                    // Use default stamp duty brackets
                }

                // Load tax settings (TVA, AIRSI)
                try {
                    const taxSettings = await settingsAdminService.getByKey('tax_settings');
                    if (taxSettings && taxSettings.value) {
                        const settings = typeof taxSettings.value === 'string'
                            ? JSON.parse(taxSettings.value)
                            : taxSettings.value;
                        setConfig(prev => ({
                            ...prev,
                            tvaRate: settings.tva_rate ?? 18,
                            applyTvaByDefault: settings.apply_tva_by_default ?? true,
                            airsiRate: settings.airsi_rate ?? 1,
                            applyAirsiByDefault: settings.apply_airsi_by_default ?? true
                        }));
                    }
                } catch {
                    // Use default tax settings
                }

                // Load AML settings
                try {
                    const amlSettings = await settingsAdminService.getByKey('aml_settings');
                    if (amlSettings && amlSettings.value) {
                        const settings = typeof amlSettings.value === 'string'
                            ? JSON.parse(amlSettings.value)
                            : amlSettings.value;
                        setConfig(prev => ({
                            ...prev,
                            amlDailyTransactionLimit: settings.daily_transaction_limit ?? 5000000,
                            amlMonthlyTransactionLimit: settings.monthly_transaction_limit ?? 50000000,
                            amlSuspiciousAmountThreshold: settings.suspicious_amount_threshold ?? 10000000,
                            amlAutoBlockEnabled: settings.auto_block_enabled ?? false
                        }));
                    }
                } catch {
                    // Use default AML settings
                }
            } catch (err) {
                showError('Erreur lors du chargement de la configuration');
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, []);

    // Search vendors (debounced)
    const searchVendors = useCallback(async (query) => {
        if (!query || query.length < 2) {
            return;
        }
        try {
            setSearchingVendors(true);
            const response = await vendorAdminService.getAll({ search: query, per_page: 10 });
            setVendors(response.data || []);
        } catch (err) {
            // Failed silently - vendors dropdown will be empty
        } finally {
            setSearchingVendors(false);
        }
    }, []);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (vendorSearch && vendorSearch.length >= 2) {
                searchVendors(vendorSearch);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [vendorSearch, searchVendors]);

    // Filtered vendors for dropdown
    const filteredVendors = useMemo(() => {
        if (!vendorSearch) return vendors.slice(0, 10);
        return vendors.filter(v =>
            (v.account_number || '').toLowerCase().includes(vendorSearch.toLowerCase()) ||
            (v.company_name || '').toLowerCase().includes(vendorSearch.toLowerCase()) ||
            (v.trade_name || '').toLowerCase().includes(vendorSearch.toLowerCase()) ||
            (v.user?.name || '').toLowerCase().includes(vendorSearch.toLowerCase())
        ).slice(0, 10);
    }, [vendorSearch, vendors]);

    const handleChange = (field, value) => {
        setConfig(prev => ({ ...prev, [field]: value }));
    };

    const handleAddSpecificCommission = async () => {
        if (!selectedVendor) {
            showError('Veuillez sélectionner un vendeur');
            return;
        }

        if (!newSpecific.rate || newSpecific.rate <= 0) {
            showError('Veuillez saisir un taux de commission valide');
            return;
        }

        const exists = config.specificCommissions.find(sc => sc.vendorId === selectedVendor.id);
        if (exists) {
            showError('Une commission spécifique existe déjà pour ce vendeur.');
            return;
        }

        try {
            setAddingCommission(true);
            // Save to backend (convert percentage to decimal)
            await vendorAdminService.updateSettings(selectedVendor.id, {
                commission_rate: newSpecific.rate / 100
            });

            setConfig(prev => ({
                ...prev,
                specificCommissions: [
                    ...prev.specificCommissions,
                    {
                        id: selectedVendor.id,
                        vendorId: selectedVendor.id,
                        vendorName: selectedVendor.trade_name || selectedVendor.company_name || selectedVendor.user?.name || 'N/A',
                        accountNumber: selectedVendor.account_number,
                        rate: newSpecific.rate
                    }
                ]
            }));
            setNewSpecific({ vendorId: '', rate: 0 });
            setVendorSearch('');
            setSelectedVendor(null);
            showSuccess('Commission spécifique ajoutée');
        } catch (err) {
            // Error handled via showError
            showError('Erreur lors de l\'ajout de la commission');
        } finally {
            setAddingCommission(false);
        }
    };

    const handleRemoveSpecificCommission = async (vendorId) => {
        try {
            setDeletingCommissionId(vendorId);
            // Remove custom commission rate (set to 0 = use default rate)
            await vendorAdminService.updateSettings(vendorId, {
                commission_rate: 0
            });

            setConfig(prev => ({
                ...prev,
                specificCommissions: prev.specificCommissions.filter(sc => sc.vendorId !== vendorId)
            }));
            showSuccess('Commission spécifique supprimée');
        } catch (err) {
            // Error handled via showError
            showError('Erreur lors de la suppression de la commission');
        } finally {
            setDeletingCommissionId(null);
        }
    };

    // Stamp duty bracket handlers
    const handleAddStampDutyBracket = () => {
        const min = parseInt(newBracket.min) || 0;
        const max = newBracket.max === '' || newBracket.max === null ? null : parseInt(newBracket.max);
        const duty = parseInt(newBracket.duty) || 0;

        if (min < 0 || duty < 0) {
            showError('Les valeurs doivent être positives');
            return;
        }

        if (max !== null && max <= min) {
            showError('Le montant maximum doit être supérieur au minimum');
            return;
        }

        const newId = Math.max(...stampDutyBrackets.map(b => b.id), 0) + 1;
        const updatedBrackets = [...stampDutyBrackets, { id: newId, min, max, duty }]
            .sort((a, b) => a.min - b.min);

        setStampDutyBrackets(updatedBrackets);
        setNewBracket({ min: '', max: '', duty: '' });
        // Note: pas de notification ici - les changements seront sauvegardés avec le bouton "Enregistrer"
    };

    const handleEditStampDutyBracket = (bracket) => {
        setEditingBracketId(bracket.id);
        setEditingBracket({
            min: bracket.min.toString(),
            max: bracket.max === null ? '' : bracket.max.toString(),
            duty: bracket.duty.toString()
        });
    };

    const handleSaveEditBracket = () => {
        const min = parseInt(editingBracket.min) || 0;
        const max = editingBracket.max === '' || editingBracket.max === null ? null : parseInt(editingBracket.max);
        const duty = parseInt(editingBracket.duty) || 0;

        if (min < 0 || duty < 0) {
            showError('Les valeurs doivent être positives');
            return;
        }

        if (max !== null && max <= min) {
            showError('Le montant maximum doit être supérieur au minimum');
            return;
        }

        const updatedBrackets = stampDutyBrackets
            .map(b => b.id === editingBracketId ? { ...b, min, max, duty } : b)
            .sort((a, b) => a.min - b.min);

        setStampDutyBrackets(updatedBrackets);
        setEditingBracketId(null);
        setEditingBracket({ min: '', max: '', duty: '' });
        // Note: pas de notification ici - les changements seront sauvegardés avec le bouton "Enregistrer"
    };

    const handleCancelEditBracket = () => {
        setEditingBracketId(null);
        setEditingBracket({ min: '', max: '', duty: '' });
    };

    const handleRemoveStampDutyBracket = async (bracketId) => {
        if (stampDutyBrackets.length <= 1) {
            showError('Vous devez conserver au moins une tranche');
            return;
        }

        const result = await showAlert.confirm(
            'Supprimer la tranche',
            'Êtes-vous sûr de vouloir supprimer cette tranche du droit de timbre ?',
            'Supprimer',
            'Annuler'
        );

        if (result.isConfirmed) {
            setStampDutyBrackets(prev => prev.filter(b => b.id !== bracketId));
        }
    };

    const handleSaveStampDutyBrackets = async () => {
        try {
            setSavingStampDuty(true);
            // Save as JSON setting
            await settingsAdminService.set(
                'stamp_duty_brackets',
                stampDutyBrackets.map(({ id, ...rest }) => rest), // Remove IDs for storage
                'json',
                'fiscal'
            );
            showSuccess('Tranches du droit de timbre enregistrées');
        } catch (err) {
            // Error handled via showError
            showError('Erreur lors de l\'enregistrement des tranches');
        } finally {
            setSavingStampDuty(false);
        }
    };

    const handleResetStampDutyBrackets = async () => {
        const result = await showAlert.confirm(
            'Réinitialiser les tranches',
            'Êtes-vous sûr de vouloir réinitialiser les tranches aux valeurs par défaut ? Cette action ne sera pas sauvegardée automatiquement.',
            'Réinitialiser',
            'Annuler'
        );

        if (result.isConfirmed) {
            setStampDutyBrackets(DEFAULT_STAMP_DUTY_BRACKETS);
        }
    };

    const formatCurrency = (value) => {
        if (value === null || value === undefined) return '∞';
        return new Intl.NumberFormat('fr-FR').format(value) + ' FCFA';
    };

    // Column definitions for DataTable
    const commissionColumns = [
        {
            key: 'vendorName',
            label: 'Vendeur',
            sortable: true,
            render: (row) => (
                <div>
                    <div style={{ fontWeight: '600' }}>{row.vendorName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{row.accountNumber}</div>
                </div>
            )
        },
        {
            key: 'rate',
            label: 'Taux (%)',
            sortable: true,
            width: '120px',
            render: (row) => `${row.rate.toFixed(2)}%`
        }
    ];

    const commissionActions = [
        {
            icon: <Trash2 size={16} />,
            label: 'Supprimer',
            variant: 'danger',
            onClick: (row) => handleRemoveSpecificCommission(row.vendorId)
        }
    ];

    const handleSave = async () => {
        try {
            setSaving(true);

            // Save default commission settings
            await settingsAdminService.updateCommissionSettings({
                default_commission_rate: config.defaultCommissionRate,
                minimum_commission: config.minCommissionAmount,
                maximum_commission: config.maxCommissionAmount
            });

            // Save tax settings (TVA, AIRSI)
            await settingsAdminService.set(
                'tax_settings',
                {
                    tva_rate: config.tvaRate,
                    apply_tva_by_default: config.applyTvaByDefault,
                    airsi_rate: config.airsiRate,
                    apply_airsi_by_default: config.applyAirsiByDefault
                },
                'json',
                'fiscal'
            );

            // Save AML settings
            await settingsAdminService.set(
                'aml_settings',
                {
                    daily_transaction_limit: config.amlDailyTransactionLimit,
                    monthly_transaction_limit: config.amlMonthlyTransactionLimit,
                    suspicious_amount_threshold: config.amlSuspiciousAmountThreshold,
                    auto_block_enabled: config.amlAutoBlockEnabled
                },
                'json',
                'security'
            );

            showSuccess('Configuration enregistrée avec succès !');
        } catch (err) {
            // Error handled via showError
            showError('Erreur lors de l\'enregistrement de la configuration');
        } finally {
            setSaving(false);
        }
    };

    const handleReset = () => {
        // Reset to default values (only local state, not saved to backend)
        setConfig(prev => ({
            ...prev,
            defaultCommissionRate: 3,
            minCommissionAmount: 1000,
            maxCommissionAmount: 1000000,
            tvaRate: 18,
            applyTvaByDefault: true,
            airsiRate: 1,
            applyAirsiByDefault: true,
            amlDailyTransactionLimit: 5000000,
            amlMonthlyTransactionLimit: 50000000,
            amlSuspiciousAmountThreshold: 10000000,
            amlAutoBlockEnabled: false,
            quoteValidityDays: 30,
            proformaValidityDays: 45,
            invoicePaymentTermsDays: 30,
            platformName: 'FNE CONNECT',
            supportEmail: 'support@fneconnect.sn',
            supportPhone: '+221 33 123 45 67',
            maintenanceMode: false
        }));
        showSuccess('Configuration réinitialisée aux valeurs par défaut (non sauvegardée)');
    };

    // Loading state
    if (loading) {
        return <PageLoader message="Chargement de la configuration" />;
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
                        Configuration Plateforme
                    </h1>
                    <p className="text-muted">Gérez les paramètres globaux de la plateforme.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <Button variant="outline" onClick={handleReset}>
                        <RotateCcw size={18} /> Réinitialiser
                    </Button>
                    <Button onClick={handleSave} loading={saving} disabled={saving}>
                        <Save size={18} /> Enregistrer
                    </Button>
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* Commission Settings */}
                <Card style={{ padding: '2rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Paramètres de Commission
                    </h2>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Taux de commission par défaut (%)
                            </label>
                            <input
                                type="number"
                                value={config.defaultCommissionRate}
                                onChange={(e) => handleChange('defaultCommissionRate', parseFloat(e.target.value))}
                                min="0"
                                max="100"
                                step="0.1"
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
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Montant minimum de commission (FCFA)
                            </label>
                            <input
                                type="number"
                                value={config.minCommissionAmount}
                                onChange={(e) => handleChange('minCommissionAmount', parseInt(e.target.value))}
                                min="0"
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
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Montant maximum de commission (FCFA)
                            </label>
                            <input
                                type="number"
                                value={config.maxCommissionAmount}
                                onChange={(e) => handleChange('maxCommissionAmount', parseInt(e.target.value))}
                                min="0"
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
                </Card>

                {/* Specific Vendor Commissions */}
                <Card style={{ padding: '2rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Commissions Spécifiques par Vendeur
                    </h2>

                    <div style={{ background: 'var(--bg-main)', padding: '1.5rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '1rem', alignItems: 'flex-end' }}>
                            <div style={{ position: 'relative' }}>
                                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                    Vendeur (Recherche par N° Compte ou Nom)
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        type="text"
                                        placeholder="Saisir N° Compte ou Nom..."
                                        value={vendorSearch}
                                        onFocus={() => setShowVendorResults(true)}
                                        onChange={(e) => {
                                            setVendorSearch(e.target.value);
                                            setShowVendorResults(true);
                                        }}
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                                            border: '1px solid var(--border-color)',
                                            borderRadius: 'var(--radius-md)',
                                            background: 'white'
                                        }}
                                    />
                                    <Search size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                </div>

                                {showVendorResults && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        right: 0,
                                        backgroundColor: 'white',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)',
                                        marginTop: '4px',
                                        boxShadow: 'var(--shadow-lg)',
                                        zIndex: 10,
                                        maxHeight: '200px',
                                        overflowY: 'auto'
                                    }}>
                                        {searchingVendors ? (
                                            <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                                <Loader2 size={18} className="animate-spin" style={{ display: 'inline-block', marginRight: '0.5rem' }} />
                                                Recherche...
                                            </div>
                                        ) : filteredVendors.length > 0 ? (
                                            filteredVendors.map(v => (
                                                <div
                                                    key={v.id}
                                                    onClick={() => {
                                                        const vendorName = v.trade_name || v.company_name || v.user?.name || 'N/A';
                                                        setSelectedVendor(v);
                                                        setNewSpecific(prev => ({ ...prev, vendorId: v.id }));
                                                        setVendorSearch(`${v.account_number} - ${vendorName}`);
                                                        setShowVendorResults(false);
                                                    }}
                                                    style={{
                                                        padding: '0.75rem 1rem',
                                                        cursor: 'pointer',
                                                        borderBottom: '1px solid var(--border-color)',
                                                        fontSize: '0.9rem'
                                                    }}
                                                    onMouseEnter={(e) => e.target.style.backgroundColor = 'var(--bg-main)'}
                                                    onMouseLeave={(e) => e.target.style.backgroundColor = 'white'}
                                                >
                                                    <div style={{ fontWeight: '600', color: 'var(--primary)' }}>{v.account_number}</div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                                        {v.trade_name || v.company_name || v.user?.name || 'N/A'}
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                                {vendorSearch.length < 2 ? 'Saisir au moins 2 caractères' : 'Aucun vendeur trouvé'}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                    Taux de commission (%)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    value={newSpecific.rate}
                                    onChange={(e) => setNewSpecific(prev => ({ ...prev, rate: parseFloat(e.target.value) }))}
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)'
                                    }}
                                />
                            </div>
                            <Button
                                onClick={handleAddSpecificCommission}
                                style={{ padding: '0.75rem 1.5rem' }}
                                loading={addingCommission}
                                disabled={addingCommission || !selectedVendor}
                            >
                                Ajouter
                            </Button>
                        </div>
                    </div>

                    <DataTable
                        columns={commissionColumns}
                        data={config.specificCommissions}
                        actions={commissionActions}
                        searchPlaceholder="Rechercher un vendeur..."
                        isLoading={deletingCommissionId !== null}
                        compact
                    />
                </Card>

                {/* Tax Settings */}
                <Card style={{ padding: '2rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Paramètres Fiscaux
                    </h2>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Taux TVA (%)
                            </label>
                            <input
                                type="number"
                                value={config.tvaRate}
                                onChange={(e) => handleChange('tvaRate', parseFloat(e.target.value))}
                                min="0"
                                max="100"
                                step="0.1"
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
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                                <input
                                    type="checkbox"
                                    checked={config.applyTvaByDefault}
                                    onChange={(e) => handleChange('applyTvaByDefault', e.target.checked)}
                                    style={{ width: '18px', height: '18px' }}
                                />
                                <div>
                                    <div style={{ fontWeight: '600', fontSize: '0.9375rem' }}>
                                        Appliquer TVA par défaut
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                        TVA activée sur tous les documents
                                    </div>
                                </div>
                            </label>
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Taux AIRSI (%)
                            </label>
                            <input
                                type="number"
                                value={config.airsiRate}
                                onChange={(e) => handleChange('airsiRate', parseFloat(e.target.value))}
                                min="0"
                                max="100"
                                step="0.1"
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
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                                <input
                                    type="checkbox"
                                    checked={config.applyAirsiByDefault}
                                    onChange={(e) => handleChange('applyAirsiByDefault', e.target.checked)}
                                    style={{ width: '18px', height: '18px' }}
                                />
                                <div>
                                    <div style={{ fontWeight: '600', fontSize: '0.9375rem' }}>
                                        Appliquer AIRSI par défaut
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                        AIRSI activée sur tous les documents
                                    </div>
                                </div>
                            </label>
                        </div>
                    </div>
                </Card>

                {/* Stamp Duty Settings */}
                <Card style={{ padding: '2rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <Banknote size={24} style={{ color: 'var(--warning)' }} />
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                                Droit de Timbre (Paiement Espèces)
                            </h2>
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <Button variant="outline" size="sm" onClick={handleResetStampDutyBrackets}>
                                <RotateCcw size={16} /> Réinitialiser
                            </Button>
                            <Button size="sm" onClick={handleSaveStampDutyBrackets} loading={savingStampDuty}>
                                <Save size={16} /> Enregistrer
                            </Button>
                        </div>
                    </div>

                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                        Configurez les tranches du droit de timbre appliqué lors des paiements en espèces.
                        Le droit de timbre est calculé en fonction du montant TTC de la facture.
                    </p>

                    {/* Add new bracket form */}
                    <div style={{ background: 'var(--bg-main)', padding: '1.5rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.9375rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--text-main)' }}>
                            Ajouter une nouvelle tranche
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '1rem', alignItems: 'flex-end' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '500', marginBottom: '0.375rem', color: 'var(--text-secondary)' }}>
                                    Montant minimum (FCFA)
                                </label>
                                <input
                                    type="number"
                                    placeholder="0"
                                    value={newBracket.min}
                                    onChange={(e) => setNewBracket(prev => ({ ...prev, min: e.target.value }))}
                                    style={{
                                        width: '100%',
                                        padding: '0.625rem',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)',
                                        fontSize: '0.875rem'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '500', marginBottom: '0.375rem', color: 'var(--text-secondary)' }}>
                                    Montant maximum (FCFA)
                                </label>
                                <input
                                    type="number"
                                    placeholder="Laisser vide pour ∞"
                                    value={newBracket.max}
                                    onChange={(e) => setNewBracket(prev => ({ ...prev, max: e.target.value }))}
                                    style={{
                                        width: '100%',
                                        padding: '0.625rem',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)',
                                        fontSize: '0.875rem'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '500', marginBottom: '0.375rem', color: 'var(--text-secondary)' }}>
                                    Droit de timbre (FCFA)
                                </label>
                                <input
                                    type="number"
                                    placeholder="0"
                                    value={newBracket.duty}
                                    onChange={(e) => setNewBracket(prev => ({ ...prev, duty: e.target.value }))}
                                    style={{
                                        width: '100%',
                                        padding: '0.625rem',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)',
                                        fontSize: '0.875rem'
                                    }}
                                />
                            </div>
                            <Button onClick={handleAddStampDutyBracket} style={{ padding: '0.625rem 1rem' }}>
                                <Plus size={16} /> Ajouter
                            </Button>
                        </div>
                    </div>

                    {/* Brackets table */}
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: 'var(--bg-main)' }}>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                                        Tranche
                                    </th>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                                        Montant Min
                                    </th>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                                        Montant Max
                                    </th>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                                        Droit de Timbre
                                    </th>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-secondary)', width: '120px' }}>
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {stampDutyBrackets.map((bracket, index) => (
                                    <tr key={bracket.id} style={{ borderTop: '1px solid var(--border-color)' }}>
                                        {editingBracketId === bracket.id ? (
                                            <>
                                                <td style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                                                    #{index + 1}
                                                </td>
                                                <td style={{ padding: '0.5rem 1rem' }}>
                                                    <input
                                                        type="number"
                                                        value={editingBracket.min}
                                                        onChange={(e) => setEditingBracket(prev => ({ ...prev, min: e.target.value }))}
                                                        style={{
                                                            width: '100%',
                                                            padding: '0.375rem 0.5rem',
                                                            border: '1px solid var(--primary)',
                                                            borderRadius: 'var(--radius-sm)',
                                                            fontSize: '0.875rem'
                                                        }}
                                                    />
                                                </td>
                                                <td style={{ padding: '0.5rem 1rem' }}>
                                                    <input
                                                        type="number"
                                                        placeholder="∞"
                                                        value={editingBracket.max}
                                                        onChange={(e) => setEditingBracket(prev => ({ ...prev, max: e.target.value }))}
                                                        style={{
                                                            width: '100%',
                                                            padding: '0.375rem 0.5rem',
                                                            border: '1px solid var(--primary)',
                                                            borderRadius: 'var(--radius-sm)',
                                                            fontSize: '0.875rem'
                                                        }}
                                                    />
                                                </td>
                                                <td style={{ padding: '0.5rem 1rem', textAlign: 'right' }}>
                                                    <input
                                                        type="number"
                                                        value={editingBracket.duty}
                                                        onChange={(e) => setEditingBracket(prev => ({ ...prev, duty: e.target.value }))}
                                                        style={{
                                                            width: '100px',
                                                            padding: '0.375rem 0.5rem',
                                                            border: '1px solid var(--primary)',
                                                            borderRadius: 'var(--radius-sm)',
                                                            fontSize: '0.875rem',
                                                            textAlign: 'right'
                                                        }}
                                                    />
                                                </td>
                                                <td style={{ padding: '0.5rem 1rem', textAlign: 'right' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                                        <button
                                                            onClick={handleSaveEditBracket}
                                                            style={{
                                                                padding: '0.25rem 0.5rem',
                                                                background: 'var(--success)',
                                                                color: 'white',
                                                                border: 'none',
                                                                borderRadius: 'var(--radius-sm)',
                                                                cursor: 'pointer',
                                                                fontSize: '0.75rem'
                                                            }}
                                                        >
                                                            OK
                                                        </button>
                                                        <button
                                                            onClick={handleCancelEditBracket}
                                                            style={{
                                                                padding: '0.25rem 0.5rem',
                                                                background: 'var(--bg-main)',
                                                                color: 'var(--text-secondary)',
                                                                border: '1px solid var(--border-color)',
                                                                borderRadius: 'var(--radius-sm)',
                                                                cursor: 'pointer',
                                                                fontSize: '0.75rem'
                                                            }}
                                                        >
                                                            Annuler
                                                        </button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--text-main)', fontWeight: '500' }}>
                                                    Tranche {index + 1}
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                                                    {formatCurrency(bracket.min)}
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                                                    {formatCurrency(bracket.max)}
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--warning)', fontWeight: '600', textAlign: 'right' }}>
                                                    {formatCurrency(bracket.duty)}
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                                        <button
                                                            onClick={() => handleEditStampDutyBracket(bracket)}
                                                            className="btn-icon"
                                                            title="Modifier"
                                                            style={{ color: 'var(--primary)' }}
                                                        >
                                                            <Edit2 size={16} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleRemoveStampDutyBracket(bracket.id)}
                                                            className="btn-icon"
                                                            title="Supprimer"
                                                            style={{ color: 'var(--danger)' }}
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--warning-lighter, #fef3c7)', borderRadius: 'var(--radius-md)', fontSize: '0.8125rem', color: 'var(--warning-dark, #92400e)' }}>
                        <strong>Note:</strong> Le droit de timbre s'applique uniquement lorsque le mode de paiement sélectionné est "Espèces".
                        Après modification, cliquez sur "Enregistrer" pour sauvegarder les changements.
                    </div>
                </Card>

                {/* AML Settings */}
                <Card style={{ padding: '2rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: 'var(--text-main)' }}>
                        Paramètres AML (Anti-Blanchiment)
                    </h2>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Limite quotidienne (FCFA)
                            </label>
                            <input
                                type="number"
                                value={config.amlDailyTransactionLimit}
                                onChange={(e) => handleChange('amlDailyTransactionLimit', parseInt(e.target.value))}
                                min="0"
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
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Limite mensuelle (FCFA)
                            </label>
                            <input
                                type="number"
                                value={config.amlMonthlyTransactionLimit}
                                onChange={(e) => handleChange('amlMonthlyTransactionLimit', parseInt(e.target.value))}
                                min="0"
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
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
                                Seuil suspect (FCFA)
                            </label>
                            <input
                                type="number"
                                value={config.amlSuspiciousAmountThreshold}
                                onChange={(e) => handleChange('amlSuspiciousAmountThreshold', parseInt(e.target.value))}
                                min="0"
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
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                                <input
                                    type="checkbox"
                                    checked={config.amlAutoBlockEnabled}
                                    onChange={(e) => handleChange('amlAutoBlockEnabled', e.target.checked)}
                                    style={{ width: '18px', height: '18px' }}
                                />
                                <div>
                                    <div style={{ fontWeight: '600', fontSize: '0.9375rem' }}>
                                        Blocage automatique
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                        Bloquer automatiquement les comptes suspects
                                    </div>
                                </div>
                            </label>
                        </div>
                    </div>
                </Card>

            </div>
        </div>
    );
};

export default PlatformConfigPage;
