import React, { useState, useEffect, useCallback } from 'react';
import InvoiceForm from '../../../components/forms/InvoiceForm/InvoiceForm';
import { DocumentType } from '../../../types/invoice.types';
import { useNavigate, useParams } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import showAlert from '../../../utils/sweetAlert';
import invoiceService from '../../../services/invoiceService';

const InvoiceCreatePage = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = !!id;
    const { basePath, isAdminArea } = useDashboardPath();
    const [loading, setLoading] = useState(false);
    const [initialData, setInitialData] = useState(null);
    const [loadingInvoice, setLoadingInvoice] = useState(isEditMode);

    // Map frontend PaymentMethod enum values to backend expected values
    const mapPaymentMethod = (method) => {
        const mapping = {
            'CASH': 'cash',
            'BANK_TRANSFER': 'transfer',
            'CHECK': 'check',
            'CREDIT_CARD': 'card',
            'MOBILE_MONEY': 'mobile-money',
            'BANK_BILL': 'deferred',
            'OTHER': 'cash'
        };
        return mapping[method] || method?.toLowerCase() || 'cash';
    };

    // Map frontend TaxRateCode enum values to backend expected values
    const mapTaxCode = (taxCode) => {
        const mapping = {
            'TVA_18': 'TVA',
            'TVA_9': 'TVAB',
            'TVA_0_C': 'TVAC',
            'TVA_0_D': 'TVAD',
            'TVA_0_E': 'TVAD',
            'TOB_5': 'NONE',
            'TOB_10': 'NONE',
            'TDT': 'NONE',
            'NONE': 'NONE',
            // Also accept backend format directly
            'TVA': 'TVA',
            'TVAB': 'TVAB',
            'TVAC': 'TVAC',
            'TVAD': 'TVAD'
        };
        return mapping[taxCode] || 'TVA';
    };

    // Map form data to API format
    const mapFormDataToApi = (formData) => {
        return {
            type: formData.documentType?.toLowerCase() || 'invoice',
            document_type: formData.documentType?.toLowerCase() || 'invoice',
            billing_type: formData.billingType,
            payment_method: mapPaymentMethod(formData.paymentMethod),
            is_rne: formData.hasRNE ? 'true' : 'false',
            rne_number: formData.rneNumber || null,

            // Client info
            client_name: formData.clientInfo?.clientName || '',
            client_phone: formData.clientInfo?.phone || '',
            client_email: formData.clientInfo?.email || '',
            client_ncc: formData.clientInfo?.ncc || null,
            client_address: formData.clientInfo?.address || '',

            // Type de service, régime fiscal et AIRSI
            service_type: formData.clientInfo?.serviceType || null,
            tax_regime: formData.clientInfo?.taxRegime || null,
            airsi_rate: formData.clientInfo?.airsiRate ?? null,

            // Currency for B2F
            currency: formData.clientInfo?.currency || 'XOF',
            exchange_rate: formData.clientInfo?.exchangeRate || 1,

            // Messages
            commercial_message: formData.clientInfo?.additionalNotes || '',
            footer_message: formData.clientInfo?.footerText || '',

            // Items
            items: (formData.lineItems || []).map((item, index) => ({
                reference: item.reference || '',
                description: item.designation || '',
                quantity: parseFloat(item.quantity) || 1,
                unit_of_measure: item.unitOfMeasure || 'pcs',
                unit_price_ht: parseFloat(item.unitPriceHT) || 0,
                discount_percent: parseFloat(item.discountPercent) || 0,
                discount_amount: 0,
                tax_code: mapTaxCode(item.taxCode),
                tax_rate: getTaxRateFromCode(mapTaxCode(item.taxCode)),
                sort_order: index
            })),

            // Global discount
            discount_percent: formData.globalDiscount?.percent || 0,

            // Advance payment
            advance_amount: formData.acompte || 0,

            // Additional taxes (taxes on HT)
            additional_taxes: (formData.additionalTaxes || []).map(tax => ({
                name: tax.name,
                rate: tax.percent
            })),

            // Total taxes (taxes on TTC)
            total_taxes: (formData.totalTaxes || []).map(tax => ({
                name: tax.name,
                rate: tax.percent
            })),

            // Commission payment info (required by backend at root level)
            commission_payment_method: formData.commission?.paymentMethod || null,
            commission_transaction_ref: formData.commission?.transactionRef || null,

            // Status
            status: formData.status || 'draft',

            // Files (for invoices only)
            // Send File objects for new uploads, or string paths for existing files
            purchaseOrderFile: formData.purchaseOrderFile || undefined,
            deliveryNoteFile: formData.deliveryNoteFile || undefined,
        };
    };

    // Get tax rate from tax code
    const getTaxRateFromCode = (taxCode) => {
        const rates = {
            'TVA': 18,
            'TVAB': 9,
            'TVAC': 0,
            'TVAD': 0,
            'NONE': 0
        };
        return rates[taxCode] || 18;
    };

    // Reverse map backend payment method to frontend enum
    const reverseMapPaymentMethod = (method) => {
        const mapping = {
            'cash': 'CASH',
            'transfer': 'BANK_TRANSFER',
            'check': 'CHECK',
            'card': 'CREDIT_CARD',
            'mobile-money': 'MOBILE_MONEY',
            'deferred': 'BANK_BILL'
        };
        return mapping[method] || 'BANK_TRANSFER';
    };

    // Reverse map backend tax code to frontend enum
    const reverseMapTaxCode = (taxCode) => {
        const mapping = {
            'TVA': 'TVA_18',
            'TVAB': 'TVA_9',
            'TVAC': 'TVA_0_C',
            'TVAD': 'TVA_0_D',
            'NONE': 'NONE'
        };
        return mapping[taxCode] || 'TVA_18';
    };

    // Map API response to form data format
    const mapApiToFormData = (invoice) => {
        return {
            documentType: invoice.document_type?.toUpperCase() || DocumentType.INVOICE,
            billingType: invoice.billing_type || 'B2B',
            paymentMethod: reverseMapPaymentMethod(invoice.payment_method),
            hasRNE: invoice.is_rne || false,
            rneNumber: invoice.rne_number || '',

            clientInfo: {
                clientName: invoice.client_name || invoice.client?.name || '',
                phone: invoice.client_phone || invoice.client?.phone || '',
                email: invoice.client_email || invoice.client?.email || '',
                ncc: invoice.client_ncc || invoice.client?.tax_id || '',
                address: invoice.client_address || invoice.client?.address || '',
                serviceType: invoice.service_type || undefined,
                taxRegime: invoice.tax_regime || undefined,
                airsiRate: invoice.airsi_rate != null ? parseFloat(invoice.airsi_rate) : undefined,
                additionalNotes: invoice.commercial_message || '',
                footerText: invoice.footer_message || '',
                currency: invoice.currency || 'XOF',
                exchangeRate: invoice.exchange_rate || 1
            },

            lineItems: (invoice.items || []).map(item => ({
                id: item.id || crypto.randomUUID(),
                reference: item.reference || '',
                designation: item.description || '',
                quantity: parseFloat(item.quantity) || 1,
                unitOfMeasure: item.unit_of_measure || 'pcs',
                unitPriceHT: parseFloat(item.unit_price_ht) || 0,
                discountPercent: parseFloat(item.discount_percent) || 0,
                taxCode: reverseMapTaxCode(item.tax_code),
                totalHT: parseFloat(item.total_ht) || 0,
                additionalTaxes: []
            })),

            globalDiscount: {
                percent: parseFloat(invoice.discount_percent) || 0,
                amount: parseFloat(invoice.total_discount) || 0
            },

            acompte: parseFloat(invoice.advance_amount) || 0,

            additionalTaxes: [],
            totalTaxes: [],

            totals: {
                subtotalHT: parseFloat(invoice.subtotal_ht) || 0,
                totalDiscount: parseFloat(invoice.total_discount) || 0,
                totalAfterDiscount: parseFloat(invoice.subtotal_ht) - parseFloat(invoice.total_discount) || 0,
                totalTaxAmount: parseFloat(invoice.total_tax) || 0,
                totalAdditionalTaxes: 0,
                totalTTCTaxes: 0,
                totalTTC: parseFloat(invoice.total_ttc) || 0,
                netAPayer: parseFloat(invoice.net_to_pay) || 0,
                taxSummary: []
            },

            // Documents justificatifs
            purchaseOrderFile: invoice.purchase_order_file || undefined,
            deliveryNoteFile: invoice.delivery_note_file || undefined
        };
    };

    // Load invoice data for edit mode
    const loadInvoice = useCallback(async () => {
        if (!id) return;

        try {
            setLoadingInvoice(true);
            const invoice = isAdminArea
                ? await invoiceService.adminGetById(id)
                : await invoiceService.getById(id);
            const formData = mapApiToFormData(invoice);
            setInitialData(formData);
        } catch (error) {
            await showAlert.error('Erreur', 'Erreur lors du chargement de la facture');
            navigate(`${basePath}/invoices`);
        } finally {
            setLoadingInvoice(false);
        }
    }, [id, basePath, navigate, isAdminArea]);

    useEffect(() => {
        if (isEditMode) {
            loadInvoice();
        }
    }, [isEditMode, loadInvoice]);

    const handleSubmit = async (formData) => {
        try {
            setLoading(true);

            // Show loading modal during API call (especially important after commission modal closes)
            showAlert.loading(
                isEditMode ? "Modification en cours" : "Création en cours",
                "Veuillez patienter pendant l'enregistrement de la facture..."
            );

            const apiData = mapFormDataToApi(formData);

            let result;
            if (isEditMode) {
                result = await invoiceService.update(id, apiData);
            } else if (isAdminArea) {
                result = await invoiceService.adminCreate(apiData);
            } else {
                result = await invoiceService.create(apiData);
            }

            // Show success (replaces loading modal)
            await showAlert.success(
                isEditMode ? 'Facture Modifiée' : 'Facture Créée',
                isEditMode
                    ? 'La facture a été modifiée avec succès.'
                    : `La facture #${result.invoice_number} a été créée avec succès.`
            );

            // Redirect to invoice detail or list
            if (result.id) {
                navigate(`${basePath}/invoices/${result.id}`);
            } else {
                navigate(`${basePath}/invoices`);
            }
        } catch (error) {
            let errorMessage = error.message || 'Erreur lors de l\'enregistrement de la facture';

            // If there are validation errors, build a detailed message
            if (error.errors && typeof error.errors === 'object') {
                const errorFields = Object.entries(error.errors)
                    .map(([field, messages]) => `• ${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
                    .join('\n');
                errorMessage = `Erreurs de validation:\n${errorFields}`;
            }

            // Show error (replaces loading modal)
            await showAlert.error('Erreur', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveDraft = async (formData) => {
        try {
            setLoading(true);

            // Show loading modal
            showAlert.loading("Sauvegarde en cours", "Veuillez patienter...");

            const apiData = mapFormDataToApi({ ...formData, status: 'draft' });

            let result;
            if (isEditMode) {
                result = await invoiceService.update(id, apiData);
            } else if (isAdminArea) {
                result = await invoiceService.adminCreate(apiData);
            } else {
                result = await invoiceService.create(apiData);
            }

            // Show success (replaces loading modal)
            await showAlert.success('Brouillon sauvegardé', 'Le brouillon a été sauvegardé avec succès !');

            // If creating new, update URL to edit mode
            if (!isEditMode && result.id) {
                navigate(`${basePath}/invoices/edit/${result.id}`, { replace: true });
            }
        } catch (error) {
            let errorMessage = error.message || 'Erreur lors de la sauvegarde du brouillon';
            if (error.errors && typeof error.errors === 'object') {
                const errorFields = Object.entries(error.errors)
                    .map(([field, messages]) => `• ${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
                    .join('\n');
                errorMessage = `Erreurs de validation:\n${errorFields}`;
            }
            // Show error (replaces loading modal)
            await showAlert.error('Erreur', errorMessage);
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
            navigate(`${basePath}/invoices`);
        }
    };

    // Show loading state when loading invoice for edit
    if (loadingInvoice) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '40px', height: '40px', border: '3px solid var(--primary-lighter)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'loading 1s linear infinite', margin: '0 auto 1rem' }}></div>
                    <p style={{ color: 'var(--text-secondary)' }}>Chargement de la facture...</p>
                </div>
            </div>
        );
    }

    return (
        <InvoiceForm
            invoiceId={id}
            initialData={initialData || {
                documentType: DocumentType.INVOICE
            }}
            onSubmit={handleSubmit}
            onSaveDraft={handleSaveDraft}
            onCancel={handleCancel}
            isLoading={loading}
            skipCommission={isAdminArea}
        />
    );
};

export default InvoiceCreatePage;
