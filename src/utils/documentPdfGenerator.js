import html2pdf from 'html2pdf.js/dist/html2pdf.bundle.min.js';
import invoiceService from '../services/invoiceService';

/**
 * Generate and download PDF for a quote or proforma
 * Uses the same visual format as the detail page preview
 * @param {string} documentId - The document ID to fetch
 * @param {boolean} isAdminArea - Whether the user is an admin
 * @param {string} documentType - Optional document type override ('quote', 'proforma', 'invoice')
 */
export const generateDocumentPdf = async (documentId, isAdminArea = false, documentType = null) => {
    // Fetch the document data
    const invoice = isAdminArea
        ? await invoiceService.adminGetById(documentId)
        : await invoiceService.getById(documentId);

    // Map the invoice data with optional type override
    const doc = mapInvoiceToDocument(invoice, documentType);

    // Create a temporary container for PDF generation
    const container = window.document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.zIndex = '-9999';
    container.style.backgroundColor = 'white';
    window.document.body.appendChild(container);

    // Create the document element
    const documentElement = window.document.createElement('div');
    documentElement.innerHTML = generateDocumentHtml(doc);

    // Get the actual content div (skip any text nodes)
    const contentDiv = documentElement.querySelector('div');
    if (!contentDiv) {
        throw new Error('Failed to generate document content');
    }

    container.appendChild(contentDiv);

    // Wait for rendering
    await new Promise(resolve => setTimeout(resolve, 300));

    // Generate PDF
    const opt = {
        margin: 0,
        filename: `${doc.number}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
            windowWidth: 794,
            windowHeight: 1123
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    await html2pdf().set(opt).from(contentDiv).save();

    // Clean up
    window.document.body.removeChild(container);
};

/**
 * Generate PDF Blob for a document (for sharing via email/WhatsApp)
 * Returns a Blob instead of triggering a download
 * @param {string} documentId - The document ID to fetch
 * @param {boolean} isAdminArea - Whether the user is an admin
 * @param {string} documentType - Optional document type override
 * @returns {Promise<{blob: Blob, filename: string}>}
 */
export const generateDocumentPdfBlob = async (documentId, isAdminArea = false, documentType = null) => {
    // Fetch the document data
    const invoice = isAdminArea
        ? await invoiceService.adminGetById(documentId)
        : await invoiceService.getById(documentId);

    // Map the invoice data
    const doc = mapInvoiceToDocument(invoice, documentType);

    // Create a temporary container for PDF generation
    const container = window.document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.zIndex = '-9999';
    container.style.backgroundColor = 'white';
    window.document.body.appendChild(container);

    // Create the document element
    const documentElement = window.document.createElement('div');
    documentElement.innerHTML = generateDocumentHtml(doc);

    const contentDiv = documentElement.querySelector('div');
    if (!contentDiv) {
        window.document.body.removeChild(container);
        throw new Error('Failed to generate document content');
    }

    container.appendChild(contentDiv);

    // Wait for rendering
    await new Promise(resolve => setTimeout(resolve, 300));

    // Generate PDF as Blob
    const opt = {
        margin: 0,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
            windowWidth: 794,
            windowHeight: 1123
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const blob = await html2pdf().set(opt).from(contentDiv).outputPdf('blob');

    // Clean up
    window.document.body.removeChild(container);

    const filename = `${doc.number}.pdf`;
    return { blob, filename };
};

/**
 * Map API response to document format
 * @param {object} invoice - The invoice data from API
 * @param {string} typeOverride - Optional document type override
 */
const mapInvoiceToDocument = (invoice, typeOverride = null) => {
    // Use type override if provided, otherwise detect from invoice data
    const rawType = typeOverride || invoice.document_type || invoice.type || 'invoice';
    const type = rawType.toLowerCase();

    const mapPaymentMethod = (method) => {
        const methods = {
            'cash': 'Especes',
            'card': 'Carte bancaire',
            'check': 'Cheque',
            'mobile-money': 'Mobile Money',
            'transfer': 'Virement',
            'deferred': 'Paiement differe'
        };
        return methods[method] || method || 'Non specifie';
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            return date.toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        } catch {
            return dateStr;
        }
    };

    const mapTaxCode = (taxCode, taxRate) => {
        const taxLabels = {
            'TVA': `TVA (${taxRate || 18}%)`,
            'TVAB': `TVA reduit (${taxRate || 9}%)`,
            'TVAC': 'TVA exo.conv (0%)',
            'TVAD': 'TVA exo.leg (0%)',
            'NONE': 'Pas de taxe'
        };
        return taxLabels[taxCode] || `STVAD (${taxRate || 0})`;
    };

    return {
        id: invoice.id,
        number: invoice.fne_reference || invoice.invoice_number,
        type: type,
        issuer: {
            name: invoice.vendor?.company_name || invoice.seller_name || '-',
            ncc: invoice.fne_ncc || invoice.vendor?.account_number || '-',
            regime: invoice.vendor?.tax_regime || 'TEE',
            center: invoice.vendor?.tax_center || '-',
            rccm: invoice.vendor?.rccm || '-',
            bank: invoice.vendor?.bank_info || '-',
            establishment: invoice.establishment?.name || invoice.vendor?.company_name || '-',
            address: invoice.vendor?.address || '-',
            phone: invoice.vendor?.phone || '-',
            email: invoice.vendor?.email || '-',
            seller: invoice.seller_name || '-',
            pdv: invoice.point_of_sale?.name || 'SIEGE',
            location: invoice.establishment?.address || invoice.vendor?.address || '-',
            legalFooter: invoice.vendor?.legal_footer || `${invoice.vendor?.company_name || ''} - ${invoice.vendor?.rccm || ''}`
        },
        client: {
            name: invoice.client_name || invoice.client?.name || 'Client inconnu',
            phone: invoice.client_phone || invoice.client?.phone || '-',
            email: invoice.client_email || invoice.client?.email || '-',
            address: invoice.client_address || invoice.client?.address || '-',
            ncc: invoice.client_ncc || invoice.client?.tax_id || '-',
            regime: invoice.billing_type === 'B2B' ? 'Professionnel' : 'Particulier'
        },
        dateAt: formatDate(invoice.fne_certified_at || invoice.created_at),
        paymentMode: mapPaymentMethod(invoice.payment_method),
        items: (invoice.items || []).map((item, index) => ({
            ref: item.reference || `REF-${index + 1}`,
            name: item.description || '',
            quantity: parseFloat(item.quantity) || 1,
            unit: item.unit_of_measure || 'pcs',
            price: parseFloat(item.unit_price_ht || item.unit_price) || 0,
            discount: parseFloat(item.discount_percent) || 0,
            tvaRate: parseFloat(item.tax_rate) || 0,
            taxCode: mapTaxCode(item.tax_code, item.tax_rate)
        })),
        totalHT: parseFloat(invoice.subtotal_ht || invoice.subtotal) || 0,
        tvaAmount: parseFloat(invoice.total_tax || invoice.tax_amount) || 0,
        totalTTC: parseFloat(invoice.total_ttc) || 0,
        otherTaxes: 0,
        netToPay: parseFloat(invoice.net_to_pay || invoice.total_ttc) || 0
    };
};

/**
 * Generate the document HTML with pixel-based styling
 */
const generateDocumentHtml = (doc) => {
    const typeLabels = {
        invoice: 'Facture de vente',
        quote: 'Devis',
        proforma: 'Facture Proforma'
    };

    // Get the document type label with fallback
    const documentTypeLabel = typeLabels[doc.type] || typeLabels.invoice;

    const itemsHtml = doc.items.map(item => `
        <tr style="border-bottom: 1px solid #000;">
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px;">${item.ref}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px;">${item.name}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px; text-align: right;">${item.price.toLocaleString('fr-FR')}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px; text-align: center;">${item.quantity}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px;">${item.unit}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px; text-align: center;">${item.taxCode}</td>
            <td style="border-right: 1px solid #000; padding: 6px; font-size: 11px; text-align: center;">${item.discount}</td>
            <td style="padding: 6px; font-size: 11px; text-align: right; font-weight: bold;">${(item.price * item.quantity).toLocaleString('fr-FR')}</td>
        </tr>
    `).join('');

    return `
<div style="width: 794px; min-height: 1123px; background: white; padding: 40px; font-family: 'Times New Roman', serif; color: #333; box-sizing: border-box; position: relative;">

    <!-- Header -->
    <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
        <!-- Issuer Box -->
        <div style="border: 2px solid #000; border-radius: 8px; padding: 12px; width: 45%; font-size: 12px; line-height: 1.5;">
            <div style="font-weight: bold; font-size: 14px; margin-bottom: 6px;">${doc.issuer.name}</div>
            <div>NCC : ${doc.issuer.ncc}</div>
            <div>Regime d'imposition : ${doc.issuer.regime}</div>
            <div>Centre des impots : ${doc.issuer.center}</div>
        </div>

        <!-- Title & Badges -->
        <div style="text-align: right; width: 45%;">
            <div style="font-weight: bold; font-size: 18px; margin-bottom: 8px;">SITE <span style="color: #f59e0b;">Cote d'Ivoire</span></div>
            <div style="font-weight: bold; font-size: 13px; margin-bottom: 15px;">${documentTypeLabel} N° ${doc.number}</div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <div style="width: 80px; height: 80px; border: 1px solid #000; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #999;">QR Code</div>
                <div style="width: 80px; height: 80px; border-radius: 50%; border: 3px solid #f59e0b; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #f59e0b; font-size: 8px; font-weight: bold; text-align: center;">
                    <div>FNE</div>
                    <div style="font-size: 16px;">✓</div>
                    <div>FACTURE<br/>NORMALISEE</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Info Grid -->
    <div style="display: flex; gap: 20px; margin-bottom: 25px;">
        <!-- Seller Details -->
        <div style="flex: 1; font-size: 11px; line-height: 1.6;">
            <div style="margin-bottom: 8px;">RCCM : <b>${doc.issuer.rccm}</b></div>
            <div style="margin-bottom: 8px;">
                <div>References bancaires :</div>
                <div style="font-weight: 600;">${doc.issuer.bank}</div>
            </div>
            <div style="margin-bottom: 8px;">
                <div>Etablissement : ${doc.issuer.establishment}</div>
                <div>Adresse : ${doc.issuer.address}</div>
                <div>N° Tel : <b>${doc.issuer.phone}</b></div>
                <div>Mail : ${doc.issuer.email}</div>
            </div>
            <div style="background: #f8f8f8; padding: 8px; border-left: 3px solid #ddd; margin-bottom: 8px;">
                <div>Nom du vendeur : ${doc.issuer.seller}</div>
                <div>Nom de PDV : ${doc.issuer.pdv}</div>
                <div>Date et heure : <b>${doc.dateAt}</b></div>
                <div>Mode de paiement : <b>${doc.paymentMode}</b></div>
            </div>
            <div style="font-weight: bold;">ADRESSE : ${doc.issuer.location}</div>
        </div>

        <!-- Client Details -->
        <div style="width: 280px; padding-left: 20px;">
            <div style="font-weight: bold; font-size: 13px; border-bottom: 2px solid #333; margin-bottom: 10px; padding-bottom: 4px; display: inline-block;">Client</div>
            <div style="font-size: 12px; line-height: 1.8;">
                <div>Nom : <b>${doc.client.name}</b></div>
                <div>Adresse : ${doc.client.address}</div>
                <div>NCC : <b>${doc.client.ncc}</b></div>
                <div>Regime : ${doc.client.regime}</div>
            </div>
        </div>
    </div>

    <!-- Items Table -->
    <table style="width: 100%; border-collapse: collapse; border: 2px solid #000; margin-bottom: 25px;">
        <thead>
            <tr style="background: #f0f0f0; border-bottom: 2px solid #000;">
                <th style="border-right: 1px solid #000; padding: 8px; text-align: left; font-size: 11px; width: 12%;">Ref</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: left; font-size: 11px; width: 28%;">Designation</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: right; font-size: 11px; width: 12%;">P.U HT</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: center; font-size: 11px; width: 6%;">Qte</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: left; font-size: 11px; width: 8%;">Unite</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: center; font-size: 11px; width: 14%;">Taxes</th>
                <th style="border-right: 1px solid #000; padding: 8px; text-align: center; font-size: 11px; width: 8%;">Rem.%</th>
                <th style="padding: 8px; text-align: right; font-size: 11px; width: 12%;">Montant HT</th>
            </tr>
        </thead>
        <tbody>
            ${itemsHtml}
            <tr style="height: 40px;">
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td style="border-right: 1px solid #000;"></td>
                <td></td>
            </tr>
        </tbody>
    </table>

    <!-- Totals -->
    <div style="display: flex; justify-content: flex-end; margin-bottom: 30px;">
        <table style="width: 300px; border-collapse: collapse; border: 2px solid #000; font-size: 12px;">
            <tr style="border-bottom: 1px solid #000;">
                <td style="border-right: 1px solid #000; padding: 8px; text-align: right; background: #f0f0f0; font-weight: bold;">TOTAL HT</td>
                <td style="padding: 8px; text-align: right;">${doc.totalHT.toLocaleString('fr-FR')}</td>
            </tr>
            <tr style="border-bottom: 1px solid #000;">
                <td style="border-right: 1px solid #000; padding: 8px; text-align: right; background: #f0f0f0; font-weight: bold;">TVA</td>
                <td style="padding: 8px; text-align: right;">${doc.tvaAmount.toLocaleString('fr-FR')}</td>
            </tr>
            <tr style="border-bottom: 1px solid #000;">
                <td style="border-right: 1px solid #000; padding: 8px; text-align: right; background: #f0f0f0; font-weight: bold;">TOTAL TTC</td>
                <td style="padding: 8px; text-align: right;">${doc.totalTTC.toLocaleString('fr-FR')}</td>
            </tr>
            <tr style="border-bottom: 1px solid #000;">
                <td style="border-right: 1px solid #000; padding: 8px; text-align: right; background: #f0f0f0; font-weight: bold;">AUTRES TAXES</td>
                <td style="padding: 8px; text-align: right;">${doc.otherTaxes.toLocaleString('fr-FR')}</td>
            </tr>
            <tr>
                <td style="border-right: 1px solid #000; padding: 10px; text-align: right; background: #f0f0f0; font-weight: bold; font-size: 13px;">TOTAL A PAYER</td>
                <td style="padding: 10px; text-align: right; font-weight: 900; font-size: 14px;">${doc.netToPay.toLocaleString('fr-FR')}</td>
            </tr>
        </table>
    </div>

    <!-- Tax Summary -->
    <div style="margin-bottom: 60px;">
        <div style="font-weight: bold; font-size: 11px; margin-bottom: 8px;">RESUME DE LA FACTURE</div>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #000; font-size: 10px;">
            <thead>
                <tr style="background: #f0f0f0; border-bottom: 1px solid #000;">
                    <th style="border-right: 1px solid #000; padding: 6px; text-align: left;">CATEGORIE</th>
                    <th style="border-right: 1px solid #000; padding: 6px; text-align: right;">SOUS-TOTAL</th>
                    <th style="border-right: 1px solid #000; padding: 6px; text-align: center;">TAUX (%)</th>
                    <th style="padding: 6px; text-align: right;">TOTAL TAXES</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="border-right: 1px solid #000; padding: 6px;">TVA exo.leg - Pas de TVA sur HT 00,00% - D</td>
                    <td style="border-right: 1px solid #000; padding: 6px; text-align: right;">${doc.totalHT.toLocaleString('fr-FR')}</td>
                    <td style="border-right: 1px solid #000; padding: 6px; text-align: center;">0%</td>
                    <td style="padding: 6px; text-align: right;">0</td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- Footer -->
    <div style="position: absolute; bottom: 30px; left: 40px; right: 40px; border-top: 1px solid #000; padding-top: 12px; text-align: center; font-size: 10px; font-weight: 600; color: #555;">
        ${doc.issuer.legalFooter}
    </div>
</div>
    `;
};

export default generateDocumentPdf;
