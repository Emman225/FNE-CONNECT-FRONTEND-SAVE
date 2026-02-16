import React from 'react';
import { useNavigate } from 'react-router-dom';
import InvoiceForm from '../../components/forms/InvoiceForm/InvoiceForm';
import { DocumentType, type InvoiceFormData, TaxRateCode, PaymentMethod, UnitOfMeasure } from '../../types/invoice.types';
import invoiceService from '../../services/invoiceService';
import showAlert from '../../utils/sweetAlert';

// Mapping des codes de taxe frontend → backend
const TAX_CODE_MAP: Record<TaxRateCode, string> = {
    [TaxRateCode.TVA_18]: 'TVA',
    [TaxRateCode.TVA_9]: 'TVAB',
    [TaxRateCode.TVA_0_C]: 'TVAC',
    [TaxRateCode.TVA_0_D]: 'TVAD',
    [TaxRateCode.TVA_0_E]: 'TVAD',
    [TaxRateCode.TOB_5]: 'NONE',
    [TaxRateCode.TOB_10]: 'NONE',
    [TaxRateCode.TDT]: 'NONE',
    [TaxRateCode.NONE]: 'NONE',
};

// Mapping des modes de paiement frontend → backend
const PAYMENT_METHOD_MAP: Record<PaymentMethod, string> = {
    [PaymentMethod.CASH]: 'cash',
    [PaymentMethod.BANK_TRANSFER]: 'transfer',
    [PaymentMethod.CHECK]: 'check',
    [PaymentMethod.CREDIT_CARD]: 'card',
    [PaymentMethod.MOBILE_MONEY]: 'mobile-money',
    [PaymentMethod.BANK_BILL]: 'deferred',
    [PaymentMethod.OTHER]: 'cash',
};

// Mapping des unités de mesure frontend → backend
const UNIT_OF_MEASURE_MAP: Record<UnitOfMeasure, string> = {
    [UnitOfMeasure.PIECE]: 'U',
    [UnitOfMeasure.KG]: 'KG',
    [UnitOfMeasure.GRAM]: 'G',
    [UnitOfMeasure.METER]: 'M',
    [UnitOfMeasure.LITER]: 'L',
    [UnitOfMeasure.HOUR]: 'H',
    [UnitOfMeasure.DAY]: 'J',
    [UnitOfMeasure.MONTH]: 'MOIS',
    [UnitOfMeasure.PACKAGE]: 'COLIS',
    [UnitOfMeasure.OTHER]: 'U',
};

/**
 * Transforme les données du formulaire vers le format API backend
 */
const transformFormDataToApiData = (data: InvoiceFormData) => {
    return {
        document_type: 'invoice' as const,
        billing_type: data.billingType,
        payment_method: PAYMENT_METHOD_MAP[data.paymentMethod] || 'cash',

        // Client info (champs plats, pas imbriqués)
        client_id: data.clientId || undefined,
        client_name: data.clientInfo.clientName,
        client_phone: data.clientInfo.phone || '',
        client_email: data.clientInfo.email || undefined,
        client_ncc: data.clientInfo.ncc || undefined,

        // RNE
        is_rne: data.hasRNE,
        rne_number: data.rneNumber || undefined,

        // Devise (pour B2F)
        currency: data.clientInfo.currency || 'XOF',
        exchange_rate: data.clientInfo.exchangeRate || 1,

        // Remise globale
        discount_percent: data.globalDiscount.percent || 0,
        advance_amount: data.acompte || 0,

        // Messages
        notes: data.clientInfo.additionalNotes || undefined,
        footer_message: data.clientInfo.footerText || undefined,

        // Items avec le format attendu par le backend
        items: data.lineItems.map(item => ({
            reference: item.reference || undefined,
            description: item.designation,
            quantity: item.quantity,
            unit_of_measure: UNIT_OF_MEASURE_MAP[item.unitOfMeasure] || 'U',
            unit_price_ht: item.unitPriceHT,
            discount_percent: item.discountPercent || 0,
            tax_code: TAX_CODE_MAP[item.taxCode] || 'TVA',
            custom_taxes: item.additionalTaxes?.map(tax => ({
                name: tax.name,
                rate: tax.percent,
            })) || [],
        })),

        // Taxes personnalisées sur le total
        custom_taxes: data.totalTaxes?.map(tax => ({
            name: tax.name,
            rate: tax.percent,
        })) || [],

        // Commission (si payée)
        commission_payment_method: data.commission?.paymentMethod || undefined,
        commission_transaction_ref: data.commission?.transactionRef || undefined,

        // Fichiers obligatoires pour les factures
        purchaseOrderFile: data.purchaseOrderFile instanceof File ? data.purchaseOrderFile : undefined,
        deliveryNoteFile: data.deliveryNoteFile instanceof File ? data.deliveryNoteFile : undefined,
    };
};

const CreateInvoice: React.FC = () => {
    const navigate = useNavigate();

    const handleSubmit = async (data: InvoiceFormData) => {
        try {
            console.log('Submitting invoice:', data);

            // Appel API pour créer la facture
            const apiData = transformFormDataToApiData(data);
            await invoiceService.create(apiData);

            // Afficher un message de succès
            await showAlert.success('Facture Créée', 'Facture créée avec succès !');

            // Rediriger vers la liste des factures
            navigate('/factures');
        } catch (error) {
            console.error('Error creating invoice:', error);
            const message = error instanceof Error ? error.message : 'Erreur lors de la création de la facture';
            showAlert.error('Erreur', message);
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
            navigate('/factures');
        }
    };

    return (
        <InvoiceForm
            initialData={{
                documentType: DocumentType.INVOICE
            }}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
        />
    );
};

export default CreateInvoice;
