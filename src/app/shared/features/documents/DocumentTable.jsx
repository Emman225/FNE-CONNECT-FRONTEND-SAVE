import React from 'react';
import { Eye, Edit, Trash2, Banknote, FileText, FileCheck, Upload, Download, Share2 } from 'lucide-react';
import Spinner from '../../../../components/ui/Spinner';
import StatusBadge from './StatusBadge';
import { Link } from 'react-router-dom';
import DataTable from '../../../../components/ui/DataTable/DataTable';
import { useDashboardPath } from '../../../../hooks/useDashboardPath';

const DocumentTable = ({ documents, type = 'invoice', onPay, onGenerateFne, onUploadFne, onConvert, onEdit, onDelete, onDownload, onShare, deletingId, downloadingId }) => {
    const { basePath, isAdminArea } = useDashboardPath();
    const getNumberLabel = () => {
        switch (type) {
            case 'invoice': return 'N° Facture';
            case 'quote': return 'N° Devis';
            case 'proforma': return 'N° Proforma';
            default: return 'Numéro';
        }
    };

    const columns = [
        {
            key: 'number',
            label: getNumberLabel(),
            sortable: true,
            render: (row) => (
                <span style={{ fontFamily: 'monospace', fontSize: '0.95rem', fontWeight: 'bold', color: 'var(--primary)' }}>
                    {row.number}
                </span>
            )
        },
        {
            key: 'accountNumber',
            label: 'N° Compte',
            sortable: true,
            render: (row) => (
                <span style={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                    {row.accountNumber || '-'}
                </span>
            )
        },
        {
            key: 'client',
            label: 'Client',
            render: (row) => (
                <div>
                    <div style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '0.9rem' }}>{row.clientName}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.clientPhone}</div>
                </div>
            )
        },
        {
            key: 'date',
            label: 'Date',
            sortable: true,
            render: (row) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{row.date}</span>
        },
        {
            key: 'amount',
            label: 'Montant TTC',
            sortable: true,
            render: (row) => <span style={{ fontWeight: '700', color: 'var(--text-main)', fontSize: '0.95rem' }}>{row.amount.toLocaleString('fr-FR')} FCFA</span>
        },
        {
            key: 'status',
            label: 'Statut',
            sortable: true,
            render: (row) => {
                // Afficher les labels selon le rôle pour les statuts FNE finaux
                let customLabel = undefined;
                const isFneCompleted = ['fne_sent', 'fne_received', 'certified', 'fne_generated'].includes(row.status);
                if (isFneCompleted) {
                    // Admin voit "Facture FNE Envoyée", Vendeur voit "FNE Reçu"
                    customLabel = isAdminArea ? 'Facture FNE Envoyée' : 'FNE Reçu';
                }
                return <StatusBadge status={row.status} label={customLabel} />;
            }
        },
        {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (row) => {
                // Définir les statuts par catégorie
                const isDraft = row.status === 'draft';
                const isCompleted = row.status === 'completed';
                const isPending = ['pending', 'pending_commission'].includes(row.status);
                const isConverted = row.status === 'converted';
                const isExpired = row.status === 'expired';
                const isCancelled = row.status === 'cancelled';
                const isPaidVerifying = row.status === 'paid_verifying';
                const isFneCertified = ['fne_sent', 'fne_received', 'certified', 'fne_generated'].includes(row.status);

                // Statuts où aucune action n'est possible (sauf voir)
                const isReadOnly = isConverted || isExpired || isCancelled || isPending;

                return (
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                        {/* Bouton Voir - toujours disponible */}
                        <Link to={`${basePath}/${type}s/${row.id}`} style={{ textDecoration: 'none' }}>
                            <button className="btn-icon" style={{
                                color: 'var(--text-secondary)',
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer'
                            }} title="Voir">
                                <Eye size={16} />
                            </button>
                        </Link>

                        {/* ========== FACTURES (invoice) ========== */}
                        {type === 'invoice' && (
                            <>
                                {/* Factures certifiées FNE - Télécharger PDF */}
                                {isFneCertified && onDownload && (
                                    <button
                                        onClick={() => onDownload(row)}
                                        className="btn-icon"
                                        style={{
                                            color: 'var(--success)',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: downloadingId === row.id ? 'wait' : 'pointer',
                                            opacity: downloadingId === row.id ? 0.7 : 1
                                        }}
                                        title="Télécharger PDF"
                                        disabled={downloadingId === row.id}
                                    >
                                        {downloadingId === row.id ? <Spinner size="xs" color="current" /> : <Download size={16} />}
                                    </button>
                                )}

                                {/* Factures certifiées - Partager */}
                                {isFneCertified && onShare && (
                                    <button
                                        onClick={() => onShare(row)}
                                        className="btn-icon"
                                        style={{
                                            color: 'var(--secondary)',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer'
                                        }}
                                        title="Partager"
                                    >
                                        <Share2 size={16} />
                                    </button>
                                )}

                                {/* Factures certifiées - Upload FNE officielle (Admin uniquement) */}
                                {isFneCertified && isAdminArea && onUploadFne && (
                                    <button onClick={() => onUploadFne(row)} className="btn-icon" style={{
                                        color: 'var(--primary)',
                                        background: 'transparent',
                                        border: 'none',
                                        cursor: 'pointer'
                                    }} title="Téléverser Facture FNE Officielle">
                                        <Upload size={16} />
                                    </button>
                                )}

                                {/* Factures en brouillon */}
                                {isDraft && (
                                    <>
                                        {/* Payer la commission (pour toutes les factures brouillon) */}
                                        {onPay && (
                                            <button onClick={() => onPay(row)} className="btn-icon" style={{
                                                color: 'var(--success)',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }} title="Payer la commission">
                                                <Banknote size={16} />
                                            </button>
                                        )}
                                        {/* Modifier */}
                                        {onEdit && (
                                            <button onClick={() => onEdit(row)} className="btn-icon" style={{
                                                color: 'var(--secondary)',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }} title="Modifier">
                                                <Edit size={16} />
                                            </button>
                                        )}
                                        {/* Supprimer */}
                                        {onDelete && (
                                            <button
                                                onClick={() => onDelete(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--danger)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: deletingId === row.id ? 'wait' : 'pointer',
                                                    opacity: deletingId === row.id ? 0.7 : 1
                                                }}
                                                title="Supprimer"
                                                disabled={deletingId === row.id}
                                            >
                                                {deletingId === row.id ? <Spinner size="xs" color="current" /> : <Trash2 size={16} />}
                                            </button>
                                        )}
                                    </>
                                )}

                                {/* Factures en vérification */}
                                {isPaidVerifying && (
                                    <span style={{
                                        fontSize: '0.75rem',
                                        color: '#D97706',
                                        fontStyle: 'italic',
                                        padding: '0.25rem 0.5rem',
                                        background: '#FEF3C7',
                                        borderRadius: '4px',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        En vérification
                                    </span>
                                )}

                            </>
                        )}

                        {/* ========== DEVIS (quote) et PROFORMAS ========== */}
                        {(type === 'quote' || type === 'proforma') && (
                            <>
                                {/* Documents complétés - Télécharger et Partager */}
                                {isCompleted && (
                                    <>
                                        {onDownload && (
                                            <button
                                                onClick={() => onDownload(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--primary)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: downloadingId === row.id ? 'wait' : 'pointer',
                                                    opacity: downloadingId === row.id ? 0.7 : 1
                                                }}
                                                title="Télécharger PDF"
                                                disabled={downloadingId === row.id}
                                            >
                                                {downloadingId === row.id ? <Spinner size="xs" color="current" /> : <Download size={16} />}
                                            </button>
                                        )}
                                        {onShare && (
                                            <button
                                                onClick={() => onShare(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--secondary)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: 'pointer'
                                                }}
                                                title="Partager"
                                            >
                                                <Share2 size={16} />
                                            </button>
                                        )}
                                        {/* Conversion disponible pour documents complétés */}
                                        {onConvert && (
                                            <>
                                                {type === 'quote' && (
                                                    <div style={{ display: 'flex', gap: '2px' }}>
                                                        <button onClick={() => onConvert(row, 'proforma')} className="btn-icon" style={{ color: 'var(--secondary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Proforma">
                                                            <FileText size={16} />
                                                        </button>
                                                        <button onClick={() => onConvert(row, 'invoice')} className="btn-icon" style={{ color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Facture">
                                                            <FileCheck size={16} />
                                                        </button>
                                                    </div>
                                                )}
                                                {type === 'proforma' && (
                                                    <button onClick={() => onConvert(row, 'invoice')} className="btn-icon" style={{ color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Facture">
                                                        <FileCheck size={16} />
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}

                                {/* Documents en brouillon */}
                                {isDraft && (
                                    <>
                                        {/* Payer la commission */}
                                        {onPay && (
                                            <button onClick={() => onPay(row)} className="btn-icon" style={{
                                                color: 'var(--success)',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }} title="Payer la commission">
                                                <Banknote size={16} />
                                            </button>
                                        )}
                                        {/* Conversion */}
                                        {onConvert && (
                                            <>
                                                {type === 'quote' && (
                                                    <div style={{ display: 'flex', gap: '2px' }}>
                                                        <button onClick={() => onConvert(row, 'proforma')} className="btn-icon" style={{ color: 'var(--secondary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Proforma">
                                                            <FileText size={16} />
                                                        </button>
                                                        <button onClick={() => onConvert(row, 'invoice')} className="btn-icon" style={{ color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Facture">
                                                            <FileCheck size={16} />
                                                        </button>
                                                    </div>
                                                )}
                                                {type === 'proforma' && (
                                                    <button onClick={() => onConvert(row, 'invoice')} className="btn-icon" style={{ color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' }} title="Convertir en Facture">
                                                        <FileCheck size={16} />
                                                    </button>
                                                )}
                                            </>
                                        )}
                                        {/* Modifier */}
                                        {onEdit && (
                                            <button onClick={() => onEdit(row)} className="btn-icon" style={{
                                                color: 'var(--secondary)',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }} title="Modifier">
                                                <Edit size={16} />
                                            </button>
                                        )}
                                        {/* Supprimer */}
                                        {onDelete && (
                                            <button
                                                onClick={() => onDelete(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--danger)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: deletingId === row.id ? 'wait' : 'pointer',
                                                    opacity: deletingId === row.id ? 0.7 : 1
                                                }}
                                                title="Supprimer"
                                                disabled={deletingId === row.id}
                                            >
                                                {deletingId === row.id ? <Spinner size="xs" color="current" /> : <Trash2 size={16} />}
                                            </button>
                                        )}
                                    </>
                                )}

                                {/* Documents en attente de validation commission */}
                                {isPending && (
                                    <span style={{
                                        fontSize: '0.75rem',
                                        color: '#D97706',
                                        fontStyle: 'italic',
                                        padding: '0.25rem 0.5rem',
                                        background: '#FEF3C7',
                                        borderRadius: '4px',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        En attente
                                    </span>
                                )}

                                {/* Documents convertis */}
                                {isConverted && (
                                    <>
                                        {/* Commission non payée - bouton payer */}
                                        {!row.commissionPaid && onPay && (
                                            <button onClick={() => onPay(row)} className="btn-icon" style={{
                                                color: 'var(--success)',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }} title="Payer la commission">
                                                <Banknote size={16} />
                                            </button>
                                        )}
                                        {/* Commission payée - télécharger/partager */}
                                        {row.commissionPaid && onDownload && (
                                            <button
                                                onClick={() => onDownload(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--primary)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: downloadingId === row.id ? 'wait' : 'pointer',
                                                    opacity: downloadingId === row.id ? 0.7 : 1
                                                }}
                                                title="Télécharger PDF"
                                                disabled={downloadingId === row.id}
                                            >
                                                {downloadingId === row.id ? <Spinner size="xs" color="current" /> : <Download size={16} />}
                                            </button>
                                        )}
                                        {row.commissionPaid && onShare && (
                                            <button
                                                onClick={() => onShare(row)}
                                                className="btn-icon"
                                                style={{
                                                    color: 'var(--secondary)',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    cursor: 'pointer'
                                                }}
                                                title="Partager"
                                            >
                                                <Share2 size={16} />
                                            </button>
                                        )}
                                        <span style={{
                                            fontSize: '0.75rem',
                                            color: '#059669',
                                            fontStyle: 'italic',
                                            padding: '0.25rem 0.5rem',
                                            background: '#D1FAE5',
                                            borderRadius: '4px',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            Converti
                                        </span>
                                    </>
                                )}

                                {/* Documents expirés */}
                                {isExpired && (
                                    <span style={{
                                        fontSize: '0.75rem',
                                        color: '#DC2626',
                                        fontStyle: 'italic',
                                        padding: '0.25rem 0.5rem',
                                        background: '#FEE2E2',
                                        borderRadius: '4px',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        Expiré
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                );
            }
        }
    ];

    return (
        <DataTable
            columns={columns}
            data={documents}
            searchPlaceholder="Rechercher un document..."
        />
    );
};

export default DocumentTable;
