import React from 'react';

const STATUS_COLORS = {
    // General statuses
    draft: { bg: '#F3F4F6', color: '#6B7280', label: 'Brouillon' },
    pending: { bg: '#FEF3C7', color: '#D97706', label: 'En attente' },
    paid: { bg: '#DCFCE7', color: '#16A34A', label: 'Payée' },
    cancelled: { bg: '#FEE2E2', color: '#DC2626', label: 'Annulée' },
    late: { bg: '#FEE2E2', color: '#991B1B', label: 'En retard' },

    // Document specific
    sent: { bg: '#DBEAFE', color: '#1E40AF', label: 'Envoyé' },
    converted: { bg: '#E0E7FF', color: '#6366F1', label: 'Converti' },
    expired: { bg: '#FEE2E2', color: '#DC2626', label: 'Expiré' },

    // Invoice status from backend
    pending_verification: { bg: '#FEF3C7', color: '#D97706', label: 'En attente' },
    pending_certification: { bg: '#E0F2FE', color: '#0369A1', label: 'En certification' },

    // Payment status from backend
    unpaid: { bg: '#FEF3C7', color: '#D97706', label: 'Non payée' },
    partial: { bg: '#E0F2FE', color: '#0369A1', label: 'Partiellement payée' },
    overdue: { bg: '#FEE2E2', color: '#DC2626', label: 'En retard' },

    // Invoice specific
    pending_commission: { bg: '#FEF3C7', color: '#D97706', label: 'Commission en attente' },
    fne_generated: { bg: '#DCFCE7', color: '#16A34A', label: 'FNE Certifiée' },
    verifying: { bg: '#E0F2FE', color: '#0369A1', label: 'En vérification' },
    pending_fne: { bg: '#FEF3C7', color: '#B45309', label: 'Attente FNE' },

    // FNE workflow statuses
    paid_verifying: { bg: '#E0F2FE', color: '#0369A1', label: 'Payé - En vérification' },
    fne_sent: { bg: '#DCFCE7', color: '#16A34A', label: 'Facture FNE Envoyée' },
    fne_received: { bg: '#DCFCE7', color: '#16A34A', label: 'FNE Reçu' },
    certifying: { bg: '#E0F2FE', color: '#0369A1', label: 'En certification' },
    certification_failed: { bg: '#FEE2E2', color: '#DC2626', label: 'Certification échouée' },
    rejected: { bg: '#FEE2E2', color: '#DC2626', label: 'Rejetée' },
    certified: { bg: '#DCFCE7', color: '#16A34A', label: 'Certifiée' },

    // Payment/Commission
    completed: { bg: '#DCFCE7', color: '#16A34A', label: 'Complété' },
    failed: { bg: '#FEE2E2', color: '#DC2626', label: 'Échoué' },
};

const StatusBadge = ({ status, label }) => {
    const config = STATUS_COLORS[status.toLowerCase()] || STATUS_COLORS.draft;

    return (
        <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.25rem 0.75rem',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: '600',
            backgroundColor: config.bg,
            color: config.color,
            textTransform: 'uppercase',
            letterSpacing: '0.025em'
        }}>
            {label || config.label}
        </span>
    );
};

export default StatusBadge;
