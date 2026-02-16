import React, { useState, useEffect } from 'react';
import { X, Shield } from 'lucide-react';
import { Profile } from '../../../../types/permissions';

interface ProfileFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: { name: string; description: string }) => void;
    profile?: Profile | null;
    isLoading?: boolean;
}

const ProfileFormModal: React.FC<ProfileFormModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    profile,
    isLoading = false,
}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    const isEditMode = !!profile;

    useEffect(() => {
        if (profile) {
            setName(profile.name);
            setDescription(profile.description || '');
        } else {
            setName('');
            setDescription('');
        }
    }, [profile, isOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSubmit({ name: name.trim(), description: description.trim() });
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            backdropFilter: 'blur(4px)',
        }}>
            <div style={{
                backgroundColor: 'white',
                borderRadius: '16px',
                padding: '1.75rem',
                width: '100%',
                maxWidth: '480px',
                boxShadow: '0 20px 60px rgba(0, 0, 0, 0.15)',
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '1.5rem',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                        <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            backgroundColor: '#E8F0FE',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}>
                            <Shield size={18} color="#0047af" />
                        </div>
                        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#1F2937' }}>
                            {isEditMode ? 'Modifier le profil' : 'Nouveau profil'}
                        </h2>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '0.375rem',
                            color: '#9CA3AF',
                            borderRadius: '8px',
                            transition: 'color 0.15s ease',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.color = '#374151'; }}
                        onMouseLeave={e => { e.currentTarget.style.color = '#9CA3AF'; }}
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: '1.125rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.825rem',
                            fontWeight: 600,
                            marginBottom: '0.375rem',
                            color: '#374151',
                        }}>
                            Nom du profil <span style={{ color: '#0047af' }}>*</span>
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Ex: Manager Commercial"
                            disabled={isEditMode && profile?.is_default}
                            required
                            style={{
                                width: '100%',
                                padding: '0.65rem 0.875rem',
                                borderRadius: '10px',
                                border: '1px solid #E5E7EB',
                                fontSize: '0.875rem',
                                color: '#1F2937',
                                backgroundColor: isEditMode && profile?.is_default ? '#F9FAFB' : 'white',
                                outline: 'none',
                                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                                boxSizing: 'border-box',
                            }}
                            onFocus={e => {
                                e.currentTarget.style.borderColor = '#0047af';
                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 71, 175, 0.1)';
                            }}
                            onBlur={e => {
                                e.currentTarget.style.borderColor = '#E5E7EB';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        />
                        {isEditMode && profile?.is_default && (
                            <p style={{ fontSize: '0.725rem', color: '#9CA3AF', marginTop: '0.375rem' }}>
                                Le nom d'un profil par défaut ne peut pas être modifié.
                            </p>
                        )}
                    </div>

                    <div style={{ marginBottom: '1.75rem' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.825rem',
                            fontWeight: 600,
                            marginBottom: '0.375rem',
                            color: '#374151',
                        }}>
                            Description
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Description du profil..."
                            rows={3}
                            style={{
                                width: '100%',
                                padding: '0.65rem 0.875rem',
                                borderRadius: '10px',
                                border: '1px solid #E5E7EB',
                                fontSize: '0.875rem',
                                color: '#1F2937',
                                resize: 'vertical',
                                outline: 'none',
                                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                                boxSizing: 'border-box',
                                fontFamily: 'inherit',
                            }}
                            onFocus={e => {
                                e.currentTarget.style.borderColor = '#0047af';
                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 71, 175, 0.1)';
                            }}
                            onBlur={e => {
                                e.currentTarget.style.borderColor = '#E5E7EB';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{
                                padding: '0.575rem 1.25rem',
                                borderRadius: '10px',
                                border: '1px solid #E5E7EB',
                                backgroundColor: 'white',
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                                fontWeight: 500,
                                color: '#6B7280',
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
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading || !name.trim()}
                            style={{
                                padding: '0.575rem 1.5rem',
                                borderRadius: '10px',
                                border: 'none',
                                backgroundColor: isLoading || !name.trim() ? '#B3CCEF' : '#0047af',
                                color: 'white',
                                fontSize: '0.85rem',
                                cursor: isLoading || !name.trim() ? 'not-allowed' : 'pointer',
                                fontWeight: 600,
                                boxShadow: isLoading || !name.trim() ? 'none' : '0 2px 8px rgba(0, 71, 175, 0.3)',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            {isLoading ? 'Enregistrement...' : isEditMode ? 'Modifier' : 'Créer'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProfileFormModal;
