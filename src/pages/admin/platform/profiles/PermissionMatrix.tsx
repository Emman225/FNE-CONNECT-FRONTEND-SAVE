import React from 'react';
import {
    Check, Minus, Eye, PlusCircle, Pencil, Trash2, Download,
    LayoutDashboard, Users, FileText, FileCheck, CreditCard,
    Wallet, TrendingUp, Shield, ShieldCheck, UserCog, KeyRound,
    Settings, BarChart3, FileSearch
} from 'lucide-react';
import {
    ALL_RESOURCES,
    ALL_ACTIONS,
    RESOURCE_LABELS,
    ACTION_LABELS,
    RESOURCE_ACTIONS,
    ResourceType,
    ActionType,
    PermissionMatrix as PermissionMatrixType,
} from '../../../../types/permissions';

// Resource icons and colors matching the design
const RESOURCE_ICONS: Record<ResourceType, { icon: React.ReactNode; color: string; bg: string }> = {
    dashboard:        { icon: <LayoutDashboard size={16} />, color: '#0047af', bg: '#E8F0FE' },
    clients:          { icon: <Users size={16} />,           color: '#0047af', bg: '#E8F0FE' },
    invoices:         { icon: <FileText size={16} />,        color: '#0047af', bg: '#E8F0FE' },
    quotes:           { icon: <FileText size={16} />,        color: '#0047af', bg: '#E8F0FE' },
    proformas:        { icon: <FileCheck size={16} />,       color: '#0047af', bg: '#E8F0FE' },
    payments:         { icon: <CreditCard size={16} />,      color: '#0047af', bg: '#E8F0FE' },
    commissions:      { icon: <Wallet size={16} />,          color: '#0047af', bg: '#E8F0FE' },
    payouts:          { icon: <TrendingUp size={16} />,      color: '#0047af', bg: '#E8F0FE' },
    compliance_aml:   { icon: <Shield size={16} />,          color: '#0047af', bg: '#E8F0FE' },
    vendors:          { icon: <ShieldCheck size={16} />,     color: '#0047af', bg: '#E8F0FE' },
    users:            { icon: <UserCog size={16} />,         color: '#0047af', bg: '#E8F0FE' },
    profiles:         { icon: <KeyRound size={16} />,        color: '#0047af', bg: '#E8F0FE' },
    settings:         { icon: <Settings size={16} />,        color: '#0047af', bg: '#E8F0FE' },
    reports:          { icon: <BarChart3 size={16} />,       color: '#0047af', bg: '#E8F0FE' },
    fne_verification: { icon: <FileSearch size={16} />,      color: '#0047af', bg: '#E8F0FE' },
};

// Action header icons
const ACTION_ICONS: Record<ActionType, React.ReactNode> = {
    view:   <Eye size={16} />,
    create: <PlusCircle size={16} />,
    edit:   <Pencil size={16} />,
    delete: <Trash2 size={16} />,
    export: <Download size={16} />,
};

interface PermissionMatrixProps {
    matrix: PermissionMatrixType;
    onChange: (resource: ResourceType, action: ActionType, checked: boolean) => void;
    readOnly?: boolean;
}

