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
        document_type: 'quote',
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
const mapApiToFormData = (quote) => {
    return {
        documentType: DocumentType.QUOTE,
        billingType: quote.billing_type || 'B2B',
        paymentMethod: reverseMapPaymentMethod(quote.payment_method),
        hasRNE: quote.is_rne || false,
        rneNumber: quote.rne_number || '',

        clientInfo: {
            clientName: quote.client_name || quote.client?.name || '',
            phone: quote.client_phone || quote.client?.phone || '',
            email: quote.client_email || quote.client?.email || '',
            ncc: quote.client_ncc || quote.client?.tax_id || '',
            address: quote.client_address || quote.client?.address || '',
            serviceType: quote.service_type || undefined,
            taxRegime: quote.tax_regime || undefined,
            airsiRate: quote.airsi_rate != null ? parseFloat(quote.airsi_rate) : undefined,
            additionalNotes: quote.commercial_message || quote.notes || '',
            footerText: quote.footer_message || '',
            currency: quote.currency || 'XOF',
            exchangeRate: quote.exchange_rate || 1,
        },

        lineItems: (quote.items || []).map(item => ({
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
            percent: parseFloat(quote.discount_percent) || 0,
            amount: parseFloat(quote.total_discount) || 0,
        },

        acompte: parseFloat(quote.advance_amount) || 0,

        additionalTaxes: [],
        totalTaxes: [],

        totals: {
            subtotalHT: parseFloat(quote.subtotal_ht) || 0,
            totalDiscount: parseFloat(quote.total_discount) || 0,
            totalAfterDiscount: parseFloat(quote.subtotal_ht) - parseFloat(quote.total_discount) || 0,
            totalTaxAmount: parseFloat(quote.total_tax) || 0,
            totalAdditionalTaxes: 0,
            totalTTCTaxes: 0,
            totalTTC: parseFloat(quote.total_ttc) || 0,
            netAPayer: parseFloat(quote.net_to_pay) || 0,
            taxSummary: [],
        },
    };
};

const QuoteCreatePage = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = !!id;
    const { basePath, isAdminArea } = useDashboardPath();
    const [loading, setLoading] = useState(false);
    const [initialData, setInitialData] = useState(null);
    const [loadingQuote, setLoadingQuote] = useState(isEditMode);

    // Charger le devis pour le mode édition
    const loadQuote = useCallback(async () => {
        if (!id) return;

        try {
            setLoadingQuote(true);
            const quote = isAdminArea
                ? await invoiceService.adminGetById(id)
                : await invoiceService.getById(id);
            const formData = mapApiToFormData(quote);
            setInitialData(formData);
        } catch (error) {
            await showAlert.error('Erreur', 'Erreur lors du chargement du devis');
            navigate(`${basePath}/quotes`);
        } finally {
            setLoadingQuote(false);
        }
    }, [id, basePath, navigate, isAdminArea]);

    useEffect(() => {
        if (isEditMode) {
            loadQuote();
        }
    }, [isEditMode, loadQuote]);

    const handleSubmit = async (data) => {
        try {
            setLoading(true);

            showAlert.loading(
                isEditMode ? "Modification en cours" : "Création en cours",
                "Veuillez patienter pendant l'enregistrement du devis..."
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
                isEditMode ? 'Devis Modifié' : 'Devis Créé',
                isEditMode ? 'Le devis a été modifié avec succès.' : 'Le devis a été créé avec succès.'
            );
            navigate(`${basePath}/quotes`);
        } catch (error) {
            let errorMessage = error?.message || 'Erreur lors de l\'enregistrement du devis';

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
                navigate(`${basePath}/quotes/edit/${result.id}`, { replace: true });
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
            navigate(`${basePath}/quotes`);
        }
    };

    // Spinner pendant le chargement du devis
    if (loadingQuote) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '40px', height: '40px', border: '3px solid var(--primary-lighter)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'loading 1s linear infinite', margin: '0 auto 1rem' }}></div>
                    <p style={{ color: 'var(--text-secondary)' }}>Chargement du devis...</p>
                </div>
            </div>
        );
    }

    return (
        <InvoiceForm
            invoiceId={id}
            initialData={initialData || {
                documentType: DocumentType.QUOTE
            }}
            onSubmit={handleSubmit}
            onSaveDraft={handleSaveDraft}
            onCancel={handleCancel}
            isLoading={loading}
            skipCommission={isAdminArea}
        />
    );
};

export default QuoteCreatePage;
