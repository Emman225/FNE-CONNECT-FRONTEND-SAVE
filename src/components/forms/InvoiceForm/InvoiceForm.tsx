import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    FaFileInvoice, FaBuilding, FaUser, FaGlobe, FaLandmark,
    FaCreditCard, FaMoneyBillWave, FaPlus, FaTrash, FaCheck,
    FaTimes, FaCalculator, FaInfoCircle, FaSave, FaPaperclip,
    FaUpload, FaSearch, FaUserPlus
} from 'react-icons/fa';
import clientService, { Client } from '../../../services/clientService';
import {
    DocumentType,
    BillingType,
    PaymentMethod,
    UnitOfMeasure,
    TaxRateCode,
    TaxRegime,
    ServiceType,
    type InvoiceFormData,
    type LineItem,
    type AdditionalTax,
    type TotalTax,
    type InvoiceFormProps,
    DOCUMENT_TYPE_LABELS,
    BILLING_TYPE_LABELS,
    PAYMENT_METHOD_LABELS,
    UNIT_OF_MEASURE_LABELS,
    TAX_RATE_OPTIONS,
    CURRENCY_OPTIONS,
    TAX_REGIME_OPTIONS,
    SERVICE_TYPE_OPTIONS
} from '../../../types/invoice.types';
import {
    useInvoiceCalculations,
    calculateLineItemTotal,
    formatCurrency,
    createEmptyLineItem,
    createEmptyAdditionalTax,
    createEmptyTotalTax
} from '../../../hooks/useInvoiceCalculations';
import { useStampDutyBrackets } from '../../../hooks/useStampDutyBrackets';
import { useVendorCommission } from '../../../hooks/useVendorCommission';
import { useTaxSettings } from '../../../hooks/useTaxSettings';
import InvoiceCommissionModal from '../../modals/InvoiceCommissionModal';
import './InvoiceForm.css';

