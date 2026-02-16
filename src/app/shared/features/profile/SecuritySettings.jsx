import React, { useState } from 'react';
import Card from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import Button from '../../../../components/ui/Button';
import { Lock, ShieldAlert } from 'lucide-react';
import Spinner from '../../../../components/ui/Spinner';
import profileService from '../../../../services/profileService';
import adminProfileService from '../../../../services/adminProfileService';
import { useNotifications } from '../../../../context/NotificationContext';
import { useAuth } from '../../../../auth/AuthProvider';

const SecuritySettings = () => {
    const { isAdmin: checkIsAdmin } = useAuth();
    const { showSuccess, showError } = useNotifications();
    const [saving, setSaving] = useState(false);
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });
    const [errors, setErrors] = useState({});

    // Detect if user is admin using auth context function
    const isAdmin = checkIsAdmin();

    const validatePassword = () => {
        const newErrors = {};

        if (!passwordData.currentPassword) {
            newErrors.currentPassword = 'Le mot de passe actuel est requis';
        }

        if (!passwordData.newPassword) {
            newErrors.newPassword = 'Le nouveau mot de passe est requis';
        } else if (passwordData.newPassword.length < 8) {
            newErrors.newPassword = 'Le mot de passe doit contenir au moins 8 caractères';
        }

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            newErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleChangePassword = async () => {
        if (!validatePassword()) {
            return;
        }

        try {
            setSaving(true);

            const passwordPayload = {
                current_password: passwordData.currentPassword,
                password: passwordData.newPassword,
                password_confirmation: passwordData.confirmPassword,
            };

            if (isAdmin) {
                await adminProfileService.changePassword(passwordPayload);
            } else {
                await profileService.changePassword(passwordPayload);
            }

            showSuccess('Mot de passe mis à jour avec succès');
            setPasswordData({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });
            setErrors({});
        } catch (err) {
            showError(err.message || 'Erreur lors de la mise à jour du mot de passe');
            if (err.message?.includes('incorrect')) {
                setErrors({ currentPassword: 'Mot de passe actuel incorrect' });
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <Card style={{ padding: '2rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '2rem', color: 'var(--text-main)' }}>Mot de passe</h3>
                <div style={{ display: 'grid', gap: '1.5rem' }}>
                    <div>
                        <Input
                            label="Mot de passe actuel"
                            type="password"
                            icon={<Lock size={18} />}
                            value={passwordData.currentPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                        />
                        {errors.currentPassword && (
                            <p style={{ color: 'var(--danger)', fontSize: '0.875rem', marginTop: '0.25rem' }}>{errors.currentPassword}</p>
                        )}
                    </div>
                    <div>
                        <Input
                            label="Nouveau mot de passe"
                            type="password"
                            icon={<Lock size={18} />}
                            value={passwordData.newPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        />
                        {errors.newPassword && (
                            <p style={{ color: 'var(--danger)', fontSize: '0.875rem', marginTop: '0.25rem' }}>{errors.newPassword}</p>
                        )}
                    </div>
                    <div>
                        <Input
                            label="Confirmer le nouveau mot de passe"
                            type="password"
                            icon={<Lock size={18} />}
                            value={passwordData.confirmPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        />
                        {errors.confirmPassword && (
                            <p style={{ color: 'var(--danger)', fontSize: '0.875rem', marginTop: '0.25rem' }}>{errors.confirmPassword}</p>
                        )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                        <button
                            className="btn btn-outline"
                            onClick={handleChangePassword}
                            disabled={saving}
                        >
                            {saving ? <Spinner size="sm" color="current" /> : null}
                            Mettre à jour le mot de passe
                        </button>
                    </div>
                </div>
            </Card>

            <Card style={{ padding: '1.5rem', border: '1px solid #FECACA', backgroundColor: '#FEF2F2' }}>
                <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'start' }}>
                    <div style={{ color: '#DC2626', padding: '0.75rem', backgroundColor: '#FEE2E2', borderRadius: '50%' }}>
                        <ShieldAlert size={24} />
                    </div>
                    <div>
                        <h4 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#991B1B', marginBottom: '0.5rem' }}>Double Authentification (2FA)</h4>
                        <p style={{ fontSize: '0.9rem', color: '#B91C1C', marginBottom: '1.5rem', lineHeight: '1.5' }}>
                            Ajoutez une couche de sécurité supplémentaire à votre compte en activant la vérification par SMS ou App.
                        </p>
                        <button className="btn" style={{ backgroundColor: '#DC2626', border: 'none', color: 'white', fontWeight: '600' }}>Activer la 2FA</button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default SecuritySettings;
