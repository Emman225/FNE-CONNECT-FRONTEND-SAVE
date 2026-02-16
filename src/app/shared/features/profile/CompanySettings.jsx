import React, { useState, useEffect } from 'react';
import Card from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import Button from '../../../../components/ui/Button';
import { Save, Building, FileText, MapPin, Globe, Shield } from 'lucide-react';
import Spinner from '../../../../components/ui/Spinner';
import profileService from '../../../../services/profileService';
import { useNotifications } from '../../../../context/NotificationContext';
import { useAuth } from '../../../../auth/AuthProvider';

const CompanySettings = () => {
    const { isAdmin: checkIsAdmin } = useAuth();
    const { showSuccess, showError } = useNotifications();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        companyName: '',
        ncc: '',
        taxId: '',
        address: '',
        city: '',
        country: 'Côte d\'Ivoire',
        website: '',
    });

    // Detect if user is admin using auth context function
    const isAdmin = checkIsAdmin();

    useEffect(() => {
        const fetchProfile = async () => {
            // Skip fetch for admin users
            if (isAdmin) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const profile = await profileService.getProfile();
                const vendorData = profile.vendor || profile;
                setFormData({
                    companyName: vendorData.company_name || '',
                    ncc: vendorData.registration_number || vendorData.trade_register || '',
                    taxId: vendorData.tax_id || '',
                    address: vendorData.address || '',
                    city: vendorData.city || '',
                    country: vendorData.country || 'Côte d\'Ivoire',
                    website: vendorData.website || '',
                });
            } catch (err) {
                console.error('Failed to fetch profile:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, [isAdmin]);

    const handleSave = async () => {
        if (isAdmin) return;

        try {
            setSaving(true);
            await profileService.updateCompany({
                company_name: formData.companyName,
                trade_register: formData.ncc,
                tax_id: formData.taxId,
                address: formData.address,
                city: formData.city,
                country: formData.country,
                website: formData.website,
            });
            showSuccess('Informations entreprise mises à jour avec succès');
        } catch (err) {
            showError(err.message || 'Erreur lors de la mise à jour');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Card style={{ padding: '2rem', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
                <div style={{ textAlign: 'center' }}>
                    <Spinner size="lg" color="primary" />
                    <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Chargement des informations...</p>
                </div>
            </Card>
        );
    }

    // Show different view for admin users
    if (isAdmin) {
        return (
            <Card style={{ padding: '2rem' }}>
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1.5rem'
                    }}>
                        <Shield size={40} color="white" />
                    </div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.75rem' }}>
                        Compte Administrateur
                    </h3>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto', lineHeight: '1.6' }}>
                        En tant qu'administrateur de la plateforme, vous n'avez pas d'informations d'entreprise associées à votre compte.
                        Cette section est réservée aux comptes vendeurs.
                    </p>
                </div>
            </Card>
        );
    }

    return (
        <Card style={{ padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '2rem', color: 'var(--text-main)' }}>Informations de l'Entreprise</h3>

            <div style={{ display: 'grid', gap: '1.5rem' }}>
                <Input
                    label="Raison Sociale"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    icon={<Building size={18} />}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <Input
                        label="Numéro CC (NCC)"
                        value={formData.ncc}
                        onChange={(e) => setFormData({ ...formData, ncc: e.target.value })}
                        icon={<FileText size={18} />}
                    />
                    <Input
                        label="Numéro d'Identification Fiscale"
                        value={formData.taxId}
                        onChange={(e) => setFormData({ ...formData, taxId: e.target.value })}
                        icon={<FileText size={18} />}
                    />
                </div>

                <Input
                    label="Adresse Siège Social"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    icon={<MapPin size={18} />}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <Input
                        label="Ville"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        icon={<MapPin size={18} />}
                    />
                    <Input
                        label="Pays"
                        value={formData.country}
                        onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                        icon={<Globe size={18} />}
                    />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {saving ? <Spinner size="sm" color="white" /> : <Save size={18} />} Mettre à jour
                    </button>
                </div>
            </div>
        </Card>
    );
};

export default CompanySettings;
