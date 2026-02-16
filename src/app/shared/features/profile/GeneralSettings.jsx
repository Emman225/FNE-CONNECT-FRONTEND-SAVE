import React, { useState, useEffect, useRef } from 'react';
import Card from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import { Save, User, Mail, Phone, Camera, Trash2, Shield, Clock } from 'lucide-react';
import Spinner from '../../../../components/ui/Spinner';
import profileService from '../../../../services/profileService';
import adminProfileService from '../../../../services/adminProfileService';
import { useNotifications } from '../../../../context/NotificationContext';
import { useAuth } from '../../../../auth/AuthProvider';
import { roleLabels } from '../../../../types/roles';

const GeneralSettings = () => {
    const { user, setUser, isAdmin: checkIsAdmin } = useAuth();
    const { showSuccess, showError } = useNotifications();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const fileInputRef = useRef(null);

    // State for vendor profile
    const [vendorFormData, setVendorFormData] = useState({
        fullName: '',
        email: '',
        phone: '',
        bio: '',
        avatar: '',
        avatarUrl: '',
    });
    const vendorFileInputRef = useRef(null);

    // State for admin profile (matching UserCreatePage fields)
    const [adminFormData, setAdminFormData] = useState({
        name: '',
        email: '',
        phone: '',
        avatar: '',
        avatarUrl: '',
        status: '',
        roles: [],
        lastLoginAt: '',
    });

    // Detect if user is admin using auth context function
    const isAdmin = checkIsAdmin();

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                setLoading(true);

                if (isAdmin) {
                    // Admin profile
                    const profile = await adminProfileService.getProfile();
                    setAdminFormData({
                        name: profile.name || '',
                        email: profile.email || '',
                        phone: profile.phone || '',
                        avatar: profile.avatar || '',
                        avatarUrl: profile.avatar_url || '',
                        status: profile.status || '',
                        roles: profile.roles || [],
                        lastLoginAt: profile.last_login_at || '',
                    });
                } else {
                    // Vendor profile
                    const profile = await profileService.getProfile();
                    const userData = profile.user || profile;
                    const vendorData = profile.vendor || profile;
                    setVendorFormData({
                        fullName: userData.name || '',
                        email: userData.email || '',
                        phone: userData.phone || '',
                        bio: vendorData.company_type === 'company' ? `Dirigeant - ${vendorData.company_name}` : 'Entrepreneur individuel',
                        avatar: userData.avatar || '',
                        avatarUrl: userData.avatar_url || (userData.avatar ? `/storage/${userData.avatar}` : ''),
                    });
                }
            } catch (err) {
                console.error('Failed to fetch profile:', err);
                // Fallback to user from auth context
                if (user) {
                    if (isAdmin) {
                        setAdminFormData(prev => ({
                            ...prev,
                            name: user.name || '',
                            email: user.email || '',
                            phone: user.phone || '',
                        }));
                    } else {
                        setVendorFormData({
                            fullName: user.name || '',
                            email: user.email || '',
                            phone: user.phone || '',
                            bio: user.role || '',
                        });
                    }
                }
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, [user, isAdmin]);

    const handleVendorChange = (field, value) => {
        setVendorFormData({ ...vendorFormData, [field]: value });
    };

    const handleAdminChange = (field, value) => {
        setAdminFormData({ ...adminFormData, [field]: value });
    };

    const handleSave = async () => {
        try {
            setSaving(true);

            if (isAdmin) {
                await adminProfileService.updateProfile({
                    name: adminFormData.name,
                    email: adminFormData.email,
                    phone: adminFormData.phone,
                });
            } else {
                await profileService.updateProfile({
                    name: vendorFormData.fullName,
                    email: vendorFormData.email,
                    phone: vendorFormData.phone,
                });
            }

            showSuccess('Profil mis à jour avec succès');

            // Update user in auth context
            if (setUser && user) {
                setUser({
                    ...user,
                    name: isAdmin ? adminFormData.name : vendorFormData.fullName,
                    email: isAdmin ? adminFormData.email : vendorFormData.email,
                    phone: isAdmin ? adminFormData.phone : vendorFormData.phone,
                });
            }
        } catch (err) {
            showError(err.message || 'Erreur lors de la mise à jour du profil');
        } finally {
            setSaving(false);
        }
    };

    const handleAvatarClick = () => {
        fileInputRef.current?.click();
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            showError('Veuillez sélectionner une image valide');
            return;
        }

        // Validate file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            showError('L\'image ne doit pas dépasser 2 Mo');
            return;
        }

        try {
            setUploadingAvatar(true);
            const result = await adminProfileService.uploadAvatar(file);
            setAdminFormData(prev => ({ ...prev, avatar: result.avatar, avatarUrl: result.avatar_url }));
            showSuccess('Photo de profil mise à jour');
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'upload de la photo');
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleDeleteAvatar = async () => {
        if (!adminFormData.avatarUrl) return;

        try {
            setUploadingAvatar(true);
            await adminProfileService.deleteAvatar();
            setAdminFormData(prev => ({ ...prev, avatar: '', avatarUrl: '' }));
            showSuccess('Photo de profil supprimée');
        } catch (err) {
            showError(err.message || 'Erreur lors de la suppression');
        } finally {
            setUploadingAvatar(false);
        }
    };

    // Vendor avatar handlers
    const handleVendorAvatarClick = () => {
        vendorFileInputRef.current?.click();
    };

    const handleVendorAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            showError('Veuillez sélectionner une image valide');
            return;
        }

        // Validate file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            showError('L\'image ne doit pas dépasser 2 Mo');
            return;
        }

        try {
            setUploadingAvatar(true);
            const result = await profileService.uploadAvatar(file);
            setVendorFormData(prev => ({ ...prev, avatar: result.avatar_url, avatarUrl: result.avatar_url }));
            showSuccess('Photo de profil mise à jour');

            // Update user in auth context
            if (setUser && user) {
                setUser({
                    ...user,
                    avatar: result.avatar_url,
                    avatar_url: result.avatar_url,
                });
            }
        } catch (err) {
            showError(err.message || 'Erreur lors de l\'upload de la photo');
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleVendorDeleteAvatar = async () => {
        if (!vendorFormData.avatarUrl) return;

        try {
            setUploadingAvatar(true);
            await profileService.deleteAvatar();
            setVendorFormData(prev => ({ ...prev, avatar: '', avatarUrl: '' }));
            showSuccess('Photo de profil supprimée');

            // Update user in auth context
            if (setUser && user) {
                setUser({
                    ...user,
                    avatar: null,
                    avatar_url: null,
                });
            }
        } catch (err) {
            showError(err.message || 'Erreur lors de la suppression');
        } finally {
            setUploadingAvatar(false);
        }
    };

    const getInitials = () => {
        if (isAdmin) {
            if (adminFormData.name) {
                const parts = adminFormData.name.split(' ');
                if (parts.length >= 2) {
                    return (parts[0][0] + parts[1][0]).toUpperCase();
                }
                return adminFormData.name.substring(0, 2).toUpperCase();
            }
            return 'AD';
        } else {
            if (!vendorFormData.fullName) return 'U';
            const parts = vendorFormData.fullName.split(' ');
            if (parts.length >= 2) {
                return parts[0][0] + parts[1][0];
            }
            return vendorFormData.fullName.substring(0, 2).toUpperCase();
        }
    };

    const getRoleLabel = (role) => {
        return roleLabels[role] || role;
    };

    const getStatusLabel = (status) => {
        const labels = {
            'active': 'Actif',
            'inactive': 'Inactif',
            'suspended': 'Suspendu'
        };
        return labels[status] || status;
    };

    const getStatusColor = (status) => {
        const colors = {
            'active': { bg: '#DCFCE7', color: '#166534' },
            'inactive': { bg: '#FEF3C7', color: '#92400E' },
            'suspended': { bg: '#FEE2E2', color: '#991B1B' }
        };
        return colors[status] || { bg: '#F3F4F6', color: '#374151' };
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        try {
            return new Date(dateString).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateString;
        }
    };

    if (loading) {
        return (
            <Card className="fade-in" style={{ padding: '2rem', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
                <div style={{ textAlign: 'center' }}>
                    <Spinner size="lg" color="primary" />
                    <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Chargement du profil...</p>
                </div>
            </Card>
        );
    }

    // Admin Profile View (matching UserCreatePage structure)
    if (isAdmin) {
        const statusStyle = getStatusColor(adminFormData.status);

        return (
            <Card className="fade-in" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                    <div>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>Profil Administrateur</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Gérez vos informations personnelles.</p>
                    </div>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? <Spinner size="sm" color="white" /> : <Save size={18} />} Enregistrer
                    </button>
                </div>

                <div style={{ display: 'flex', gap: '2rem', flexDirection: 'column' }}>
                    {/* Section: Informations Personnelles */}
                    <div style={{ marginBottom: '1rem' }}>
                        <h4 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-main)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <User size={18} color="var(--primary)" />
                            Informations Personnelles
                        </h4>

                        {/* Avatar Section */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '2rem' }}>
                            <div style={{ position: 'relative' }}>
                                <div
                                    onClick={handleAvatarClick}
                                    style={{
                                        width: '80px',
                                        height: '80px',
                                        borderRadius: '50%',
                                        backgroundColor: adminFormData.avatarUrl ? 'transparent' : 'var(--primary-light)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: adminFormData.avatarUrl ? 'none' : '2px dashed var(--primary)',
                                        cursor: uploadingAvatar ? 'wait' : 'pointer',
                                        overflow: 'hidden',
                                        boxShadow: adminFormData.avatarUrl ? '0 4px 10px rgba(0,0,0,0.1)' : 'none'
                                    }}
                                >
                                    {uploadingAvatar ? (
                                        <Spinner size="lg" color="primary" />
                                    ) : adminFormData.avatarUrl ? (
                                        <img
                                            src={adminFormData.avatarUrl}
                                            alt="Avatar"
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    ) : (
                                        <User size={40} color="var(--primary)" />
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                    style={{ display: 'none' }}
                                />
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem', display: 'block', color: 'var(--text-main)' }}>
                                    Photo de profil (Optionnel)
                                </label>
                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                    <button
                                        type="button"
                                        onClick={handleAvatarClick}
                                        className="btn btn-secondary"
                                        disabled={uploadingAvatar}
                                        style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}
                                    >
                                        <Camera size={16} style={{ marginRight: '0.5rem' }} />
                                        {adminFormData.avatarUrl ? 'Changer' : 'Ajouter'}
                                    </button>
                                    {adminFormData.avatarUrl && (
                                        <button
                                            type="button"
                                            onClick={handleDeleteAvatar}
                                            className="btn btn-icon"
                                            disabled={uploadingAvatar}
                                            style={{ color: 'var(--danger)', border: '1px solid var(--border-color)', background: 'white' }}
                                            title="Supprimer"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </div>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>PNG, JPG jusqu'à 2Mo</p>
                            </div>
                        </div>

                        {/* Form Fields - matching UserCreatePage */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                                    Nom complet
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <User size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                    <input
                                        type="text"
                                        className="input-field"
                                        style={{ paddingLeft: '2.75rem' }}
                                        value={adminFormData.name}
                                        onChange={(e) => handleAdminChange('name', e.target.value)}
                                        placeholder="Ex: Jean Kouassi"
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                                    Email
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                    <input
                                        type="email"
                                        className="input-field"
                                        style={{ paddingLeft: '2.75rem' }}
                                        value={adminFormData.email}
                                        onChange={(e) => handleAdminChange('email', e.target.value)}
                                        placeholder="Ex: jean.kouassi@fne.ci"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section: Accès & Permissions */}
                    <div style={{ padding: '1.5rem', backgroundColor: 'var(--bg-main)', borderRadius: 'var(--radius-md)' }}>
                        <h4 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-main)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Shield size={18} color="var(--primary)" />
                            Accès & Permissions
                        </h4>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                                    Téléphone (Identifiant)
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <Phone size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                    <input
                                        type="tel"
                                        className="input-field"
                                        style={{ paddingLeft: '2.75rem' }}
                                        value={adminFormData.phone}
                                        onChange={(e) => handleAdminChange('phone', e.target.value)}
                                        placeholder="Ex: 0102030405"
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                                    Rôle
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', padding: '0.75rem', backgroundColor: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                                    {adminFormData.roles.length > 0 ? (
                                        adminFormData.roles.map((role, index) => (
                                            <span key={index} style={{
                                                padding: '0.35rem 0.75rem',
                                                borderRadius: '6px',
                                                backgroundColor: 'var(--primary)',
                                                color: 'white',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                            }}>
                                                {getRoleLabel(role)}
                                            </span>
                                        ))
                                    ) : (
                                        <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Aucun rôle assigné</span>
                                    )}
                                </div>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                    Le rôle ne peut être modifié que par un Super Admin
                                </p>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                                    Statut du compte
                                </label>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    padding: '0.75rem 1rem',
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: statusStyle.bg,
                                    color: statusStyle.color,
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    border: '1px solid var(--border-color)'
                                }}>
                                    <Shield size={16} />
                                    {getStatusLabel(adminFormData.status)}
                                </div>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                    Le statut ne peut être modifié que par un Super Admin
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Last Login Info */}
                    {adminFormData.lastLoginAt && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '1rem 1.25rem',
                            backgroundColor: '#F0FDF4',
                            borderRadius: 'var(--radius-lg)',
                            border: '1px solid #BBF7D0'
                        }}>
                            <Clock size={20} style={{ color: '#166534' }} />
                            <div>
                                <span style={{ fontSize: '0.875rem', color: '#166534', fontWeight: '500' }}>Dernière connexion: </span>
                                <span style={{ fontSize: '0.875rem', color: '#15803D' }}>{formatDate(adminFormData.lastLoginAt)}</span>
                            </div>
                        </div>
                    )}
                </div>
            </Card>
        );
    }

    // Vendor Profile View (Original)
    return (
        <Card className="fade-in" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>Profil Personnel</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Gérez vos informations personnelles et vos préférences.</p>
                </div>
                <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                    {saving ? <Spinner size="sm" color="white" /> : <Save size={18} />} Enregistrer
                </button>
            </div>

            <div style={{ display: 'flex', gap: '3rem', flexDirection: 'column' }}>
                {/* Photo Section */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', padding: '1.5rem', backgroundColor: 'var(--bg-main)', borderRadius: 'var(--radius-lg)' }}>
                    <div style={{ position: 'relative' }}>
                        <div
                            onClick={handleVendorAvatarClick}
                            style={{
                                width: '100px',
                                height: '100px',
                                borderRadius: '50%',
                                background: vendorFormData.avatarUrl ? 'transparent' : 'var(--gradient-dual)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontSize: '2.5rem',
                                fontWeight: '700',
                                boxShadow: '0 4px 10px rgba(0,0,0,0.1)',
                                cursor: uploadingAvatar ? 'wait' : 'pointer',
                                overflow: 'hidden',
                            }}
                        >
                            {uploadingAvatar ? (
                                <Spinner size="lg" color="primary" />
                            ) : vendorFormData.avatarUrl ? (
                                <img
                                    src={vendorFormData.avatarUrl}
                                    alt="Avatar"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                            ) : (
                                getInitials()
                            )}
                        </div>
                        <button
                            onClick={handleVendorAvatarClick}
                            disabled={uploadingAvatar}
                            style={{
                                position: 'absolute',
                                bottom: '0',
                                right: '0',
                                background: 'white',
                                border: '1px solid var(--border-color)',
                                borderRadius: '50%',
                                width: '32px',
                                height: '32px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: uploadingAvatar ? 'wait' : 'pointer',
                                boxShadow: 'var(--shadow-sm)'
                            }}
                        >
                            <Camera size={16} color="var(--text-main)" />
                        </button>
                        <input
                            ref={vendorFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleVendorAvatarChange}
                            style={{ display: 'none' }}
                        />
                    </div>
                    <div>
                        <h4 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Photo de profil</h4>
                        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1rem', maxWidth: '300px' }}>
                            Cette photo sera affichée sur votre profil et visible par les autres utilisateurs.
                        </p>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                className="btn btn-secondary"
                                style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                                onClick={handleVendorAvatarClick}
                                disabled={uploadingAvatar}
                            >
                                <Camera size={16} style={{ marginRight: '0.5rem' }} />
                                {vendorFormData.avatarUrl ? 'Changer' : 'Ajouter'}
                            </button>
                            {vendorFormData.avatarUrl && (
                                <button
                                    className="btn btn-icon"
                                    style={{ color: 'var(--danger)', border: '1px solid var(--border-color)', background: 'white' }}
                                    title="Supprimer"
                                    onClick={handleVendorDeleteAvatar}
                                    disabled={uploadingAvatar}
                                >
                                    <Trash2 size={16} />
                                </button>
                            )}
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>PNG, JPG jusqu'à 2Mo</p>
                    </div>
                </div>

                {/* Form Section */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>Nom Complet</label>
                        <div style={{ position: 'relative' }}>
                            <User size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="text"
                                className="input-field"
                                style={{ paddingLeft: '2.75rem' }}
                                value={vendorFormData.fullName}
                                onChange={(e) => handleVendorChange('fullName', e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>Email Professionnel</label>
                        <div style={{ position: 'relative' }}>
                            <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="email"
                                className="input-field"
                                style={{ paddingLeft: '2.75rem' }}
                                value={vendorFormData.email}
                                onChange={(e) => handleVendorChange('email', e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>Numéro de Téléphone</label>
                        <div style={{ position: 'relative' }}>
                            <Phone size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="tel"
                                className="input-field"
                                style={{ paddingLeft: '2.75rem' }}
                                value={vendorFormData.phone}
                                onChange={(e) => handleVendorChange('phone', e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>Poste / Rôle</label>
                        <input
                            type="text"
                            className="input-field"
                            value={vendorFormData.bio}
                            onChange={(e) => handleVendorChange('bio', e.target.value)}
                            disabled
                        />
                    </div>
                </div>
            </div>
        </Card>
    );
};

export default GeneralSettings;
