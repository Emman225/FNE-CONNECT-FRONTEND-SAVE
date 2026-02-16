import React, { useState, useEffect, useCallback } from 'react';
import InvoiceForm from '../../../components/forms/InvoiceForm/InvoiceForm';
import { DocumentType } from '../../../types/invoice.types';
import { useNavigate, useParams } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import showAlert from '../../../utils/sweetAlert';
import invoiceService from '../../../services/invoiceService';

// Mapping des codes de taxe frontend → backend
const TAX_CODE_MAP = {
    'TVA_18': 'TVA',
    'TVA_9': 'TVAB',
    'TVA_0_C': 'TVAC',
    'TVA_0_D': 'TVAD',
    'TVA_0_E': 'TVAD',
    'TOB_5': 'NONE',
    'TOB_10': 'NONE',
    'TDT': 'NONE',
    'NONE': 'NONE',
};

// Mapping des modes de paiement frontend → backend
const PAYMENT_METHOD_MAP = {
    'CASH': 'cash',
    'BANK_TRANSFER': 'transfer',
    'CHECK': 'check',
    'CREDIT_CARD': 'card',
    'MOBILE_MONEY': 'mobile-money',
    'BANK_BILL': 'deferred',
    'OTHER': 'cash',
};

// Mapping des unités de mesure frontend → backend
const UNIT_OF_MEASURE_MAP = {
    'PIECE': 'U',
    'KG': 'KG',
    'GRAM': 'G',
    'METER': 'M',
    'LITER': 'L',
    'HOUR': 'H',
    'DAY': 'J',
    'MONTH': 'MOIS',
    'PACKAGE': 'COLIS',
    'OTHER': 'U',
};

// Reverse mapping backend → frontend (pour le pré-remplissage en mode édition)
const reverseMapPaymentMethod = (method) => {
    const mapping = {
        'cash': 'CASH',
        'transfer': 'BANK_TRANSFER',
        'check': 'CHECK',
        'card': 'CREDIT_CARD',
        'mobile-money': 'MOBILE_MONEY',
        'deferred': 'BANK_BILL',
    };
    return mapping[method] || 'BANK_TRANSFER';
};

const reverseMapTaxCode = (taxCode) => {
    const mapping = {
        'TVA': 'TVA_18',
        'TVAB': 'TVA_9',
        'TVAC': 'TVA_0_C',
        'TVAD': 'TVA_0_D',
        'NONE': 'NONE',
    };
    return mapping[taxCode] || 'TVA_18';
};

/**
 * Transforme les données du formulaire vers le format API backend
 */
const transformFormDataToApiData = (data) => {
    return {
        document_type: 'proforma',
        billing_type: data.billingType,
        payment_method: PAYMENT_METHOD_MAP[data.paymentMethod] || 'cash',

        // Client info (champs plats)
        client_id: data.clientId || undefined,
        client_name: data.clientInfo?.clientName || '',
        client_phone: data.clientInfo?.phone || '',
        client_email: data.clientInfo?.email || undefined,
        client_ncc: data.clientInfo?.ncc || undefined,
        client_address: data.clientInfo?.address || '',

        // Type de service, régime fiscal et AIRSI
        service_type: data.clientInfo?.serviceType || undefined,
        tax_regime: data.clientInfo?.taxRegime || undefined,
        airsi_rate: data.clientInfo?.airsiRate ?? undefined,

        // RNE (backend expects string: 'true', 'false', '1', '0')
        is_rne: data.hasRNE ? 'true' : 'false',
        rne_number: data.rneNumber || undefined,

        // Devise (pour B2F)
        currency: data.clientInfo?.currency || 'XOF',
        exchange_rate: data.clientInfo?.exchangeRate || 1,

        // Remise globale
        discount_percent: data.globalDiscount?.percent || 0,
        advance_amount: data.acompte || 0,

        // Messages
        notes: data.clientInfo?.additionalNotes || undefined,
        footer_message: data.clientInfo?.footerText || undefined,

        // Items avec le format attendu par le backend
        items: (data.lineItems || []).map(item => ({
            reference: item.reference || undefined,
            description: item.designation || '',
            quantity: item.quantity || 1,
            unit_of_measure: UNIT_OF_MEASURE_MAP[item.unitOfMeasure] || 'U',
            unit_price_ht: item.unitPriceHT || 0,
            discount_percent: item.discountPercent || 0,
            tax_code: TAX_CODE_MAP[item.taxCode] || 'TVA',
            custom_taxes: (item.additionalTaxes || []).map(tax => ({
                name: tax.name,
                rate: tax.percent,
            })),
        })),

        // Taxes personnalisées sur le total
        custom_taxes: (data.totalTaxes || []).map(tax => ({
            name: tax.name,
            rate: tax.percent,
        })),

        // Commission payment info (required for status to be 'completed')
        commission_payment_method: data.commission?.paymentMethod || undefined,
        commission_transaction_ref: data.commission?.transactionRef || undefined,
    };
};

