import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, MoreVertical, Edit2, Trash2, Filter, Shield, User, Download, Lock, AlertCircle, RefreshCw } from 'lucide-react';
import { useNotifications } from '../../../../context/NotificationContext';
import userAdminService from '../../../../services/userAdminService';
import Card from '../../../../components/ui/Card';
import Button from '../../../../components/ui/Button';
import PageLoader from '../../../../components/ui/PageLoader';

import { userRoles, roleLabels } from '../../../../types/roles';
import AddUserModal from './AddUserModal';
import DataTable from '../../../../components/ui/DataTable/DataTable';
import showAlert from '../../../../utils/sweetAlert';

// Helper to get role badge color
const getRoleBadgeStyle = (role) => {
    switch (role) {
        case userRoles.ADMIN:
        case 'super_admin':
        case 'admin': return { bg: 'rgba(239, 68, 68, 0.1)', text: '#ef4444' }; // Red
        case userRoles.COMPLIANCE:
        case 'compliance': return { bg: 'rgba(139, 92, 246, 0.1)', text: '#8b5cf6' }; // Purple
        case userRoles.FINANCE:
        case 'finance': return { bg: 'rgba(234, 179, 8, 0.1)', text: '#eab308' }; // Yellow
        case userRoles.SUPPORT:
        case 'support': return { bg: 'rgba(249, 115, 22, 0.1)', text: '#f97316' }; // Orange
        case userRoles.AUDITOR:
        case 'auditor': return { bg: 'rgba(107, 114, 128, 0.1)', text: '#6b7280' }; // Gray
        default: return { bg: 'rgba(57, 180, 154, 0.1)', text: '#059669' }; // Green (Vendor)
    }
};

// Map backend roles to frontend role labels
const getRoleLabel = (role) => {
    const roleMap = {
        'super_admin': 'Super Admin',
        'admin': 'Administrateur',
        'finance': 'Finance',
        'compliance': 'Conformité',
        'support': 'Support',
        'auditor': 'Auditeur'
    };
    return roleMap[role] || roleLabels[role] || role;
};