const InvoiceForm: React.FC<InvoiceFormProps> = ({
    invoiceId,
    initialData,
    onSubmit,
    onCancel,
    onSaveDraft,
    isLoading = false,
    readonly = false,
    watermarkText,
    submitLabel,
    headerTitle,
    skipCommission = false
}) => {
    const isEditMode = !!invoiceId;
    const [isCommissionModalOpen, setIsCommissionModalOpen] = useState(false);
    const [pendingFormData, setPendingFormData] = useState<InvoiceFormData | null>(null);
    const [fileErrors, setFileErrors] = useState<{ purchaseOrderFile?: string; deliveryNoteFile?: string }>({});
    const [formErrors, setFormErrors] = useState<{ serviceType?: string; taxRegime?: string }>({});

    // Client selector state
    const [clients, setClients] = useState<Client[]>([]);
    const [clientSearch, setClientSearch] = useState('');
    const [isLoadingClients, setIsLoadingClients] = useState(false);
    const [showClientDropdown, setShowClientDropdown] = useState(false);
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [isNewClient, setIsNewClient] = useState(false);
    const clientDropdownRef = useRef<HTMLDivElement>(null);

    // Load stamp duty brackets from API
    const { brackets: stampDutyBrackets } = useStampDutyBrackets();

    // Load vendor's commission rate from API
    const { commissionRate } = useVendorCommission();

    // Load tax settings (AIRSI rate) from admin config
    const { settings: taxSettings } = useTaxSettings();

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (clientDropdownRef.current && !clientDropdownRef.current.contains(event.target as Node)) {
                setShowClientDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // ==================== ÉTAT DU FORMULAIRE ====================

    // Style pour le watermark
    const watermarkStyle: React.CSSProperties = {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(-45deg)',
        fontSize: '8rem',
        fontWeight: '900',
        color: 'rgba(0, 0, 0, 0.05)',
        pointerEvents: 'none',
        zIndex: 0,
        whiteSpace: 'nowrap',
        userSelect: 'none'
    };

    // Construit les totalTaxes initiales avec l'entrée AIRSI auto si nécessaire
    const buildInitialTotalTaxes = (data?: Partial<InvoiceFormData>) => {
        const baseTaxes = (data?.totalTaxes || []).filter((t: any) => !t._isAirsi);
        const airsiRate = data?.clientInfo?.airsiRate;
        if (airsiRate && airsiRate > 0) {
            return [...baseTaxes, { id: 'airsi-auto', name: 'AIRSI', percent: airsiRate, amount: 0, _isAirsi: true } as any];
        }
        return baseTaxes;
    };

    const [formData, setFormData] = useState<InvoiceFormData>({
        documentType: initialData?.documentType || DocumentType.INVOICE,
        billingType: initialData?.billingType || BillingType.B2B,
        paymentMethod: initialData?.paymentMethod || PaymentMethod.BANK_TRANSFER,
        hasRNE: initialData?.hasRNE || false,
        rneNumber: initialData?.rneNumber || '',

        clientInfo: {
            clientName: initialData?.clientInfo?.clientName || '',
            phone: initialData?.clientInfo?.phone || '',
            email: initialData?.clientInfo?.email || '',
            additionalNotes: initialData?.clientInfo?.additionalNotes || '',
            footerText: initialData?.clientInfo?.footerText || '',
            ncc: initialData?.clientInfo?.ncc || '',
            currency: initialData?.clientInfo?.currency || 'XOF',
            exchangeRate: initialData?.clientInfo?.exchangeRate || 1
        },

        lineItems: initialData?.lineItems || [createEmptyLineItem() as LineItem],
        additionalTaxes: initialData?.additionalTaxes || [],
        globalDiscount: initialData?.globalDiscount || { percent: 0, amount: 0 },
        totalTaxes: buildInitialTotalTaxes(initialData),
        purchaseOrderFile: initialData?.purchaseOrderFile,
        deliveryNoteFile: initialData?.deliveryNoteFile,
        acompte: initialData?.acompte || 0,

        totals: initialData?.totals || {
            subtotalHT: 0,
            totalDiscount: 0,
            totalAfterDiscount: 0,
            totalTaxAmount: 0,
            totalAdditionalTaxes: 0,
            totalTTCTaxes: 0,
            stampDuty: 0,
            totalTTC: 0,
            netAPayer: 0,
            taxSummary: []
        }
    });

    // Synchroniser le formulaire quand initialData change (mode édition : données chargées async)
    useEffect(() => {
        if (initialData && Object.keys(initialData).length > 1) {
            setFormData({
                documentType: initialData.documentType || DocumentType.INVOICE,
                billingType: initialData.billingType || BillingType.B2B,
                paymentMethod: initialData.paymentMethod || PaymentMethod.BANK_TRANSFER,
                hasRNE: initialData.hasRNE || false,
                rneNumber: initialData.rneNumber || '',
                clientInfo: {
                    clientName: initialData.clientInfo?.clientName || '',
                    phone: initialData.clientInfo?.phone || '',
                    email: initialData.clientInfo?.email || '',
                    address: initialData.clientInfo?.address || '',
                    additionalNotes: initialData.clientInfo?.additionalNotes || '',
                    footerText: initialData.clientInfo?.footerText || '',
                    ncc: initialData.clientInfo?.ncc || '',
                    serviceType: initialData.clientInfo?.serviceType,
                    taxRegime: initialData.clientInfo?.taxRegime,
                    airsiRate: initialData.clientInfo?.airsiRate,
                    currency: initialData.clientInfo?.currency || 'XOF',
                    exchangeRate: initialData.clientInfo?.exchangeRate || 1
                },
                lineItems: initialData.lineItems || [createEmptyLineItem() as LineItem],
                additionalTaxes: initialData.additionalTaxes || [],
                globalDiscount: initialData.globalDiscount || { percent: 0, amount: 0 },
                totalTaxes: buildInitialTotalTaxes(initialData),
                purchaseOrderFile: initialData.purchaseOrderFile,
                deliveryNoteFile: initialData.deliveryNoteFile,
                acompte: initialData.acompte || 0,
                totals: initialData.totals || {
                    subtotalHT: 0,
                    totalDiscount: 0,
                    totalAfterDiscount: 0,
                    totalTaxAmount: 0,
                    totalAdditionalTaxes: 0,
                    totalTTCTaxes: 0,
                    stampDuty: 0,
                    totalTTC: 0,
                    netAPayer: 0,
                    taxSummary: []
                }
            });
        }
    }, [initialData]);

    // Calculs automatiques (avec tranches du droit de timbre dynamiques)
    const calculatedTotals = useInvoiceCalculations(
        formData.lineItems,
        formData.additionalTaxes,
        formData.globalDiscount,
        formData.totalTaxes,
        formData.acompte,
        formData.paymentMethod,
        stampDutyBrackets
    );

    // Mettre à jour les totaux calculés
    useEffect(() => {
        setFormData(prev => ({
            ...prev,
            totals: calculatedTotals
        }));
    }, [calculatedTotals]);

    // Synchroniser l'AIRSI du client info vers les taxes sur total TTC
    useEffect(() => {
        const airsiRate = formData.clientInfo.airsiRate;
        const AIRSI_TAX_NAME = 'AIRSI';

        setFormData(prev => {
            const existingAirsiIndex = prev.totalTaxes.findIndex(t => t.name === AIRSI_TAX_NAME && (t as any)._isAirsi);
            const hasTax = existingAirsiIndex !== -1;

            if (airsiRate && airsiRate > 0) {
                if (hasTax) {
                    // Mettre à jour le taux existant
                    if (prev.totalTaxes[existingAirsiIndex].percent === airsiRate) return prev;
                    return {
                        ...prev,
                        totalTaxes: prev.totalTaxes.map((tax, i) =>
                            i === existingAirsiIndex ? { ...tax, percent: airsiRate } : tax
                        )
                    };
                } else {
                    // Ajouter une nouvelle entrée AIRSI
                    return {
                        ...prev,
                        totalTaxes: [
                            ...prev.totalTaxes,
                            { id: 'airsi-auto', name: AIRSI_TAX_NAME, percent: airsiRate, amount: 0, _isAirsi: true } as any
                        ]
                    };
                }
            } else {
                // Supprimer l'AIRSI automatique si le taux est vide/0
                if (!hasTax) return prev;
                return {
                    ...prev,
                    totalTaxes: prev.totalTaxes.filter((_, i) => i !== existingAirsiIndex)
                };
            }
        });
    }, [formData.clientInfo.airsiRate]);

    // Fetch clients on search
    const searchClients = useCallback(async (query: string) => {
        if (query.length < 2) {
            setClients([]);
            return;
        }
        setIsLoadingClients(true);
        try {
            const results = await clientService.search(query);
            // Ensure results is an array
            setClients(Array.isArray(results) ? results : []);
        } catch (error) {
            setClients([]);
        } finally {
            setIsLoadingClients(false);
        }
    }, []);

    // Debounced client search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (clientSearch) {
                searchClients(clientSearch);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [clientSearch, searchClients]);

    // Load initial clients
    useEffect(() => {
        const loadInitialClients = async () => {
            try {
                const response = await clientService.getAll({ per_page: 10 });
                // Handle paginated response - data contains the array of clients
                const clientsData = response?.data;
                if (Array.isArray(clientsData)) {
                    setClients(clientsData);
                } else {
                    setClients([]);
                }
            } catch (error) {
                setClients([]);
            }
        };
        loadInitialClients();
    }, []);

    // Handle client selection
    const handleClientSelect = (client: Client) => {
        setSelectedClient(client);
        setIsNewClient(false);
        setShowClientDropdown(false);
        setClientSearch('');

        // Auto-fill client info
        setFormData(prev => ({
            ...prev,
            clientId: client.id,
            billingType: client.type === 'entreprise' ? BillingType.B2B : BillingType.B2C,
            clientInfo: {
                ...prev.clientInfo,
                clientName: client.name || client.company_name || `${client.first_name || ''} ${client.last_name || ''}`.trim(),
                phone: client.phone || '',
                email: client.email || '',
                ncc: client.ncc || '',
                taxRegime: (client.tax_regime as TaxRegime) || undefined,
                currency: client.currency || prev.clientInfo.currency || 'XOF'
            }
        }));
    };

    // Handle new client mode
    const handleNewClient = () => {
        setSelectedClient(null);
        setIsNewClient(true);
        setShowClientDropdown(false);
        setClientSearch('');

        // Reset client info
        setFormData(prev => ({
            ...prev,
            clientId: undefined,
            clientInfo: {
                ...prev.clientInfo,
                clientName: '',
                phone: '',
                email: '',
                ncc: '',
                taxRegime: undefined
            }
        }));
    };

    // ==================== HANDLERS ====================

    const handleBillingTypeChange = (type: BillingType) => {
        setFormData(prev => ({
            ...prev,
            billingType: type,
            clientInfo: {
                ...prev.clientInfo,
                ncc: type === BillingType.B2B ? prev.clientInfo.ncc : undefined,
                currency: type === BillingType.B2F ? (prev.clientInfo.currency || 'XOF') : 'XOF',
                exchangeRate: type === BillingType.B2F ? (prev.clientInfo.exchangeRate || 1) : 1
            }
        }));
    };

    const handleClientInfoChange = (field: string, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            clientInfo: {
                ...prev.clientInfo,
                [field]: value
            }
        }));
    };

    // Handler spécifique pour le changement de Type de service
    const handleServiceTypeChange = (value: string) => {
        if (value) {
            setFormErrors(prev => ({ ...prev, serviceType: undefined }));
        }
        setFormData(prev => ({
            ...prev,
            clientInfo: {
                ...prev.clientInfo,
                serviceType: value as ServiceType || undefined,
                // Reset Régime fiscal et AIRSI quand on change de type de service
                ...(value !== 'vente_article' ? { taxRegime: undefined, airsiRate: undefined } : {})
            }
        }));
    };

    // Handler spécifique pour le changement de Régime fiscal
    const handleTaxRegimeChange = (value: string) => {
        const needsAirsi = ['entreprenant', 'microentreprise', 'particulier'].includes(value);
        if (value) {
            setFormErrors(prev => ({ ...prev, taxRegime: undefined }));
        }
        setFormData(prev => ({
            ...prev,
            clientInfo: {
                ...prev.clientInfo,
                taxRegime: value as TaxRegime || undefined,
                // Pré-remplir AIRSI avec le taux admin si le régime l'exige
                airsiRate: needsAirsi ? (prev.clientInfo.airsiRate ?? taxSettings.airsi_rate) : undefined
            }
        }));
    };

    const handleLineItemChange = (id: string, field: keyof LineItem, value: any) => {
        setFormData(prev => ({
            ...prev,
            lineItems: prev.lineItems.map(item => {
                if (item.id === id) {
                    const updatedItem = { ...item, [field]: value };
                    // Recalculer le total de la ligne
                    updatedItem.totalHT = calculateLineItemTotal(updatedItem);
                    return updatedItem;
                }
                return item;
            })
        }));
    };

    const addLineItem = () => {
        setFormData(prev => ({
            ...prev,
            lineItems: [...prev.lineItems, createEmptyLineItem() as LineItem]
        }));
    };

    const removeLineItem = (id: string) => {
        if (formData.lineItems.length > 1) {
            setFormData(prev => ({
                ...prev,
                lineItems: prev.lineItems.filter(item => item.id !== id)
            }));
        }
    };

    const addAdditionalTax = () => {
        setFormData(prev => ({
            ...prev,
            additionalTaxes: [...prev.additionalTaxes, createEmptyAdditionalTax() as AdditionalTax]
        }));
    };

    const removeAdditionalTax = (id: string) => {
        setFormData(prev => ({
            ...prev,
            additionalTaxes: prev.additionalTaxes.filter(tax => tax.id !== id)
        }));
    };

    const handleAdditionalTaxChange = (id: string, field: keyof AdditionalTax, value: any) => {
        setFormData(prev => ({
            ...prev,
            additionalTaxes: prev.additionalTaxes.map(tax =>
                tax.id === id ? { ...tax, [field]: value } : tax
            )
        }));
    };

    const addTotalTax = () => {
        setFormData(prev => ({
            ...prev,
            totalTaxes: [...prev.totalTaxes, createEmptyTotalTax() as TotalTax]
        }));
    };

    const removeTotalTax = (id: string) => {
        setFormData(prev => ({
            ...prev,
            totalTaxes: prev.totalTaxes.filter(tax => tax.id !== id)
        }));
    };

    const handleTotalTaxChange = (id: string, field: keyof TotalTax, value: any) => {
        setFormData(prev => ({
            ...prev,
            totalTaxes: prev.totalTaxes.map(tax =>
                tax.id === id ? { ...tax, [field]: value } : tax
            )
        }));
    };

    const addLineItemTax = (itemId: string) => {
        setFormData(prev => ({
            ...prev,
            lineItems: prev.lineItems.map(item => {
                if (item.id === itemId) {
                    return {
                        ...item,
                        additionalTaxes: [...(item.additionalTaxes || []), createEmptyAdditionalTax() as AdditionalTax]
                    };
                }
                return item;
            })
        }));
    };

    const removeLineItemTax = (itemId: string, taxId: string) => {
        setFormData(prev => ({
            ...prev,
            lineItems: prev.lineItems.map(item => {
                if (item.id === itemId) {
                    return {
                        ...item,
                        additionalTaxes: (item.additionalTaxes || []).filter(t => t.id !== taxId)
                    };
                }
                return item;
            })
        }));
    };

    const handleLineItemAdditionalTaxChange = (itemId: string, taxId: string, field: keyof AdditionalTax, value: any) => {
        setFormData(prev => ({
            ...prev,
            lineItems: prev.lineItems.map(item => {
                if (item.id === itemId) {
                    return {
                        ...item,
                        additionalTaxes: (item.additionalTaxes || []).map(t =>
                            t.id === taxId ? { ...t, [field]: value } : t
                        )
                    };
                }
                return item;
            })
        }));
    };

    const handleFileChange = (field: 'purchaseOrderFile' | 'deliveryNoteFile', file: File | null) => {
        setFormData(prev => ({
            ...prev,
            [field]: file || undefined
        }));
        // Clear error when file is selected
        if (file) {
            setFileErrors(prev => ({
                ...prev,
                [field]: undefined
            }));
        }
    };

    const validateRequiredFiles = (): boolean => {
        // Files are only required for invoices, not for proformas or quotes
        if (formData.documentType !== DocumentType.INVOICE) {
            setFileErrors({});
            return true;
        }

        const errors: { purchaseOrderFile?: string; deliveryNoteFile?: string } = {};

        if (!formData.purchaseOrderFile) {
            errors.purchaseOrderFile = 'Le bon de commande ou contrat est obligatoire';
        }
        if (!formData.deliveryNoteFile) {
            errors.deliveryNoteFile = 'Le bon de livraison ou procès verbal est obligatoire';
        }

        setFileErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const validateForm = (): boolean => {
        const errors: { serviceType?: string; taxRegime?: string } = {};

        if (!formData.clientInfo.serviceType) {
            errors.serviceType = 'Le type de service est obligatoire';
        }

        if (formData.clientInfo.serviceType === ServiceType.VENTE_ARTICLE && !formData.clientInfo.taxRegime) {
            errors.taxRegime = 'Le régime fiscal est obligatoire pour la vente d\'article';
        }

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!readonly && onSubmit) {
            // Validate form fields
            if (!validateForm()) {
                return;
            }
            // Validate required files
            if (!validateRequiredFiles()) {
                // Scroll to the documents section
                const documentsSection = document.querySelector('.form-section');
                if (documentsSection) {
                    documentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                return;
            }

            // Si skipCommission (admin/superadmin), soumettre directement sans commission
            if (skipCommission) {
                await onSubmit(formData);
            } else if (!isEditMode) {
                // Si c'est une nouvelle facture (pas en mode édition), ouvrir le modal de commission
                setPendingFormData(formData);
                setIsCommissionModalOpen(true);
            } else {
                // En mode édition, soumettre directement sans redemander la commission
                await onSubmit(formData);
            }
        }
    };

    const handleCommissionPaymentSuccess = async (paymentMethod: string, transactionRef: string) => {
        if (pendingFormData && onSubmit) {
            // Ajouter les informations de commission aux données de la facture
            const commissionRate = 0.025; // 2.5%
            const commissionAmount = pendingFormData.totals.totalTTC * commissionRate;

            const invoiceWithCommission: InvoiceFormData = {
                ...pendingFormData,
                commission: {
                    rate: commissionRate,
                    amount: commissionAmount,
                    status: 'paid',
                    paidAt: new Date(),
                    paymentMethod,
                    transactionRef
                }
            };

            // Fermer le modal
            setIsCommissionModalOpen(false);
            setPendingFormData(null);

            // Soumettre la facture avec les informations de commission
            await onSubmit(invoiceWithCommission);
        }
    };

    const handleCommissionModalClose = () => {
        setIsCommissionModalOpen(false);
        setPendingFormData(null);
    };

    const handleSaveDraft = async () => {
        if (!readonly && onSaveDraft) {
            await onSaveDraft({
                ...formData,
                status: 'draft'
            });
        }
    };

    // ==================== RENDER HELPERS ====================

    const getBillingTypeIcon = (type: BillingType) => {
        switch (type) {
            case BillingType.B2B: return <FaBuilding />;
            case BillingType.B2C: return <FaUser />;
            case BillingType.B2F: return <FaGlobe />;
            case BillingType.B2G: return <FaLandmark />;
            default: return <FaBuilding />;
        }
    };

    // ==================== RENDER ====================


    return (
        <div className="invoice-form-container" style={{ position: 'relative' }}>
            {watermarkText && (
                <div style={watermarkStyle}>
                    {watermarkText}
                </div>
            )}
            {/* HEADER */}
            <div className="invoice-form-header">
                <h1>
                    <FaFileInvoice />
                    {headerTitle || (isEditMode ? `Modifier ${DOCUMENT_TYPE_LABELS[formData.documentType]}` : DOCUMENT_TYPE_LABELS[formData.documentType])}
                    {!headerTitle && (
                        <span className="document-badge">
                            {formData.documentType}
                        </span>
                    )}
                </h1>
                <p>Créez et gérez vos documents de facturation professionnels</p>
            </div>

            {/* FORMULAIRE */}
            <form className="invoice-form" onSubmit={handleSubmit}>

                {/* SECTION 1: TYPE DE FACTURATION */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaCreditCard />
                        </div>
                        <div className="section-header-content">
                            <h2>Type de facturation et paiement</h2>
                            <p>Sélectionnez le type de client et le mode de paiement</p>
                        </div>
                    </div>

                    <div className="section-body">
                        <div className="form-grid form-grid-2">
                            {/* Type de facturation */}
                            <div className="form-field">
                                <label className="form-label">
                                    Type de facturation <span className="form-label-required">*</span>
                                </label>
                                <select
                                    className="form-select"
                                    value={formData.billingType}
                                    onChange={(e) => handleBillingTypeChange(e.target.value as BillingType)}
                                    disabled={readonly}
                                    required
                                >
                                    {Object.entries(BILLING_TYPE_LABELS).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                                <span className="form-help-text">
                                    {getBillingTypeIcon(formData.billingType)} {BILLING_TYPE_LABELS[formData.billingType]}
                                </span>
                            </div>

                            {/* Mode de paiement */}
                            <div className="form-field">
                                <label className="form-label">
                                    Mode de paiement <span className="form-label-required">*</span>
                                </label>
                                <select
                                    className="form-select"
                                    value={formData.paymentMethod}
                                    onChange={(e) => setFormData(prev => ({ ...prev, paymentMethod: e.target.value as PaymentMethod }))}
                                    disabled={readonly}
                                    required
                                >
                                    {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* RNE */}
                            <div className="form-field full-width">
                                <div className="form-checkbox-group">
                                    <input
                                        type="checkbox"
                                        id="hasRNE"
                                        className="form-checkbox"
                                        checked={formData.hasRNE}
                                        onChange={(e) => setFormData(prev => ({ ...prev, hasRNE: e.target.checked }))}
                                        disabled={readonly}
                                    />
                                    <label htmlFor="hasRNE" className="form-checkbox-label">
                                        Régime Normal d'Entreprise (RNE)
                                    </label>
                                </div>
                            </div>

                            {/* Champ RNE conditionnel */}
                            {formData.hasRNE && (
                                <div className="form-field full-width conditional-field">
                                    <label className="form-label">
                                        Numéro RNE <span className="form-label-required">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.rneNumber || ''}
                                        onChange={(e) => setFormData(prev => ({ ...prev, rneNumber: e.target.value }))}
                                        placeholder="Ex: RNE123456789"
                                        disabled={readonly}
                                        required={formData.hasRNE}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* SECTION 1.5: DOCUMENTS joints - Only for invoices */}
                {formData.documentType === DocumentType.INVOICE && (
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaPaperclip />
                        </div>
                        <div className="section-header-content">
                            <h2>Documents justificatifs <span style={{ color: '#ef4444', fontSize: '0.875rem', fontWeight: 'normal' }}>(obligatoires)</span></h2>
                            <p>Le bon de commande et le bon de livraison ou procès verbal sont requis pour la certification FNE</p>
                        </div>
                    </div>

                    <div className="section-body">
                        <div className="form-grid form-grid-2">
                            {/* Bon de commande ou contrat */}
                            <div className="form-field">
                                <label className="form-label">
                                    Bon de commande ou contrat <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <div className="file-upload-container">
                                    <input
                                        type="file"
                                        id="purchaseOrderFile"
                                        className="file-upload-input"
                                        onChange={(e) => handleFileChange('purchaseOrderFile', e.target.files?.[0] || null)}
                                        disabled={readonly}
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        style={{ display: 'none' }}
                                    />
                                    <label htmlFor="purchaseOrderFile" className="file-upload-label" style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.75rem 1rem',
                                        background: fileErrors.purchaseOrderFile ? '#fef2f2' : (formData.purchaseOrderFile ? '#f0fdf4' : '#f8fafc'),
                                        border: `2px dashed ${fileErrors.purchaseOrderFile ? '#ef4444' : (formData.purchaseOrderFile ? '#22c55e' : '#e2e8f0')}`,
                                        borderRadius: '12px',
                                        cursor: readonly ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.2s',
                                        color: fileErrors.purchaseOrderFile ? '#ef4444' : (formData.purchaseOrderFile ? '#16a34a' : '#64748b')
                                    }}>
                                        <FaUpload style={{ color: fileErrors.purchaseOrderFile ? '#ef4444' : (formData.purchaseOrderFile ? '#22c55e' : '#3b82f6') }} />
                                        <span style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {formData.purchaseOrderFile ? (typeof formData.purchaseOrderFile === 'string' ? 'Document déjà joint' : (formData.purchaseOrderFile as File).name) : 'Choisir un fichier...'}
                                        </span>
                                    </label>
                                </div>
                                {fileErrors.purchaseOrderFile ? (
                                    <span className="form-help-text" style={{ color: '#ef4444' }}>{fileErrors.purchaseOrderFile}</span>
                                ) : (
                                    <span className="form-help-text">PDF, JPG ou PNG (Max. 5Mo) - Obligatoire</span>
                                )}
                            </div>

                            {/* Bon de livraison ou procès verbal */}
                            <div className="form-field">
                                <label className="form-label">
                                    Bon de livraison ou procès verbal <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <div className="file-upload-container">
                                    <input
                                        type="file"
                                        id="deliveryNoteFile"
                                        className="file-upload-input"
                                        onChange={(e) => handleFileChange('deliveryNoteFile', e.target.files?.[0] || null)}
                                        disabled={readonly}
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        style={{ display: 'none' }}
                                    />
                                    <label htmlFor="deliveryNoteFile" className="file-upload-label" style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.75rem 1rem',
                                        background: fileErrors.deliveryNoteFile ? '#fef2f2' : (formData.deliveryNoteFile ? '#f0fdf4' : '#f8fafc'),
                                        border: `2px dashed ${fileErrors.deliveryNoteFile ? '#ef4444' : (formData.deliveryNoteFile ? '#22c55e' : '#e2e8f0')}`,
                                        borderRadius: '12px',
                                        cursor: readonly ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.2s',
                                        color: fileErrors.deliveryNoteFile ? '#ef4444' : (formData.deliveryNoteFile ? '#16a34a' : '#64748b')
                                    }}>
                                        <FaUpload style={{ color: fileErrors.deliveryNoteFile ? '#ef4444' : (formData.deliveryNoteFile ? '#22c55e' : '#3b82f6') }} />
                                        <span style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {formData.deliveryNoteFile ? (typeof formData.deliveryNoteFile === 'string' ? 'Document déjà joint' : (formData.deliveryNoteFile as File).name) : 'Choisir un fichier...'}
                                        </span>
                                    </label>
                                </div>
                                {fileErrors.deliveryNoteFile ? (
                                    <span className="form-help-text" style={{ color: '#ef4444' }}>{fileErrors.deliveryNoteFile}</span>
                                ) : (
                                    <span className="form-help-text">PDF, JPG ou PNG (Max. 5Mo) - Obligatoire</span>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SECTION 2: INFORMATIONS CLIENT */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            {getBillingTypeIcon(formData.billingType)}
                        </div>
                        <div className="section-header-content">
                            <h2>Informations client</h2>
                            <p>Sélectionnez un client existant ou créez-en un nouveau</p>
                        </div>
                    </div>

                    <div className="section-body">
                        {/* Client Selector */}
                        {!readonly && (
                            <div style={{ marginBottom: '1.5rem' }}>
                                <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                                    {/* Search/Select Client */}
                                    <div ref={clientDropdownRef} style={{ flex: 1, position: 'relative' }}>
                                        <label className="form-label" style={{ marginBottom: '0.5rem', display: 'block' }}>
                                            <FaSearch style={{ marginRight: '0.5rem' }} />
                                            Rechercher un client
                                        </label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            placeholder="Tapez le nom, email ou téléphone du client..."
                                            value={clientSearch}
                                            onChange={(e) => {
                                                setClientSearch(e.target.value);
                                                setShowClientDropdown(true);
                                            }}
                                            onFocus={() => setShowClientDropdown(true)}
                                            style={{
                                                paddingRight: isLoadingClients ? '2.5rem' : '1rem'
                                            }}
                                        />
                                        {isLoadingClients && (
                                            <div style={{
                                                position: 'absolute',
                                                right: '1rem',
                                                top: '50%',
                                                transform: 'translateY(25%)',
                                                color: '#6b7280'
                                            }}>
                                                <div className="animate-spin" style={{ width: '16px', height: '16px', border: '2px solid #e5e7eb', borderTopColor: '#3b82f6', borderRadius: '50%' }} />
                                            </div>
                                        )}

                                        {/* Dropdown */}
                                        {showClientDropdown && (Array.isArray(clients) && clients.length > 0 || clientSearch.length >= 2) && (
                                            <div style={{
                                                position: 'absolute',
                                                top: '100%',
                                                left: 0,
                                                right: 0,
                                                background: 'white',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '8px',
                                                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                                                zIndex: 50,
                                                maxHeight: '300px',
                                                overflowY: 'auto',
                                                marginTop: '4px'
                                            }}>
                                                {(!Array.isArray(clients) || clients.length === 0) && clientSearch.length >= 2 && !isLoadingClients && (
                                                    <div style={{ padding: '1rem', textAlign: 'center', color: '#6b7280' }}>
                                                        Aucun client trouvé
                                                    </div>
                                                )}
                                                {Array.isArray(clients) && clients.map(client => (
                                                    <div
                                                        key={client.id}
                                                        onClick={() => handleClientSelect(client)}
                                                        style={{
                                                            padding: '0.75rem 1rem',
                                                            cursor: 'pointer',
                                                            borderBottom: '1px solid #f3f4f6',
                                                            transition: 'background 0.15s'
                                                        }}
                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f0f9ff'}
                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                                    >
                                                        <div style={{ fontWeight: 600, color: '#1e293b' }}>
                                                            {client.name || client.company_name || `${client.first_name || ''} ${client.last_name || ''}`}
                                                        </div>
                                                        <div style={{ fontSize: '0.8rem', color: '#6b7280', display: 'flex', gap: '1rem', marginTop: '0.25rem' }}>
                                                            {client.email && <span>{client.email}</span>}
                                                            {client.phone && <span>{client.phone}</span>}
                                                            {client.ncc && <span style={{ color: '#059669' }}>NCC: {client.ncc}</span>}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* New Client Button */}
                                    <div style={{ paddingTop: '1.75rem' }}>
                                        <button
                                            type="button"
                                            onClick={handleNewClient}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                                padding: '0.75rem 1.25rem',
                                                background: isNewClient ? '#059669' : '#f0fdf4',
                                                color: isNewClient ? 'white' : '#059669',
                                                border: '1px solid #059669',
                                                borderRadius: '8px',
                                                cursor: 'pointer',
                                                fontWeight: 600,
                                                fontSize: '0.875rem',
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            <FaUserPlus size={14} />
                                            Nouveau client
                                        </button>
                                    </div>
                                </div>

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
                                                Client sélectionné:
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
                                                setFormData(prev => ({ ...prev, clientId: undefined }));
                                            }}
                                            style={{
                                                background: 'none',
                                                border: 'none',
                                                color: '#6b7280',
                                                cursor: 'pointer',
                                                padding: '0.25rem'
                                            }}
                                        >
                                            <FaTimes size={14} />
                                        </button>
                                    </div>
                                )}

                                {isNewClient && (
                                    <div style={{
                                        marginTop: '0.75rem',
                                        padding: '0.75rem 1rem',
                                        background: '#f0fdf4',
                                        border: '1px solid #059669',
                                        borderRadius: '8px',
                                        color: '#059669',
                                        fontSize: '0.875rem'
                                    }}>
                                        <FaUserPlus style={{ marginRight: '0.5rem' }} />
                                        Mode nouveau client - Saisissez les informations ci-dessous
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="form-grid form-grid-2">
                            {/* NCC (uniquement pour B2B) */}
                            {formData.billingType === BillingType.B2B && (
                                <div className="form-field conditional-field">
                                    <label className="form-label">
                                        NCC du client <span className="form-label-required">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.clientInfo.ncc || ''}
                                        onChange={(e) => handleClientInfoChange('ncc', e.target.value)}
                                        placeholder="Numéro de Compte Contribuable"
                                        disabled={readonly}
                                        required
                                    />
                                </div>
                            )}

                            {/* Type de service */}
                            <div className="form-field">
                                <label className="form-label">
                                    Type de service <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <select
                                    className="form-select"
                                    value={formData.clientInfo.serviceType || ''}
                                    onChange={(e) => handleServiceTypeChange(e.target.value)}
                                    disabled={readonly}
                                    style={formErrors.serviceType ? { borderColor: '#ef4444' } : {}}
                                >
                                    <option value="">Sélectionner un type de service</option>
                                    {SERVICE_TYPE_OPTIONS.map(option => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                                {formErrors.serviceType && (
                                    <span className="form-help-text" style={{ color: '#ef4444' }}>{formErrors.serviceType}</span>
                                )}
                            </div>

                            {/* Régime fiscal (visible uniquement si Vente d'article) */}
                            {formData.clientInfo.serviceType === ServiceType.VENTE_ARTICLE && (
                                <div className="form-field conditional-field">
                                    <label className="form-label">
                                        Régime fiscal <span style={{ color: '#ef4444' }}>*</span>
                                    </label>
                                    <select
                                        className="form-select"
                                        value={formData.clientInfo.taxRegime || ''}
                                        onChange={(e) => handleTaxRegimeChange(e.target.value)}
                                        disabled={readonly}
                                        style={formErrors.taxRegime ? { borderColor: '#ef4444' } : {}}
                                    >
                                        <option value="">Sélectionner un régime fiscal</option>
                                        {TAX_REGIME_OPTIONS.map(option => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    {formErrors.taxRegime ? (
                                        <span className="form-help-text" style={{ color: '#ef4444' }}>{formErrors.taxRegime}</span>
                                    ) : (
                                        <span className="form-help-text">
                                            Régime d'imposition du client
                                        </span>
                                    )}
                                </div>
                            )}

                            {/* AIRSI (visible si Vente d'article + régime entreprenant/microentreprise/particulier) */}
                            {formData.clientInfo.serviceType === ServiceType.VENTE_ARTICLE &&
                             formData.clientInfo.taxRegime &&
                             [TaxRegime.ENTREPRENANT, TaxRegime.MICROENTREPRISE, TaxRegime.PARTICULIER].includes(formData.clientInfo.taxRegime) && (
                                <div className="form-field conditional-field">
                                    <label className="form-label">
                                        AIRSI (%)
                                    </label>
                                    <input
                                        type="number"
                                        className="form-input"
                                        value={formData.clientInfo.airsiRate ?? ''}
                                        onChange={(e) => handleClientInfoChange('airsiRate', parseFloat(e.target.value) || 0)}
                                        placeholder="Taux AIRSI en %"
                                        disabled={readonly}
                                        min="0"
                                        max="100"
                                        step="0.01"
                                    />
                                    <span className="form-help-text">
                                        Acompte d'Impôt sur le Revenu du Secteur Informel
                                    </span>
                                </div>
                            )}

                            {/* Nom du client */}
                            <div className="form-field">
                                <label className="form-label">
                                    Nom de la société / du client <span className="form-label-required">*</span>
                                </label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.clientInfo.clientName}
                                    onChange={(e) => handleClientInfoChange('clientName', e.target.value)}
                                    placeholder="Nom complet"
                                    disabled={readonly}
                                    required
                                />
                            </div>

                            {/* Téléphone */}
                            <div className="form-field">
                                <label className="form-label">
                                    Téléphone {formData.billingType === BillingType.B2B && <span className="form-label-required">*</span>}
                                </label>
                                <input
                                    type="tel"
                                    className="form-input"
                                    value={formData.clientInfo.phone || ''}
                                    onChange={(e) => handleClientInfoChange('phone', e.target.value)}
                                    placeholder="+237 6XX XXX XXX"
                                    disabled={readonly}
                                    required={formData.billingType === BillingType.B2B}
                                />
                            </div>

                            {/* Email */}
                            <div className="form-field">
                                <label className="form-label">
                                    Email {formData.billingType === BillingType.B2B && <span className="form-label-required">*</span>}
                                </label>
                                <input
                                    type="email"
                                    className="form-input"
                                    value={formData.clientInfo.email || ''}
                                    onChange={(e) => handleClientInfoChange('email', e.target.value)}
                                    placeholder="email@example.com"
                                    disabled={readonly}
                                    required={formData.billingType === BillingType.B2B}
                                />
                            </div>

                            {/* Devise (uniquement pour B2F) */}
                            {formData.billingType === BillingType.B2F && (
                                <>
                                    <div className="form-field conditional-field">
                                        <label className="form-label">
                                            Devise <span className="form-label-required">*</span>
                                        </label>
                                        <select
                                            className="form-select"
                                            value={formData.clientInfo.currency || 'XOF'}
                                            onChange={(e) => handleClientInfoChange('currency', e.target.value)}
                                            disabled={readonly}
                                            required
                                        >
                                            {CURRENCY_OPTIONS.map(option => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="form-field conditional-field">
                                        <label className="form-label">
                                            Taux de change <span className="form-label-required">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            className="form-input"
                                            value={formData.clientInfo.exchangeRate || 1}
                                            onChange={(e) => handleClientInfoChange('exchangeRate', parseFloat(e.target.value))}
                                            placeholder="1.00"
                                            disabled={readonly}
                                            required
                                        />
                                    </div>
                                </>
                            )}

                            {/* Autres mentions */}
                            <div className="form-field full-width">
                                <label className="form-label">
                                    Autres mentions
                                </label>
                                <textarea
                                    className="form-textarea"
                                    value={formData.clientInfo.additionalNotes || ''}
                                    onChange={(e) => handleClientInfoChange('additionalNotes', e.target.value)}
                                    placeholder="Informations complémentaires..."
                                    disabled={readonly}
                                    rows={3}
                                />
                            </div>

                            {/* Pied de page */}
                            <div className="form-field full-width">
                                <label className="form-label">
                                    Pied de page
                                </label>
                                <textarea
                                    className="form-textarea"
                                    value={formData.clientInfo.footerText || ''}
                                    onChange={(e) => handleClientInfoChange('footerText', e.target.value)}
                                    placeholder="Texte à afficher en bas du document..."
                                    disabled={readonly}
                                    rows={2}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECTION 3: ARTICLES */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaCalculator />
                        </div>
                        <div className="section-header-content">
                            <h2>Articles et lignes de facturation</h2>
                            <p>Ajoutez les produits ou services à facturer</p>
                        </div>
                    </div>

                    <div className="section-body">
                        <div style={{ overflowX: 'auto' }}>
                            <table className="line-items-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: '80px' }}>Qté</th>
                                        <th style={{ width: '120px' }}>Référence</th>
                                        <th style={{ minWidth: '200px' }}>Désignation</th>
                                        <th style={{ width: '120px' }}>Unité</th>
                                        <th style={{ width: '120px' }}>Prix Unit. HT</th>
                                        <th style={{ width: '100px' }}>Remise %</th>
                                        <th style={{ width: '100px' }}>Taxe</th>
                                        <th style={{ width: '130px' }}>Total HT</th>
                                        <th style={{ width: '50px' }}></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {formData.lineItems.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <input
                                                    type="number"
                                                    className="table-input"
                                                    value={item.quantity}
                                                    onChange={(e) => handleLineItemChange(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    step="1"
                                                    disabled={readonly}
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    type="text"
                                                    className="table-input"
                                                    value={item.reference}
                                                    onChange={(e) => handleLineItemChange(item.id, 'reference', e.target.value)}
                                                    placeholder="REF-001"
                                                    disabled={readonly}
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    type="text"
                                                    className="table-input"
                                                    value={item.designation}
                                                    onChange={(e) => handleLineItemChange(item.id, 'designation', e.target.value)}
                                                    placeholder="Description du produit/service"
                                                    disabled={readonly}
                                                />
                                            </td>
                                            <td>
                                                <select
                                                    className="table-select"
                                                    value={item.unitOfMeasure}
                                                    onChange={(e) => handleLineItemChange(item.id, 'unitOfMeasure', e.target.value as UnitOfMeasure)}
                                                    disabled={readonly}
                                                >
                                                    {Object.entries(UNIT_OF_MEASURE_LABELS).map(([value, label]) => (
                                                        <option key={value} value={value}>{label}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    className="table-input"
                                                    value={item.unitPriceHT}
                                                    onChange={(e) => handleLineItemChange(item.id, 'unitPriceHT', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    step="0.01"
                                                    disabled={readonly}
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    className="table-input"
                                                    value={item.discountPercent}
                                                    onChange={(e) => handleLineItemChange(item.id, 'discountPercent', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    disabled={readonly}
                                                />
                                            </td>
                                            <td>
                                                <select
                                                    className="table-select"
                                                    value={item.taxCode}
                                                    onChange={(e) => handleLineItemChange(item.id, 'taxCode', e.target.value as TaxRateCode)}
                                                    disabled={readonly}
                                                >
                                                    {TAX_RATE_OPTIONS.map(option => (
                                                        <option key={option.value} value={option.value}>{option.label}</option>
                                                    ))}
                                                </select>
                                                {!readonly && (
                                                    <button
                                                        type="button"
                                                        onClick={() => addLineItemTax(item.id)}
                                                        style={{
                                                            fontSize: '10px',
                                                            marginTop: '2px',
                                                            display: 'block',
                                                            color: 'var(--primary)',
                                                            background: 'none',
                                                            border: 'none',
                                                            cursor: 'pointer',
                                                            fontWeight: '600'
                                                        }}
                                                    >
                                                        + Autre taxe
                                                    </button>
                                                )}
                                            </td>
                                            <td>
                                                <span className="table-total">
                                                    {formatCurrency(item.totalHT, formData.clientInfo.currency)}
                                                </span>
                                            </td>
                                            <td>
                                                {formData.lineItems.length > 1 && !readonly && (
                                                    <button
                                                        type="button"
                                                        className="table-delete-btn"
                                                        onClick={() => removeLineItem(item.id)}
                                                        title="Supprimer la ligne"
                                                    >
                                                        <FaTrash />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* LINE ADDITIONAL TAXES DISPLAY */}
                        {formData.lineItems.some(item => (item.additionalTaxes ?? []).length > 0) && (
                            <div className="line-additional-taxes-summary" style={{ marginTop: '1rem', padding: '1.5rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
                                <h4 style={{ fontSize: '0.9rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--primary)' }}>
                                    <FaMoneyBillWave size={16} /> Taxes additionnelles par ligne
                                </h4>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                                    {formData.lineItems.map(item =>
                                        (item.additionalTaxes ?? []).length > 0 && (
                                            <div key={`line-tax-${item.id}`} style={{ padding: '1rem', background: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
                                                <div style={{ fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.75rem', color: 'var(--text-primary)', borderBottom: '1px solid var(--bg-secondary)', paddingBottom: '0.5rem' }}>
                                                    {item.designation || item.reference || 'Sans nom'}
                                                </div>
                                                {(item.additionalTaxes ?? []).map(tax => (
                                                    <div key={tax.id} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                                        <input
                                                            type="text"
                                                            className="table-input"
                                                            style={{ flex: 2 }}
                                                            value={tax.name}
                                                            onChange={(e) => handleLineItemAdditionalTaxChange(item.id, tax.id, 'name', e.target.value)}
                                                            placeholder="Nom taxe"
                                                        />
                                                        <input
                                                            type="number"
                                                            className="table-input"
                                                            style={{ flex: 1 }}
                                                            value={tax.percent}
                                                            onChange={(e) => handleLineItemAdditionalTaxChange(item.id, tax.id, 'percent', parseFloat(e.target.value) || 0)}
                                                            placeholder="%"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => removeLineItemTax(item.id, tax.id)}
                                                            style={{ color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer', padding: '0 0.5rem' }}
                                                        >
                                                            <FaTrash size={14} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )
                                    )}
                                </div>
                            </div>
                        )}

                        {!readonly && (
                            <button
                                type="button"
                                className="add-item-btn"
                                onClick={addLineItem}
                            >
                                <FaPlus /> Ajouter une ligne
                            </button>
                        )}
                    </div>
                </section>

                {/* SECTION 4: AUTRES TAXES */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaMoneyBillWave />
                        </div>
                        <div className="section-header-content">
                            <h2>Autres taxes</h2>
                            <p>Taxes supplémentaires sur le sous-total</p>
                        </div>
                    </div>

                    <div className="section-body">
                        {formData.additionalTaxes.length > 0 && (
                            <div className="form-grid form-grid-3">
                                {formData.additionalTaxes.map((tax) => (
                                    <React.Fragment key={tax.id}>
                                        <div className="form-field">
                                            <label className="form-label">Nom de la taxe</label>
                                            <input
                                                type="text"
                                                className="form-input"
                                                value={tax.name}
                                                onChange={(e) => handleAdditionalTaxChange(tax.id, 'name', e.target.value)}
                                                placeholder="Ex: Taxe municipale"
                                                disabled={readonly}
                                            />
                                        </div>
                                        <div className="form-field">
                                            <label className="form-label">Taxe %</label>
                                            <input
                                                type="number"
                                                className="form-input"
                                                value={tax.percent}
                                                onChange={(e) => handleAdditionalTaxChange(tax.id, 'percent', parseFloat(e.target.value) || 0)}
                                                min="0"
                                                max="100"
                                                step="0.01"
                                                disabled={readonly}
                                            />
                                        </div>
                                        <div className="form-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
                                            {!readonly && (
                                                <button
                                                    type="button"
                                                    className="table-delete-btn"
                                                    onClick={() => removeAdditionalTax(tax.id)}
                                                    style={{ width: '100%', padding: '0.75rem' }}
                                                >
                                                    <FaTrash /> Supprimer
                                                </button>
                                            )}
                                        </div>
                                    </React.Fragment>
                                ))}
                            </div>
                        )}

                        {!readonly && (
                            <button
                                type="button"
                                className="add-item-btn"
                                onClick={addAdditionalTax}
                            >
                                <FaPlus /> Ajouter une taxe
                            </button>
                        )}
                    </div>
                </section>

                {/* SECTION 5: REMISE GLOBALE */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaCalculator />
                        </div>
                        <div className="section-header-content">
                            <h2>Remise globale</h2>
                            <p>Réduction sur le total HT</p>
                        </div>
                    </div>

                    <div className="section-body">
                        <div className="form-grid form-grid-2">
                            <div className="form-field">
                                <label className="form-label">
                                    Remise %
                                    <span className="form-label-info">0 - 100%</span>
                                </label>
                                <input
                                    type="number"
                                    className="form-input"
                                    value={formData.globalDiscount.percent}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        globalDiscount: {
                                            ...prev.globalDiscount,
                                            percent: parseFloat(e.target.value) || 0
                                        }
                                    }))}
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    disabled={readonly}
                                />
                            </div>
                            <div className="form-field">
                                <label className="form-label">Montant de la remise</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formatCurrency(formData.totals.totalDiscount, formData.clientInfo.currency)}
                                    disabled
                                    readOnly
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECTION 6: TAXES SUR TOTAL TTC */}
                <section className="form-section">
                    <div className="section-header">
                        <div className="section-header-icon">
                            <FaCalculator />
                        </div>
                        <div className="section-header-content">
                            <h2 style={{ textTransform: 'uppercase', fontSize: '1rem' }}>TAXES SUR TOTAL TTC</h2>
                            <p>Taxes appliquées après le calcul du TTC</p>
                        </div>
                    </div>

                    <div className="section-body">
                        {formData.totalTaxes.length > 0 && (
                            <div className="form-grid" style={{ gridTemplateColumns: 'minmax(200px, 2fr) 1fr 1.5fr auto', gap: '1rem', marginBottom: '1.5rem' }}>
                                <div className="form-label" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600 }}>Nom</div>
                                <div className="form-label" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600 }}>Taxe (%)</div>
                                <div className="form-label" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600 }}>Montant de la taxe sur le total TTC</div>
                                <div></div>

                                {formData.totalTaxes.map((tax) => {
                                    // Base = TTC avant les taxes finales
                                    const baseForTTC = formData.totals.totalTTC - formData.totals.totalTTCTaxes;
                                    const amount = (baseForTTC * tax.percent) / 100;
                                    const isAutoAirsi = !!(tax as any)._isAirsi;

                                    return (
                                        <React.Fragment key={tax.id}>
                                            <div className="form-field">
                                                <input
                                                    type="text"
                                                    className="form-input"
                                                    value={tax.name}
                                                    onChange={(e) => handleTotalTaxChange(tax.id, 'name', e.target.value)}
                                                    placeholder="Ex: AIRSI"
                                                    disabled={readonly || isAutoAirsi}
                                                    style={isAutoAirsi ? { backgroundColor: '#f0f9ff', color: '#0369a1' } : {}}
                                                />
                                            </div>
                                            <div className="form-field">
                                                <input
                                                    type="number"
                                                    className="form-input"
                                                    value={tax.percent}
                                                    onChange={(e) => handleTotalTaxChange(tax.id, 'percent', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    disabled={readonly || isAutoAirsi}
                                                    style={isAutoAirsi ? { backgroundColor: '#f0f9ff', color: '#0369a1' } : {}}
                                                />
                                            </div>
                                            <div className="form-field">
                                                <div className="form-input" style={{ backgroundColor: '#f8fafc', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', borderStyle: 'solid', borderColor: '#e2e8f0', color: '#64748b' }}>
                                                    {formatCurrency(amount, formData.clientInfo.currency)}
                                                </div>
                                            </div>
                                            <div className="form-field" style={{ display: 'flex', alignItems: 'center' }}>
                                                {!readonly && !isAutoAirsi && (
                                                    <button
                                                        type="button"
                                                        className="table-delete-btn"
                                                        onClick={() => removeTotalTax(tax.id)}
                                                    >
                                                        <FaTrash size={14} />
                                                    </button>
                                                )}
                                                {isAutoAirsi && (
                                                    <span style={{ fontSize: '0.7rem', color: '#0369a1', whiteSpace: 'nowrap' }}>Auto</span>
                                                )}
                                            </div>
                                        </React.Fragment>
                                    );
                                })}
                            </div>
                        )}

                        {!readonly && (
                            <button
                                type="button"
                                className="add-item-btn"
                                onClick={addTotalTax}
                                style={{ border: 'none', background: 'none', color: '#0ea5e9', fontSize: '0.85rem', padding: 0, justifyContent: 'flex-start', boxShadow: 'none', transform: 'none' }}
                            >
                                <FaPlus size={10} /> <span style={{ textDecoration: 'underline' }}>Ajouter une taxe</span>
                            </button>
                        )}
                    </div>
                </section>

                {/* RÉSUMÉ DE LA FACTURE */}
                {/* RÉSUMÉ DE LA FACTURE UNIFIÉ */}
                <div className="invoice-summary" style={{
                    background: '#f1f8fe',
                    borderRadius: '24px',
                    padding: '2.5rem',
                    marginTop: '2rem',
                    border: '1px solid #e1eefc'
                }}>
                    <h3 style={{
                        color: '#106bbd',
                        textTransform: 'uppercase',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        marginBottom: '1.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                    }}>
                        RÉSUMÉ DE LA FACTURE
                    </h3>

                    {/* Bloc Haut: Tableau des taxes (en blanc pour la distinction) */}
                    <div style={{
                        background: 'white',
                        borderRadius: '16px',
                        padding: '1.5rem',
                        marginBottom: '2rem',
                        border: '1px solid rgba(16, 107, 189, 0.1)',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                    }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid #f1f5f9' }}>
                                    <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>CATÉGORIE</th>
                                    <th style={{ textAlign: 'right', padding: '0.75rem', fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>SOUS-TOTAL</th>
                                    <th style={{ textAlign: 'center', padding: '0.75rem', fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>TAUX</th>
                                    <th style={{ textAlign: 'right', padding: '0.75rem', fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>TOTAL TVA</th>
                                </tr>
                            </thead>
                            <tbody>
                                {formData.totals.taxSummary.map((tax, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '0.875rem 0.75rem', fontSize: '0.85rem', color: '#334155' }}>{tax.label}</td>
                                        <td style={{ textAlign: 'right', padding: '0.875rem 0.75rem', fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{formatCurrency(tax.baseHT, formData.clientInfo.currency)}</td>
                                        <td style={{ textAlign: 'center', padding: '0.875rem 0.75rem', fontSize: '0.85rem', color: '#334155' }}>{tax.rate}%</td>
                                        <td style={{ textAlign: 'right', padding: '0.875rem 0.75rem', fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{formatCurrency(tax.amount, formData.clientInfo.currency)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Bloc Bas: Totaux */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                            <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Total HT</span>
                            <span style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>{formatCurrency(formData.totals.subtotalHT, formData.clientInfo.currency)}</span>
                        </div>
                        {formData.totals.totalDiscount > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                                <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Remise ({formData.globalDiscount.percent}%)</span>
                                <span style={{ fontSize: '1.1rem', color: '#10b981', fontWeight: 700 }}>- {formatCurrency(formData.totals.totalDiscount, formData.clientInfo.currency)}</span>
                            </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                            <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Total HT après remise</span>
                            <span style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>{formatCurrency(formData.totals.totalAfterDiscount, formData.clientInfo.currency)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                            <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Total TVA</span>
                            <span style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>{formatCurrency(formData.totals.totalTaxAmount, formData.clientInfo.currency)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                            <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Total TTC</span>
                            <span style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>{formatCurrency(formData.totals.totalTTC - formData.totals.totalTTCTaxes, formData.clientInfo.currency)}</span>
                        </div>
                        {formData.totals.totalTTCTaxes > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                                <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>Autres taxes</span>
                                <span style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>{formatCurrency(formData.totals.totalTTCTaxes, formData.clientInfo.currency)}</span>
                            </div>
                        )}
                        {formData.totals.stampDuty > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #e1eefc' }}>
                                <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>
                                    Droit de timbre <span style={{ fontSize: '0.75rem', color: '#f59e0b' }}>(Paiement espèces)</span>
                                </span>
                                <span style={{ fontSize: '1.1rem', color: '#f59e0b', fontWeight: 700 }}>{formatCurrency(formData.totals.stampDuty, formData.clientInfo.currency)}</span>
                            </div>
                        )}
                    </div>

                    {/* NET A PAYER Block */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1.75rem 2.5rem',
                        background: 'linear-gradient(90deg, #10b981 0%, #0369a1 100%)',
                        borderRadius: '16px',
                        color: 'white',
                        boxShadow: '0 10px 15px -3px rgba(3, 105, 161, 0.2)'
                    }}>
                        <span style={{ fontSize: '1.25rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>NET A PAYER</span>
                        <span style={{ fontSize: '1.85rem', fontWeight: 800 }}>{formatCurrency(formData.totals.totalTTC, formData.clientInfo.currency)}</span>
                    </div>

                    {/* Acompte / Reste à payer if relevant */}
                    {formData.acompte > 0 && (
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: '1rem',
                            padding: '1.5rem 2.5rem',
                            background: 'linear-gradient(90deg, #3b82f6 0%, #1d4ed8 100%)',
                            borderRadius: '16px',
                            color: 'white',
                            boxShadow: '0 8px 12px -3px rgba(29, 78, 216, 0.2)'
                        }}>
                            <span style={{ fontSize: '1.1rem', fontWeight: 700, textTransform: 'uppercase' }}>Reste à payer</span>
                            <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>{formatCurrency(formData.totals.netAPayer, formData.clientInfo.currency)}</span>
                        </div>
                    )}
                </div>

                {/* ACTIONS */}
                {!readonly && (
                    <div className="form-actions">
                        {onCancel && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={onCancel}
                                disabled={isLoading}
                            >
                                <FaTimes /> Annuler
                            </button>
                        )}
                        {onSaveDraft && (
                            <button
                                type="button"
                                className="btn btn-outline"
                                onClick={handleSaveDraft}
                                disabled={isLoading}
                            >
                                <FaSave /> Brouillon
                            </button>
                        )}
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <>Enregistrement...</>
                            ) : (
                                <>
                                    <FaCheck /> {submitLabel || (isEditMode ? `Modifier ${DOCUMENT_TYPE_LABELS[formData.documentType].toLowerCase()}` : `Créer ${DOCUMENT_TYPE_LABELS[formData.documentType].toLowerCase()}`)}
                                </>
                            )}
                        </button>
                    </div>
                )}
            </form>

            {/* Commission Payment Modal */}
            {pendingFormData && (
                <InvoiceCommissionModal
                    isOpen={isCommissionModalOpen}
                    onClose={handleCommissionModalClose}
                    onPaymentSuccess={handleCommissionPaymentSuccess}
                    invoice={pendingFormData}
                    commissionRate={commissionRate}
                />
            )}
        </div>
    );
};

export default InvoiceForm;