/**
 * Convertit la réponse API en format formulaire (pour le pré-remplissage)
 */
const mapApiToFormData = (proforma) => {
    return {
        documentType: DocumentType.PROFORMA,
        billingType: proforma.billing_type || 'B2B',
        paymentMethod: reverseMapPaymentMethod(proforma.payment_method),
        hasRNE: proforma.is_rne || false,
        rneNumber: proforma.rne_number || '',

        clientInfo: {
            clientName: proforma.client_name || proforma.client?.name || '',
            phone: proforma.client_phone || proforma.client?.phone || '',
            email: proforma.client_email || proforma.client?.email || '',
            ncc: proforma.client_ncc || proforma.client?.tax_id || '',
            address: proforma.client_address || proforma.client?.address || '',
            serviceType: proforma.service_type || undefined,
            taxRegime: proforma.tax_regime || undefined,
            airsiRate: proforma.airsi_rate != null ? parseFloat(proforma.airsi_rate) : undefined,
            additionalNotes: proforma.commercial_message || proforma.notes || '',
            footerText: proforma.footer_message || '',
            currency: proforma.currency || 'XOF',
            exchangeRate: proforma.exchange_rate || 1,
        },

        lineItems: (proforma.items || []).map(item => ({
            id: item.id || crypto.randomUUID(),
            reference: item.reference || '',
            designation: item.description || '',
            quantity: parseFloat(item.quantity) || 1,
            unitOfMeasure: item.unit_of_measure || 'pcs',
            unitPriceHT: parseFloat(item.unit_price_ht) || 0,
            discountPercent: parseFloat(item.discount_percent) || 0,
            taxCode: reverseMapTaxCode(item.tax_code),
            totalHT: parseFloat(item.total_ht) || 0,
            additionalTaxes: [],
        })),

        globalDiscount: {
            percent: parseFloat(proforma.discount_percent) || 0,
            amount: parseFloat(proforma.total_discount) || 0,
        },

        acompte: parseFloat(proforma.advance_amount) || 0,

        additionalTaxes: [],
        totalTaxes: [],

        totals: {
            subtotalHT: parseFloat(proforma.subtotal_ht) || 0,
            totalDiscount: parseFloat(proforma.total_discount) || 0,
            totalAfterDiscount: parseFloat(proforma.subtotal_ht) - parseFloat(proforma.total_discount) || 0,
            totalTaxAmount: parseFloat(proforma.total_tax) || 0,
            totalAdditionalTaxes: 0,
            totalTTCTaxes: 0,
            totalTTC: parseFloat(proforma.total_ttc) || 0,
            netAPayer: parseFloat(proforma.net_to_pay) || 0,
            taxSummary: [],
        },
    };
};