const UserListPage = () => {
    const navigate = useNavigate();
    const { showSuccess, showError } = useNotifications();

    // State
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [roleFilter, setRoleFilter] = useState('all');
    const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 20
    });

    // Fetch users
    const fetchUsers = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const filters = {
                role: roleFilter !== 'all' ? roleFilter : undefined,
                page,
                per_page: pagination.perPage
            };

            const response = await userAdminService.getAdmins(filters);

            // Transform users for display
            const transformedUsers = response.data.map(user => ({
                id: user.id,
                accountNumber: user.account_number || `ADM-${user.id.toString().padStart(6, '0')}`,
                name: user.name,
                email: user.email,
                phone: user.phone || 'N/A',
                role: user.role,
                statut_compte: user.status === 'active' ? 'actif' : 'suspendu',
                date_creation: user.created_at,
                last_login_at: user.last_login_at,
                _original: user
            }));

            setUsers(transformedUsers);
            setPagination({
                currentPage: response.current_page,
                lastPage: response.last_page,
                total: response.total,
                perPage: response.per_page
            });
        } catch (err) {
            console.error('Failed to fetch users:', err);
            setError(err.message || 'Impossible de charger les utilisateurs');
        } finally {
            setLoading(false);
        }
    }, [roleFilter, pagination.perPage]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleDelete = async (id) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer cet utilisateur ?',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(id);
            try {
                await userAdminService.delete(id);
                setUsers(users.filter(u => u.id !== id));
                showSuccess('Utilisateur supprimé avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handleSaveUser = async (userData) => {
        try {
            if (userData.id) {
                // Update
                await userAdminService.update(userData.id, userData);
                fetchUsers(pagination.currentPage);
                showSuccess('Utilisateur mis à jour avec succès');
            } else {
                // Create
                await userAdminService.create(userData);
                fetchUsers(pagination.currentPage);
                showSuccess('Utilisateur créé avec succès');
            }
            setIsAddUserModalOpen(false);
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'opération');
        }
    };

    const handleOpenAddModal = () => {
        setSelectedUser(null);
        setIsAddUserModalOpen(true);
    };

    const handleOpenEditModal = (user) => {
        setSelectedUser(user);
        setIsAddUserModalOpen(true);
    };

    const handlePageChange = (page) => {
        fetchUsers(page);
    };

    const columns = [
        {
            key: 'accountNumber',
            label: 'N° Compte',
            sortable: true,
            render: (row) => (
                <span style={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'var(--primary)' }}>
                    {row.accountNumber || '-'}
                </span>
            )
        },
        {
            key: 'name',
            label: 'Utilisateur',
            sortable: true,
            render: (row) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--primary-light)',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.875rem',
                        fontWeight: '600'
                    }}>
                        {row.name?.charAt(0) || 'U'}
                    </div>
                    <div>
                        <p style={{ fontWeight: '500', color: 'var(--text-main)', margin: 0 }}>{row.name}</p>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0 }}>
                            Créé le {row.date_creation ? new Date(row.date_creation).toLocaleDateString() : '-'}
                        </p>
                    </div>
                </div>
            )
        },
        {
            key: 'role',
            label: 'Rôle',
            sortable: true,
            render: (row) => {
                const roleStyle = getRoleBadgeStyle(row.role);
                return (
                    <span style={{
                        padding: '0.25rem 0.75rem',
                        borderRadius: '9999px',
                        backgroundColor: roleStyle.bg,
                        color: roleStyle.text,
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                    }}>
                        {(row.role === userRoles.ADMIN || row.role === 'admin' || row.role === 'super_admin') && <Shield size={12} />}
                        {getRoleLabel(row.role)}
                    </span>
                );
            }
        },
        {
            key: 'email',
            label: 'Contact',
            render: (row) => (
                <div style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                    <div>{row.email}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{row.phone}</div>
                </div>
            )
        },
        {
            key: 'statut_compte',
            label: 'Statut',
            sortable: true,
            render: (row) => (
                <span style={{
                    padding: '0.25rem 0.75rem',
                    borderRadius: '9999px',
                    backgroundColor: row.statut_compte === 'actif' ? 'rgba(57, 180, 154, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    color: row.statut_compte === 'actif' ? '#059669' : '#ef4444',
                    fontSize: '0.75rem',
                    fontWeight: '600'
                }}>
                    {row.statut_compte === 'actif' ? 'Actif' : 'Suspendu'}
                </span>
            )
        }
    ];

    const actions = [
        {
            label: 'Modifier',
            icon: <Edit2 size={16} />,
            onClick: (row) => handleOpenEditModal(row)
        },
        {
            label: 'Supprimer',
            icon: <Trash2 size={16} />,
            variant: 'danger',
            onClick: (row) => handleDelete(row.id)
        }
    ];

    // Loading state
    if (loading && users.length === 0) {
        return <PageLoader message="Chargement des utilisateurs" />;
    }

    // Error state
    if (error && users.length === 0) {
        return (
            <div className="fade-in">
                <div className="flex-between" style={{ marginBottom: '2rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                            Gestion des Utilisateurs
                        </h1>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                            Gérez les accès et les comptes de la plateforme.
                        </p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchUsers()}
                        loading={loading}
                        icon={<RefreshCw size={18} />}
                    >
                        Réessayer
                    </Button>
                </Card>
            </div>
        );
    }

    return (
        <div className="fade-in">
            {/* Header */}
            <div className="flex-between" style={{ marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                        Gestion des Utilisateurs
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        Gérez les accès et les comptes de la plateforme. ({pagination.total} utilisateurs)
                    </p>
                </div>
                <button
                    onClick={handleOpenAddModal}
                    className="btn btn-primary"
                    style={{ padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                    <Plus size={18} />
                    Nouvel Utilisateur
                </button>
            </div>


            <DataTable
                columns={columns}
                data={users}
                actions={actions}
                searchPlaceholder="Rechercher par nom, email ou téléphone..."
                selectable
                renderToolbar={
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Filter size={16} color="var(--text-secondary)" />
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            style={{
                                padding: '0.5rem',
                                borderRadius: 'var(--radius-md)',
                                border: '1px solid var(--border-color)',
                                fontSize: '0.875rem',
                                backgroundColor: 'white',
                                minWidth: '150px'
                            }}
                        >
                            <option value="all">Tous les rôles</option>
                            <option value="super_admin">Super Admin</option>
                            <option value="admin">Administrateur</option>
                            <option value="finance">Finance</option>
                            <option value="compliance">Conformité</option>
                            <option value="support">Support</option>
                            <option value="auditor">Auditeur</option>
                        </select>
                    </div>
                }
            />

            {/* Pagination */}
            {pagination.lastPage > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={pagination.currentPage <= 1 || loading}
                    >
                        Précédent
                    </button>
                    <span style={{ display: 'flex', alignItems: 'center', padding: '0 1rem', color: 'var(--text-muted)' }}>
                        Page {pagination.currentPage} sur {pagination.lastPage}
                    </span>
                    <button
                        className="btn btn-light"
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={pagination.currentPage >= pagination.lastPage || loading}
                    >
                        Suivant
                    </button>
                </div>
            )}

            <AddUserModal
                isOpen={isAddUserModalOpen}
                onClose={() => setIsAddUserModalOpen(false)}
                onSave={handleSaveUser}
                user={selectedUser}
            />
        </div>
    );
};

export default UserListPage;
