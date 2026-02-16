import React, { useState, useEffect, useCallback } from 'react';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import PageLoader from '../../../components/ui/PageLoader';
import ClientTable from '../../../app/shared/features/clients/ClientTable';
import { Plus, Search, AlertCircle, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useDashboardPath } from '../../../hooks/useDashboardPath';
import { useNotifications } from '../../../context/NotificationContext';
import { useAuth } from '../../../auth/AuthProvider';
import { isAdminRole } from '../../../types/roles';
import ClientModal from '../../../app/shared/features/clients/ClientModal';
import clientService from '../../../services/clientService';

import showAlert from '../../../utils/sweetAlert';

const ClientListPage = () => {
    const { basePath } = useDashboardPath();
    const navigate = useNavigate();
    const { showSuccess, showError } = useNotifications();
    const { user } = useAuth();
    const isAdmin = user && isAdminRole(user.role);

    // State
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [pagination, setPagination] = useState({
        currentPage: 1,
        lastPage: 1,
        total: 0,
        perPage: 20
    });

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedClientId, setSelectedClientId] = useState(null);
    const [isViewOnly, setIsViewOnly] = useState(false);
    const [deleting, setDeleting] = useState(null); // Track which client is being deleted

    // Fetch clients
    const fetchClients = useCallback(async (page = 1) => {
        try {
            setLoading(true);
            setError(null);

            const response = await clientService.getAll({
                search: searchTerm || undefined,
                page,
                per_page: pagination.perPage
            });

            // Transform API response to match component expectations
            const transformedClients = response.data.map(client => ({
                id: client.id,
                name: client.name,
                phone: client.phone || '',
                email: client.email || '',
                location: client.address ? `${client.address}${client.city ? `, ${client.city}` : ''}` : '',
                type: client.type === 'entreprise' ? 'Entreprise' : 'Particulier',
                invoicesCount: client.invoices_count || 0,
                _original: client
            }));

            setClients(transformedClients);
            setPagination({
                currentPage: response.current_page,
                lastPage: response.last_page,
                total: response.total,
                perPage: response.per_page
            });
        } catch (err) {
            console.error('Failed to fetch clients:', err);
            setError(err.message || 'Impossible de charger les clients');
        } finally {
            setLoading(false);
        }
    }, [searchTerm, pagination.perPage]);

    useEffect(() => {
        fetchClients();
    }, [fetchClients]);

    const handleSearch = (e) => {
        e.preventDefault();
        fetchClients(1);
    };

    const handleView = (client) => {
        setSelectedClientId(client.id);
        setIsViewOnly(true);
        setIsModalOpen(true);
    };

    const handleEdit = (client) => {
        setSelectedClientId(client.id);
        setIsViewOnly(false);
        setIsModalOpen(true);
    };

    const handleNewClient = () => {
        setSelectedClientId(null);
        setIsViewOnly(false);
        setIsModalOpen(true);
    };

    const handleClientSuccess = (clientData) => {
        setIsModalOpen(false);
        fetchClients(pagination.currentPage);
        showSuccess(selectedClientId ? 'Client modifié avec succès' : 'Client créé avec succès');
    };

    const handleDelete = async (client) => {
        const result = await showAlert.confirm(
            'Suppression',
            'Êtes-vous sûr de vouloir supprimer ce client ?',
            'Supprimer'
        );

        if (result.isConfirmed) {
            setDeleting(client.id);
            try {
                await clientService.delete(client.id);
                setClients(clients.filter(c => c.id !== client.id));
                showSuccess('Client supprimé avec succès');
            } catch (err) {
                showError(err.message || 'Erreur lors de la suppression');
            } finally {
                setDeleting(null);
            }
        }
    };

    const handlePageChange = (page) => {
        fetchClients(page);
    };

    // Loading state
    if (loading && clients.length === 0) {
        return <PageLoader message="Chargement des clients" />;
    }

    // Error state
    if (error && clients.length === 0) {
        return (
            <div>
                <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Clients</h1>
                        <p className="text-muted">Gérez votre base de données clients.</p>
                    </div>
                </div>
                <Card style={{ padding: '2rem', textAlign: 'center' }}>
                    <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
                    <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Erreur de chargement</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error}</p>
                    <Button
                        variant="primary"
                        onClick={() => fetchClients()}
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
        <div>
            <div className="flex-between" style={{ marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Clients</h1>
                    <p className="text-muted">Gérez votre base de données clients. ({pagination.total} clients)</p>
                </div>
                {!isAdmin && (
                    <button className="btn btn-primary" onClick={handleNewClient}>
                        <Plus size={20} /> Nouveau Client
                    </button>
                )}
            </div>

            <ClientTable
                clients={clients}
                onView={handleView}
                onEdit={isAdmin ? null : handleEdit}
                onDelete={isAdmin ? null : handleDelete}
                deletingId={deleting}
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

            <ClientModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                clientId={selectedClientId}
                isViewOnly={isViewOnly}
                onSuccess={handleClientSuccess}
            />
        </div>
    );
};

export default ClientListPage;