const ProformaCreatePage = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = !!id;
    const { basePath, isAdminArea } = useDashboardPath();
    const [loading, setLoading] = useState(false);
    const [initialData, setInitialData] = useState(null);
    const [loadingProforma, setLoadingProforma] = useState(isEditMode);

    // Charger la proforma pour le mode édition
    const loadProforma = useCallback(async () => {
        if (!id) return;

        try {
            setLoadingProforma(true);
            const proforma = isAdminArea
                ? await invoiceService.adminGetById(id)
                : await invoiceService.getById(id);
            const formData = mapApiToFormData(proforma);
            setInitialData(formData);
        } catch (error) {
            await showAlert.error('Erreur', 'Erreur lors du chargement de la proforma');
            navigate(`${basePath}/proformas`);
        } finally {
            setLoadingProforma(false);
        }
    }, [id, basePath, navigate, isAdminArea]);

    useEffect(() => {
        if (isEditMode) {
            loadProforma();
        }
    }, [isEditMode, loadProforma]);

    const handleSubmit = async (data) => {
        try {
            setLoading(true);

            showAlert.loading(
                isEditMode ? "Modification en cours" : "Création en cours",
                "Veuillez patienter pendant l'enregistrement de la proforma..."
            );

            const apiData = transformFormDataToApiData(data);

            let result;
            if (isEditMode) {
                result = await invoiceService.update(id, apiData);
            } else if (isAdminArea) {
                result = await invoiceService.adminCreate(apiData);
            } else {
                result = await invoiceService.create(apiData);
            }

            await showAlert.success(
                isEditMode ? 'Proforma Modifiée' : 'Proforma Créée',
                isEditMode ? 'La proforma a été modifiée avec succès.' : 'La proforma a été créée avec succès.'
            );
            navigate(`${basePath}/proformas`);
        } catch (error) {
            let errorMessage = error?.message || 'Erreur lors de l\'enregistrement de la proforma';

            if (error.errors && typeof error.errors === 'object') {
                const errorFields = Object.entries(error.errors)
                    .map(([field, messages]) => `• ${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
                    .join('\n');
                errorMessage = `Erreurs de validation:\n${errorFields}`;
            }

            showAlert.error('Erreur', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveDraft = async (data) => {
        try {
            setLoading(true);

            showAlert.loading("Sauvegarde en cours", "Veuillez patienter...");

            const apiData = transformFormDataToApiData(data);

            let result;
            if (isEditMode) {
                result = await invoiceService.update(id, apiData);
            } else if (isAdminArea) {
                result = await invoiceService.adminCreate(apiData);
            } else {
                result = await invoiceService.create(apiData);
            }

            await showAlert.success('Brouillon', 'Brouillon sauvegardé avec succès !');

            // Si création, rediriger vers le mode édition
            if (!isEditMode && result?.id) {
                navigate(`${basePath}/proformas/edit/${result.id}`, { replace: true });
            }
        } catch (error) {
            let errorMessage = error?.message || 'Erreur lors de la sauvegarde du brouillon';
            if (error.errors && typeof error.errors === 'object') {
                const errorFields = Object.entries(error.errors)
                    .map(([field, messages]) => `• ${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
                    .join('\n');
                errorMessage = `Erreurs de validation:\n${errorFields}`;
            }
            showAlert.error('Erreur', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async () => {
        const result = await showAlert.confirm(
            'Annuler',
            'Voulez-vous vraiment annuler ? Toutes les modifications seront perdues.',
            'Oui, quitter',
            'Continuer'
        );

        if (result.isConfirmed) {
            navigate(`${basePath}/proformas`);
        }
    };

    // Spinner pendant le chargement de la proforma
    if (loadingProforma) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '40px', height: '40px', border: '3px solid var(--primary-lighter)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'loading 1s linear infinite', margin: '0 auto 1rem' }}></div>
                    <p style={{ color: 'var(--text-secondary)' }}>Chargement de la proforma...</p>
                </div>
            </div>
        );
    }

    return (
        <InvoiceForm
            invoiceId={id}
            initialData={initialData || {
                documentType: DocumentType.PROFORMA
            }}
            onSubmit={handleSubmit}
            onSaveDraft={handleSaveDraft}
            onCancel={handleCancel}
            isLoading={loading}
            skipCommission={isAdminArea}
        />
    );
};

export default ProformaCreatePage;
