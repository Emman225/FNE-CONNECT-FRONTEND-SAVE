import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Trash2, Save, Users, Shield, Loader2, Search, Pencil } from 'lucide-react';
import roleManagementService from '../../../../services/roleManagementService';
import {
    Profile,
    PermissionMatrix as PermissionMatrixType,
    ResourceType,
    ActionType,
    ALL_RESOURCES,
    RESOURCE_ACTIONS,
    DEFAULT_ROLE_PERMISSIONS,
} from '../../../../types/permissions';
import PermissionMatrix from './PermissionMatrix';
import ProfileFormModal from './ProfileFormModal';
import showAlert from '../../../../utils/sweetAlert';

/**
 * Construit la matrice UI à partir d'un tableau de permissions "resource.action"
 */
const buildMatrix = (permissions: string[]): PermissionMatrixType => {
    const m: PermissionMatrixType = {};
    ALL_RESOURCES.forEach(resource => {
        m[resource] = {};
        RESOURCE_ACTIONS[resource].forEach(action => {
            m[resource][action] = permissions.includes(`${resource}.${action}`);
        });
    });
    return m;
};

const ProfileManagementPage: React.FC = () => {
    const [profiles, setProfiles] = useState<Profile[]>([]);
    const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
    const [matrix, setMatrix] = useState<PermissionMatrixType>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
    const [hasChanges, setHasChanges] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Filter profiles by search
    const filteredProfiles = useMemo(() => {
        if (!searchQuery.trim()) return profiles;
        const q = searchQuery.toLowerCase();
        return profiles.filter(p =>
            p.name.toLowerCase().includes(q) ||
            (p.description && p.description.toLowerCase().includes(q))
        );
    }, [profiles, searchQuery]);

    // Load all profiles
    const loadProfiles = useCallback(async () => {
        try {
            setLoading(true);
            const data = await roleManagementService.getAll();
            setProfiles(data);
        } catch (error) {
            console.error('Failed to load profiles:', error);
            showAlert.error('Erreur', 'Impossible de charger les profils');
        } finally {
            setLoading(false);
        }
    }, []);

    // Load selected profile details (with permissions matrix)
    const loadProfileDetail = useCallback(async (profileId: number) => {
        try {
            const detail = await roleManagementService.getById(profileId);
            setSelectedProfile(detail);

            // Permissions venant de l'API
            let perms = detail.permissions ?? [];
            let usingDefaults = false;

            // Si le profil n'a aucune permission côté backend,
            // on pré-remplit avec les valeurs par défaut définies
            if (perms.length === 0) {
                const roleName = detail.name.toLowerCase().replace(/\s+/g, '_');
                const defaults = DEFAULT_ROLE_PERMISSIONS[roleName];
                if (defaults) {
                    perms = defaults;
                    usingDefaults = true;
                }
            }

            setMatrix(buildMatrix(perms));
            // Si on utilise les defaults, marquer comme modifié pour permettre la sauvegarde
            setHasChanges(usingDefaults);
        } catch (error) {
            console.error('Failed to load profile detail:', error);
            showAlert.error('Erreur', 'Impossible de charger le détail du profil');
        }
    }, []);

    useEffect(() => {
        loadProfiles();
    }, [loadProfiles]);

    // Auto-select first profile after loading
    useEffect(() => {
        if (profiles.length > 0 && !selectedProfile) {
            loadProfileDetail(profiles[0].id);
        }
    }, [profiles, selectedProfile, loadProfileDetail]);

    const handleSelectProfile = (profile: Profile) => {
        if (hasChanges) {
            showAlert.confirm(
                'Modifications non sauvegardées',
                'Vous avez des modifications non sauvegardées. Voulez-vous les abandonner ?',
                'Oui, abandonner',
                'Continuer'
            ).then(result => {
                if (result.isConfirmed) {
                    loadProfileDetail(profile.id);
                }
            });
        } else {
            loadProfileDetail(profile.id);
        }
    };

    const handleMatrixChange = (resource: ResourceType, action: ActionType, checked: boolean) => {
        setMatrix(prev => ({
            ...prev,
            [resource]: {
                ...prev[resource],
                [action]: checked,
            },
        }));
        setHasChanges(true);
    };

    const handleSavePermissions = async () => {
        if (!selectedProfile) return;

        try {
            setSaving(true);
            // Convert matrix to permissions array
            const permissions: string[] = [];
            ALL_RESOURCES.forEach(resource => {
                RESOURCE_ACTIONS[resource].forEach(action => {
                    if (matrix[resource]?.[action]) {
                        permissions.push(`${resource}.${action}`);
                    }
                });
            });

            await roleManagementService.updatePermissions(selectedProfile.id, permissions);
            setHasChanges(false);

            // Mettre à jour le profil sélectionné avec le nouveau compte de permissions
            setSelectedProfile(prev => prev ? {
                ...prev,
                permissions_count: permissions.length,
                permissions: permissions,
            } : null);

            showAlert.success('Succès', 'Permissions mises à jour avec succès');
            // Recharger la liste pour actualiser les compteurs
            await loadProfiles();
        } catch (error: any) {
            const msg = error?.errors
                ? Object.values(error.errors).flat().join(', ')
                : error?.message || 'Erreur lors de la sauvegarde des permissions';
            showAlert.error('Erreur', msg);
        } finally {
            setSaving(false);
        }
    };

    const handleCreateProfile = async (data: { name: string; description: string }) => {
        try {
            const newProfile = await roleManagementService.create(data);
            setIsModalOpen(false);
            await loadProfiles();
            loadProfileDetail(newProfile.id);
            showAlert.success('Succès', 'Profil créé avec succès');
        } catch (error: any) {
            const msg = error?.errors
                ? Object.values(error.errors).flat().join(', ')
                : error?.message || 'Erreur lors de la création du profil';
            showAlert.error('Erreur', msg);
        }
    };

    const handleEditProfile = async (data: { name: string; description: string }) => {
        if (!editingProfile) return;
        try {
            await roleManagementService.update(editingProfile.id, data);
            setEditingProfile(null);
            setIsModalOpen(false);
            await loadProfiles();
            if (selectedProfile?.id === editingProfile.id) {
                loadProfileDetail(editingProfile.id);
            }
            showAlert.success('Succès', 'Profil modifié avec succès');
        } catch (error: any) {
            const msg = error?.errors
                ? Object.values(error.errors).flat().join(', ')
                : error?.message || 'Erreur lors de la modification';
            showAlert.error('Erreur', msg);
        }
    };

    const handleDeleteProfile = async (profile: Profile) => {
        if (profile.is_default) {
            showAlert.error('Interdit', 'Les profils par défaut ne peuvent pas être supprimés');
            return;
        }
        if (profile.users_count > 0) {
            showAlert.error('Interdit', `Ce profil est assigné à ${profile.users_count} utilisateur(s). Réassignez-les d'abord.`);
            return;
        }

        const result = await showAlert.confirm(
            'Supprimer le profil',
            `Voulez-vous vraiment supprimer le profil "${profile.name}" ?`,
            'Oui, supprimer',
            'Annuler'
        );

        if (result.isConfirmed) {
            try {
                await roleManagementService.delete(profile.id);
                if (selectedProfile?.id === profile.id) {
                    setSelectedProfile(null);
                    setMatrix({});
                    setHasChanges(false);
                }
                await loadProfiles();
                showAlert.success('Succès', 'Profil supprimé avec succès');
            } catch (error: any) {
                const msg = error?.message || 'Erreur lors de la suppression';
                showAlert.error('Erreur', msg);
            }
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <Loader2 size={32} color="#0047af" style={{ animation: 'spin 1s linear infinite' }} />
            </div>
        );
    }

    return (
        <div style={{ padding: '1.5rem' }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1.5rem',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        backgroundColor: '#E8F0FE',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <Shield size={22} color="#0047af" />
                    </div>
                    <div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#1F2937' }}>
                            Profils & Droits
                        </h1>
                        <p style={{ color: '#6B7280', margin: '0.125rem 0 0', fontSize: '0.85rem' }}>
                            Gérez les profils et leurs permissions d'accès
                        </p>
                    </div>
                </div>
                <button
                    onClick={() => {
                        setEditingProfile(null);
                        setIsModalOpen(true);
                    }}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.625rem 1.25rem',
                        backgroundColor: '#0047af',
                        color: 'white',
                        border: 'none',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        boxShadow: '0 2px 8px rgba(0, 71, 175, 0.3)',
                        transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={e => {
                        e.currentTarget.style.backgroundColor = '#003890';
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 71, 175, 0.4)';
                    }}
                    onMouseLeave={e => {
                        e.currentTarget.style.backgroundColor = '#0047af';
                        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 71, 175, 0.3)';
                    }}
                >
                    <Plus size={18} />
                    Nouveau profil
                </button>
            </div>

            {/* Two-Panel Layout */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '320px 1fr',
                gap: '1.5rem',
                alignItems: 'start',
            }}>
                {/* Left Panel: Profile List */}
                <div style={{
                    backgroundColor: 'white',
                    borderRadius: '16px',
                    border: '1px solid #E5E7EB',
                    overflow: 'hidden',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                }}>
                    {/* Search Bar */}
                    <div style={{ padding: '0.75rem' }}>
                        <div style={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                        }}>
                            <Search size={16} color="#9CA3AF" style={{
                                position: 'absolute',
                                left: '0.75rem',
                                pointerEvents: 'none',
                            }} />
                            <input
                                type="text"
                                placeholder="Rechercher un profil..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.6rem 0.75rem 0.6rem 2.25rem',
                                    borderRadius: '10px',
                                    border: '1px solid #E5E7EB',
                                    backgroundColor: '#F9FAFB',
                                    fontSize: '0.825rem',
                                    color: '#374151',
                                    outline: 'none',
                                    transition: 'border-color 0.2s ease',
                                }}
                                onFocus={e => { e.currentTarget.style.borderColor = '#0047af'; }}
                                onBlur={e => { e.currentTarget.style.borderColor = '#E5E7EB'; }}
                            />
                        </div>
                    </div>

                    {/* Profile Cards */}
                    <div style={{ maxHeight: '600px', overflowY: 'auto', padding: '0 0.5rem 0.5rem' }}>
                        {filteredProfiles.map(profile => {
                            const isSelected = selectedProfile?.id === profile.id;
                            return (
                                <div
                                    key={profile.id}
                                    onClick={() => handleSelectProfile(profile)}
                                    style={{
                                        padding: '0.875rem',
                                        cursor: 'pointer',
                                        borderRadius: '12px',
                                        backgroundColor: isSelected ? '#F0F5FF' : 'transparent',
                                        border: isSelected
                                            ? '1.5px solid #6B9FE8'
                                            : '1.5px solid transparent',
                                        marginBottom: '0.375rem',
                                        transition: 'all 0.15s ease',
                                    }}
                                    onMouseEnter={e => {
                                        if (!isSelected) {
                                            e.currentTarget.style.backgroundColor = '#FAFAFA';
                                            e.currentTarget.style.border = '1.5px solid #F3F4F6';
                                        }
                                    }}
                                    onMouseLeave={e => {
                                        if (!isSelected) {
                                            e.currentTarget.style.backgroundColor = 'transparent';
                                            e.currentTarget.style.border = '1.5px solid transparent';
                                        }
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                                        {/* Shield Icon */}
                                        <div style={{
                                            width: '36px',
                                            height: '36px',
                                            borderRadius: '10px',
                                            backgroundColor: isSelected ? '#B3CCEF' : '#E8F0FE',
                                            color: '#0047af',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}>
                                            <Shield size={18} />
                                        </div>

                                        {/* Content */}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                                marginBottom: '0.25rem',
                                            }}>
                                                <span style={{
                                                    fontWeight: 600,
                                                    fontSize: '0.875rem',
                                                    color: '#1F2937',
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                }}>
                                                    {profile.name}
                                                </span>
                                                {profile.is_default && (
                                                    <span style={{
                                                        fontSize: '0.6rem',
                                                        fontWeight: 700,
                                                        textTransform: 'uppercase',
                                                        letterSpacing: '0.03em',
                                                        backgroundColor: '#E6F4ED',
                                                        color: '#06874a',
                                                        padding: '0.125rem 0.4rem',
                                                        borderRadius: '4px',
                                                        flexShrink: 0,
                                                    }}>
                                                        Défaut
                                                    </span>
                                                )}
                                            </div>
                                            {profile.description && (
                                                <p style={{
                                                    fontSize: '0.75rem',
                                                    color: '#9CA3AF',
                                                    margin: '0 0 0.5rem',
                                                    lineHeight: 1.3,
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}>
                                                    {profile.description}
                                                </p>
                                            )}
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                            }}>
                                                <span style={{
                                                    fontSize: '0.7rem',
                                                    fontWeight: 600,
                                                    color: '#0047af',
                                                    backgroundColor: '#E8F0FE',
                                                    padding: '0.125rem 0.5rem',
                                                    borderRadius: '6px',
                                                }}>
                                                    {profile.permissions_count} droits
                                                </span>
                                                <span style={{
                                                    fontSize: '0.7rem',
                                                    color: '#6B7280',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.2rem',
                                                }}>
                                                    <Users size={11} /> {profile.users_count}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Delete button */}
                                        {!profile.is_default && (
                                            <button
                                                onClick={e => {
                                                    e.stopPropagation();
                                                    handleDeleteProfile(profile);
                                                }}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    padding: '0.25rem',
                                                    color: '#9CA3AF',
                                                    borderRadius: '6px',
                                                    transition: 'color 0.15s ease',
                                                    flexShrink: 0,
                                                }}
                                                onMouseEnter={e => { e.currentTarget.style.color = '#EF4444'; }}
                                                onMouseLeave={e => { e.currentTarget.style.color = '#9CA3AF'; }}
                                                title="Supprimer"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                        {filteredProfiles.length === 0 && (
                            <div style={{
                                textAlign: 'center',
                                padding: '2rem 1rem',
                                color: '#9CA3AF',
                                fontSize: '0.825rem',
                            }}>
                                Aucun profil trouvé
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Panel: Permission Matrix */}
                <div style={{
                    backgroundColor: 'white',
                    borderRadius: '16px',
                    border: '1px solid #E5E7EB',
                    overflow: 'hidden',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                }}>
                    {selectedProfile ? (
                        <>
                            <div style={{
                                padding: '1rem 1.25rem',
                                borderBottom: '1px solid #F3F4F6',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <div style={{
                                        width: '38px',
                                        height: '38px',
                                        borderRadius: '10px',
                                        backgroundColor: '#E8F0FE',
                                        color: '#0047af',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}>
                                        <Shield size={20} />
                                    </div>
                                    <div>
                                        <h3 style={{
                                            margin: 0,
                                            fontSize: '1rem',
                                            fontWeight: 700,
                                            color: '#1F2937',
                                        }}>
                                            {selectedProfile.name}
                                        </h3>
                                        {selectedProfile.description && (
                                            <p style={{
                                                margin: '0.125rem 0 0',
                                                fontSize: '0.8rem',
                                                color: '#9CA3AF',
                                            }}>
                                                {selectedProfile.description}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <button
                                        onClick={() => {
                                            setEditingProfile(selectedProfile);
                                            setIsModalOpen(true);
                                        }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.375rem',
                                            padding: '0.5rem 1rem',
                                            borderRadius: '8px',
                                            border: '1px solid #E5E7EB',
                                            backgroundColor: 'white',
                                            cursor: 'pointer',
                                            fontSize: '0.8rem',
                                            fontWeight: 500,
                                            color: '#374151',
                                            transition: 'all 0.15s ease',
                                        }}
                                        onMouseEnter={e => {
                                            e.currentTarget.style.backgroundColor = '#F9FAFB';
                                            e.currentTarget.style.borderColor = '#D1D5DB';
                                        }}
                                        onMouseLeave={e => {
                                            e.currentTarget.style.backgroundColor = 'white';
                                            e.currentTarget.style.borderColor = '#E5E7EB';
                                        }}
                                    >
                                        <Pencil size={13} />
                                        Modifier
                                    </button>
                                    <button
                                        onClick={handleSavePermissions}
                                        disabled={!hasChanges || saving}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.375rem',
                                            padding: '0.5rem 1rem',
                                            borderRadius: '8px',
                                            border: 'none',
                                            backgroundColor: hasChanges ? '#06874a' : '#F3F4F6',
                                            color: hasChanges ? 'white' : '#9CA3AF',
                                            cursor: hasChanges && !saving ? 'pointer' : 'not-allowed',
                                            fontSize: '0.8rem',
                                            fontWeight: 600,
                                            boxShadow: hasChanges ? '0 2px 6px rgba(6, 135, 74, 0.3)' : 'none',
                                            transition: 'all 0.2s ease',
                                        }}
                                    >
                                        <Save size={14} />
                                        {saving ? 'Sauvegarde...' : 'Enregistrer'}
                                    </button>
                                </div>
                            </div>
                            <div style={{ padding: '0.25rem' }}>
                                <PermissionMatrix
                                    matrix={matrix}
                                    onChange={handleMatrixChange}
                                />
                            </div>
                        </>
                    ) : (
                        <div style={{
                            padding: '4rem 2rem',
                            textAlign: 'center',
                            color: '#9CA3AF',
                        }}>
                            <div style={{
                                width: '64px',
                                height: '64px',
                                borderRadius: '16px',
                                backgroundColor: '#E8F0FE',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 1rem',
                            }}>
                                <Shield size={32} color="#0047af" style={{ opacity: 0.5 }} />
                            </div>
                            <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                                Sélectionnez un profil pour voir et modifier ses permissions
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal */}
            <ProfileFormModal
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false);
                    setEditingProfile(null);
                }}
                onSubmit={editingProfile ? handleEditProfile : handleCreateProfile}
                profile={editingProfile}
            />

            {/* CSS for spinner animation */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default ProfileManagementPage;
