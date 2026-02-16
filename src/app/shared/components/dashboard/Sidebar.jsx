import React from 'react';
import logo from '../../../../assets/logo.png';
import { NavLink, useLocation } from 'react-router-dom';
import {
    LayoutDashboard, FileText, Users, CreditCard, Settings,
    FileCheck, ShieldCheck, Wallet, TrendingUp, Shield, UserCog, KeyRound
} from 'lucide-react';

import { useAuth } from '../../../../auth/AuthProvider';
import { menuKeys, rolePermissions, userRoles, isAdminRole } from '../../../../types/roles';

/**
 * Sidebar Component with RBAC
 * 
 * Dynamically displays menu items based on user role and current area (vendor/admin).
 * Uses the access control matrix defined in types/roles.ts.
 */
const Sidebar = () => {
    const { user } = useAuth();
    const location = useLocation();

    // Determine current area and base path
    const isAdminArea = location.pathname.startsWith('/admin');
    const basePath = isAdminArea ? '/admin/dashboard' : '/dashboard';

    // Default to VENDOR if no user/role found (safe fallback)
    const userRole = user?.role || userRoles.VENDOR;
    const allowedKeys = rolePermissions[userRole] || [];

    // Define all menu items with their keys, icons, and paths
    const allMenuItems = [
        { type: 'header', label: 'PRINCIPAL', key: null },
        {
            icon: <LayoutDashboard size={20} />,
            label: 'Tableau de bord',
            path: `${basePath}`,
            key: menuKeys.DASHBOARD
        },

        { type: 'header', label: 'GESTION', key: null },
        {
            icon: <Users size={20} />,
            label: 'Clients',
            path: `${basePath}/clients`,
            key: menuKeys.CLIENTS
        },
        {
            icon: <FileText size={20} />,
            label: 'Factures',
            path: `${basePath}/invoices`,
            key: menuKeys.INVOICES
        },
        {
            icon: <FileText size={20} />,
            label: 'Devis',
            path: `${basePath}/quotes`,
            key: menuKeys.QUOTES
        },
        {
            icon: <FileCheck size={20} />,
            label: 'Proformas',
            path: `${basePath}/proformas`,
            key: menuKeys.PROFORMAS
        },

        { type: 'header', label: 'FINANCE', key: null },
        {
            icon: <CreditCard size={20} />,
            label: 'Paiements',
            path: `${basePath}/payments`,
            key: menuKeys.PAYMENTS
        },
        {
            icon: <Wallet size={20} />,
            label: 'Commissions',
            path: `${basePath}/commissions`,
            key: menuKeys.COMMISSIONS
        },
        {
            icon: <TrendingUp size={20} />,
            label: 'Reversements',
            path: `${basePath}/payouts`,
            key: menuKeys.PAYOUTS
        },

        { type: 'header', label: 'CONFORMITÉ', key: null },
        {
            icon: <Shield size={20} />,
            label: 'Conformité AML',
            path: `${basePath}/compliance/aml`,
            key: menuKeys.CONFORMITE_AML
        },
        {
            icon: <FileText size={20} />,
            label: 'Vérification FNE',
            path: `${basePath}/fne-verification`,
            key: menuKeys.VERIFICATION_FNE
        },

        { type: 'header', label: 'ADMINISTRATION', key: null },
        {
            icon: <UserCog size={20} />,
            label: 'Gestion Utilisateurs',
            path: `${basePath}/users`,
            key: menuKeys.GESTION_UTILISATEURS
        },
        {
            icon: <KeyRound size={20} />,
            label: 'Profils & Droits',
            path: `${basePath}/profiles`,
            key: menuKeys.GESTION_PROFILS
        },
        {
            icon: <ShieldCheck size={20} />,
            label: 'Gestion Vendeurs',
            path: `${basePath}/vendors`,
            key: menuKeys.GESTION_VENDEURS
        },
        {
            icon: <Settings size={20} />,
            label: 'Configuration',
            path: `${basePath}/config`,
            key: menuKeys.CONFIGURATION
        },
        {
            icon: <TrendingUp size={20} />,
            label: 'Reporting Global',
            path: `${basePath}/reporting`,
            key: menuKeys.REPORTING_GLOBAL
        },

        /*
        { type: 'separator' },
        {
            icon: <Settings size={20} />,
            label: 'Paramètres',
            path: `${basePath}/settings`,
            key: menuKeys.SETTINGS
        },
        */
    ];

    // Filter menu items based on user permissions
    // Include headers only if they have at least one visible child
    const menuItems = allMenuItems.filter((item, index, array) => {
        if (item.type === 'header') {
            // Check next items until next header or end
            let hasVisibleChild = false;
            for (let i = index + 1; i < array.length; i++) {
                if (array[i].type === 'header' || array[i].type === 'separator') break;
                if (allowedKeys.includes(array[i].key)) {
                    hasVisibleChild = true;
                    break;
                }
            }
            return hasVisibleChild;
        }
        if (item.type === 'separator') {
            return true; // Always show separators
        }
        return allowedKeys.includes(item.key);
    });

    return (
        <aside style={{
            width: '280px',
            backgroundColor: 'var(--bg-sidebar)',
            display: 'flex',
            flexDirection: 'column',
            height: '100vh',
            position: 'fixed',
            left: 0,
            top: 0,
            zIndex: 50,
            borderRight: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: 'var(--shadow-md)'
        }}>
            {/* Brand Header */}
            <div style={{
                padding: '1.5rem',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    marginBottom: user?.vendor?.account_number ? '1rem' : 0
                }}>
                    <div style={{
                        minWidth: '55px',
                        height: '55px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        <img src={logo} alt="FNE Connect" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </div>
                </div>
                {/* Account Number for Vendors */}
                {user?.vendor?.account_number && (
                    <div style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.1)',
                        padding: '0.75rem',
                        borderRadius: 'var(--radius-md)',
                        textAlign: 'center'
                    }}>
                        <p style={{ fontSize: '0.7rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                            N° Compte
                        </p>
                        <p style={{
                            fontSize: '0.95rem',
                            fontWeight: '700',
                            color: 'white',
                            fontFamily: 'monospace',
                            letterSpacing: '0.5px'
                        }}>
                            {user.vendor.account_number}
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav style={{ flex: 1, padding: '1rem 0.75rem', overflowY: 'auto' }}>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {menuItems.map((item, index) => {
                        if (item.type === 'header') {
                            return (
                                <li key={`header-${index}`} style={{
                                    fontSize: '0.7rem',
                                    fontWeight: '700',
                                    color: 'rgba(255, 255, 255, 0.4)',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                    padding: '1rem 0.75rem 0.5rem',
                                    marginTop: index > 0 ? '0.25rem' : '0'
                                }}>
                                    {item.label}
                                </li>
                            );
                        }

                        if (item.type === 'separator') {
                            return (
                                <li key={`separator-${index}`} style={{
                                    height: '1px',
                                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                    margin: '0.5rem 0'
                                }}></li>
                            );
                        }

                        return (
                            <li key={item.path}>
                                <NavLink
                                    to={item.path}
                                    end={item.key === menuKeys.DASHBOARD}
                                    style={({ isActive }) => ({
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.625rem 0.75rem',
                                        borderRadius: 'var(--radius-lg)',
                                        textDecoration: 'none',
                                        fontSize: '0.875rem',
                                        fontWeight: isActive ? '600' : '500',
                                        color: isActive ? 'white' : 'rgba(255, 255, 255, 0.7)',
                                        backgroundColor: isActive ? 'var(--primary)' : 'transparent',
                                        transition: 'all var(--transition-normal)',
                                        position: 'relative',
                                        overflow: 'hidden',
                                        cursor: 'pointer'
                                    })}
                                    onMouseEnter={(e) => {
                                        if (!e.currentTarget.classList.contains('active')) {
                                            e.currentTarget.style.backgroundColor = 'var(--bg-sidebar-hover)';
                                            e.currentTarget.style.transform = 'translateX(4px)';
                                        }
                                    }}
                                    onMouseLeave={(e) => {
                                        if (!e.currentTarget.classList.contains('active')) {
                                            e.currentTarget.style.backgroundColor = 'transparent';
                                            e.currentTarget.style.transform = 'translateX(0)';
                                        }
                                    }}
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', transition: 'transform var(--transition-normal)' }}>
                                        {item.icon}
                                    </span>
                                    {item.label}
                                </NavLink>
                            </li>
                        );
                    })}
                </ul>
            </nav>
        </aside>
    );
};

export default Sidebar;