const PermissionMatrix: React.FC<PermissionMatrixProps> = ({ matrix, onChange, readOnly = false }) => {
    const handleToggle = (resource: ResourceType, action: ActionType) => {
        if (readOnly) return;
        const current = matrix[resource]?.[action] ?? false;
        onChange(resource, action, !current);
    };

    const handleToggleRow = (resource: ResourceType) => {
        if (readOnly) return;
        const actions = RESOURCE_ACTIONS[resource];
        const allChecked = actions.every(a => matrix[resource]?.[a]);
        actions.forEach(a => onChange(resource, a, !allChecked));
    };

    const handleToggleColumn = (action: ActionType) => {
        if (readOnly) return;
        const applicableResources = ALL_RESOURCES.filter(r => RESOURCE_ACTIONS[r].includes(action));
        const allChecked = applicableResources.every(r => matrix[r]?.[action]);
        applicableResources.forEach(r => onChange(r, action, !allChecked));
    };

    // Count total permissions
    let totalGranted = 0;
    let totalPossible = 0;
    ALL_RESOURCES.forEach(r => {
        RESOURCE_ACTIONS[r].forEach(a => {
            totalPossible++;
            if (matrix[r]?.[a]) totalGranted++;
        });
    });

    // Get row status for TOUT column
    const getRowStatus = (resource: ResourceType): 'all' | 'partial' | 'none' => {
        const actions = RESOURCE_ACTIONS[resource];
        const checkedCount = actions.filter(a => matrix[resource]?.[a]).length;
        if (checkedCount === actions.length) return 'all';
        if (checkedCount > 0) return 'partial';
        return 'none';
    };

    return (
        <div>
            <div style={{ overflowX: 'auto' }}>
                <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.85rem',
                }}>
                    <thead>
                        <tr>
                            <th style={{
                                textAlign: 'left',
                                padding: '0.75rem 1rem',
                                fontWeight: 700,
                                fontSize: '0.75rem',
                                color: '#6B7280',
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                borderBottom: '1px solid #F3F4F6',
                                minWidth: '200px',
                            }}>
                                Ressource
                            </th>
                            {ALL_ACTIONS.map(action => (
                                <th key={action} style={{
                                    textAlign: 'center',
                                    padding: '0.5rem 0.25rem 0.75rem',
                                    borderBottom: '1px solid #F3F4F6',
                                    minWidth: '75px',
                                }}>
                                    <button
                                        onClick={() => handleToggleColumn(action)}
                                        disabled={readOnly}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            cursor: readOnly ? 'default' : 'pointer',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            color: '#6B7280',
                                            padding: 0,
                                            margin: '0 auto',
                                        }}
                                        title={`Tout cocher / décocher : ${ACTION_LABELS[action]}`}
                                    >
                                        <span style={{ opacity: 0.7 }}>{ACTION_ICONS[action]}</span>
                                        <span style={{
                                            fontSize: '0.7rem',
                                            fontWeight: 600,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.03em',
                                        }}>
                                            {ACTION_LABELS[action]}
                                        </span>
                                    </button>
                                </th>
                            ))}
                            <th style={{
                                textAlign: 'center',
                                padding: '0.75rem 0.5rem',
                                fontWeight: 700,
                                fontSize: '0.7rem',
                                color: '#6B7280',
                                textTransform: 'uppercase',
                                letterSpacing: '0.03em',
                                borderBottom: '1px solid #F3F4F6',
                                minWidth: '60px',
                            }}>
                                Tout
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {ALL_RESOURCES.map((resource) => {
                            const actions = RESOURCE_ACTIONS[resource];
                            const resIcon = RESOURCE_ICONS[resource];
                            const rowStatus = getRowStatus(resource);

                            return (
                                <tr key={resource} style={{ borderBottom: '1px solid #F3F4F6' }}>
                                    <td style={{
                                        padding: '0.75rem 1rem',
                                        fontWeight: 600,
                                        fontSize: '0.875rem',
                                        color: '#1F2937',
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                            <div style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '8px',
                                                backgroundColor: resIcon.bg,
                                                color: resIcon.color,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                            }}>
                                                {resIcon.icon}
                                            </div>
                                            <span>{RESOURCE_LABELS[resource]}</span>
                                        </div>
                                    </td>
                                    {ALL_ACTIONS.map(action => {
                                        const isAvailable = actions.includes(action);
                                        const isChecked = matrix[resource]?.[action] ?? false;

                                        if (!isAvailable) {
                                            return (
                                                <td key={action} style={{
                                                    textAlign: 'center',
                                                    padding: '0.75rem 0.25rem',
                                                }}></td>
                                            );
                                        }

                                        return (
                                            <td key={action} style={{
                                                textAlign: 'center',
                                                padding: '0.75rem 0.25rem',
                                            }}>
                                                <button
                                                    onClick={() => handleToggle(resource, action)}
                                                    disabled={readOnly}
                                                    style={{
                                                        width: '32px',
                                                        height: '32px',
                                                        borderRadius: '8px',
                                                        border: isChecked
                                                            ? 'none'
                                                            : '2px solid #E5E7EB',
                                                        backgroundColor: isChecked
                                                            ? '#0047af'
                                                            : '#F9FAFB',
                                                        cursor: readOnly ? 'default' : 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        transition: 'all 0.15s ease',
                                                        padding: 0,
                                                        boxShadow: isChecked ? '0 1px 3px rgba(0, 71, 175, 0.3)' : 'none',
                                                    }}
                                                    title={`${ACTION_LABELS[action]} ${RESOURCE_LABELS[resource]}`}
                                                >
                                                    {isChecked && <Check size={16} color="white" strokeWidth={3} />}
                                                </button>
                                            </td>
                                        );
                                    })}
                                    {/* TOUT column */}
                                    <td style={{
                                        textAlign: 'center',
                                        padding: '0.75rem 0.25rem',
                                    }}>
                                        <button
                                            onClick={() => handleToggleRow(resource)}
                                            disabled={readOnly}
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '8px',
                                                border: rowStatus === 'none' ? '2px solid #E5E7EB' : 'none',
                                                backgroundColor: rowStatus === 'all'
                                                    ? '#06874a'
                                                    : rowStatus === 'partial'
                                                        ? '#F59E0B'
                                                        : '#F9FAFB',
                                                cursor: readOnly ? 'default' : 'pointer',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                transition: 'all 0.15s ease',
                                                padding: 0,
                                                boxShadow: rowStatus !== 'none' ? '0 1px 3px rgba(0,0,0,0.15)' : 'none',
                                            }}
                                            title={`Tout cocher / décocher : ${RESOURCE_LABELS[resource]}`}
                                        >
                                            {rowStatus === 'all' && <Check size={16} color="white" strokeWidth={3} />}
                                            {rowStatus === 'partial' && <Minus size={16} color="white" strokeWidth={3} />}
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Footer with stats and legend */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem 1.25rem',
                borderTop: '1px solid #F3F4F6',
                fontSize: '0.8rem',
                color: '#6B7280',
            }}>
                <span style={{ fontWeight: 500 }}>
                    {totalGranted} permissions attribuées sur {totalPossible} possibles
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                        <div style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '4px',
                            backgroundColor: '#0047af',
                        }} />
                        <span style={{ fontWeight: 500 }}>Accordé</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                        <div style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '4px',
                            border: '2px solid #E5E7EB',
                            backgroundColor: '#F9FAFB',
                        }} />
                        <span style={{ fontWeight: 500 }}>Non accordé</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PermissionMatrix;
