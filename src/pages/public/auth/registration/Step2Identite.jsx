import { Building2, User, Globe, Landmark } from 'lucide-react';
import toast from 'react-hot-toast';

const Step2Identite = ({ data, updateData, onNext, onBack }) => {

    // Validation Logic
    const validate = () => {
        if (!data.vendorType) {
            toast.error('Veuillez sélectionner un type de vendeur.');
            return false;
        }

        const requiredFields = {
            'B2B': ['vendorNcc', 'vendorName', 'vendorPhone', 'vendorEmail', 'contactName', 'contactFunction', 'contactPhone'],
            'B2C': ['vendorName'],
            'B2F': ['vendorName', 'currency', 'exchangeRate', 'contactName', 'contactFunction', 'contactPhone'],
            'B2G': ['vendorName', 'contactName', 'contactFunction', 'contactPhone']
        };

        const currentRequired = requiredFields[data.vendorType] || [];
        for (const field of currentRequired) {
            if (!data[field]) {
                toast.error(`Veuillez remplir le champ obligatoire : ${getFieldLabel(field)}`);
                return false;
            }
        }
        return true;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (validate()) {
            onNext();
        }
    };

    const getFieldLabel = (field) => {
        const labels = {
            vendorNcc: 'NCC du vendeur',
            vendorName: 'Nom du vendeur / Société',
            vendorPhone: 'Téléphone',
            vendorEmail: 'Email',
            currency: 'Devise',
            exchangeRate: 'Taux de change',
            contactName: 'Nom et Prénoms (Contact)',
            contactFunction: 'Fonction (Contact)',
            contactPhone: 'Téléphone (Contact)'
        };
        return labels[field] || field;
    };

    const renderVendorTypeCard = (type, icon, title, description) => (
        <div
            onClick={() => updateData({ vendorType: type })}
            style={{
                border: data.vendorType === type ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                cursor: 'pointer',
                backgroundColor: data.vendorType === type ? 'rgba(59, 130, 246, 0.05)' : 'white',
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: '1rem'
            }}
        >
            <div style={{
                color: data.vendorType === type ? 'var(--primary)' : 'var(--text-secondary)',
                backgroundColor: data.vendorType === type ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                padding: '0.75rem',
                borderRadius: '50%'
            }}>
                {icon}
            </div>
            <div>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '600', color: data.vendorType === type ? 'var(--primary)' : 'var(--text-main)' }}>{title}</h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{description}</p>
            </div>
        </div>
    );

    return (
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
            <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
                <h2 style={{
                    fontSize: '1.75rem',
                    fontWeight: '700',
                    color: 'var(--primary)',
                    marginBottom: '0.5rem'
                }}>
                    Type de Vendeur
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                    Sélectionnez votre cible principale
                </p>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                {/* Vendor Type Selection */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                    {renderVendorTypeCard('B2B', <Building2 size={24} />, 'B2B - Entreprise', 'Vente aux entreprises locales')}
                    {renderVendorTypeCard('B2C', <User size={24} />, 'B2C - Particulier', 'Vente aux particuliers')}
                    {renderVendorTypeCard('B2F', <Globe size={24} />, 'B2F - International', 'Clients à l\'étranger')}
                </div>

                {/* Conditional Fields */}
                {data.vendorType && (
                    <div style={{
                        animation: 'fadeIn 0.3s ease-in-out',
                        backgroundColor: 'var(--bg-secondary)',
                        padding: '1.5rem',
                        borderRadius: 'var(--radius-md)'
                    }}>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '1.5rem', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                            Informations requises pour {data.vendorType}
                        </h3>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>

                            {/* B2B Specific */}
                            {data.vendorType === 'B2B' && (
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label className="form-label">NCC du vendeur <span style={{ color: 'red' }}>*</span></label>
                                    <input
                                        type="text"
                                        className="input-field"
                                        placeholder="Numéro NCC"
                                        value={data.vendorNcc || ''}
                                        onChange={(e) => updateData({ vendorNcc: e.target.value })}
                                    />
                                </div>
                            )}

                            {/* Common Field: Name */}
                            <div style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label">Nom du vendeur / Société <span style={{ color: 'red' }}>*</span></label>
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder={data.vendorType === 'B2C' ? "Nom du vendeur" : "Raison sociale"}
                                    value={data.vendorName || ''}
                                    onChange={(e) => updateData({ vendorName: e.target.value })}
                                />
                            </div>

                            {/* Phone & Email - Required for B2B, Optional for others unless B2F specifics */}
                            <div>
                                <label className="form-label">
                                    Téléphone {data.vendorType === 'B2B' && <span style={{ color: 'red' }}>*</span>}
                                </label>
                                <input
                                    type="tel"
                                    className="input-field"
                                    placeholder="+225..."
                                    value={data.vendorPhone || ''}
                                    onChange={(e) => updateData({ vendorPhone: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="form-label">
                                    Email {data.vendorType === 'B2B' && <span style={{ color: 'red' }}>*</span>}
                                </label>
                                <input
                                    type="email"
                                    className="input-field"
                                    placeholder="contact@vendeur.com"
                                    value={data.vendorEmail || ''}
                                    onChange={(e) => updateData({ vendorEmail: e.target.value })}
                                />
                            </div>

                            {/* Contact Person Fields - Shown if NOT B2C */}
                            {data.vendorType !== 'B2C' && (
                                <>
                                    <div style={{ gridColumn: '1 / -1', marginTop: '1rem' }}>
                                        <h4 style={{ fontSize: '0.9rem', color: 'var(--primary)', marginBottom: '1rem', borderBottom: '1px dashed var(--border-color)', paddingBottom: '0.25rem' }}>
                                            Personne à contacter
                                        </h4>
                                    </div>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <label className="form-label">Nom et Prénoms <span style={{ color: 'red' }}>*</span></label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            placeholder="Nom complet du contact"
                                            value={data.contactName || ''}
                                            onChange={(e) => updateData({ contactName: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Fonction <span style={{ color: 'red' }}>*</span></label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            placeholder="Ex: Responsable Achats"
                                            value={data.contactFunction || ''}
                                            onChange={(e) => updateData({ contactFunction: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Téléphone <span style={{ color: 'red' }}>*</span></label>
                                        <input
                                            type="tel"
                                            className="input-field"
                                            placeholder="+225..."
                                            value={data.contactPhone || ''}
                                            onChange={(e) => updateData({ contactPhone: e.target.value })}
                                        />
                                    </div>
                                </>
                            )}

                            {/* B2F Specifics */}
                            {data.vendorType === 'B2F' && (
                                <>
                                    <div>
                                        <label className="form-label">Devise <span style={{ color: 'red' }}>*</span></label>
                                        <select
                                            className="input-field"
                                            value={data.currency || ''}
                                            onChange={(e) => updateData({ currency: e.target.value })}
                                        >
                                            <option value="">Sélectionner</option>
                                            <option value="EUR">Euro (€)</option>
                                            <option value="USD">Dollar ($)</option>
                                            <option value="GBP">Livre (£)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">Taux de change (XOF) <span style={{ color: 'red' }}>*</span></label>
                                        <input
                                            type="number"
                                            className="input-field"
                                            placeholder="Ex: 655.957"
                                            value={data.exchangeRate || ''}
                                            onChange={(e) => updateData({ exchangeRate: e.target.value })}
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* Navigation */}
                <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                    <button
                        type="button"
                        onClick={onBack}
                        className="btn btn-light"
                        style={{ padding: '0.875rem 1.5rem' }}
                    >
                        ← Retour
                    </button>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ flex: 1, padding: '0.875rem' }}
                    >
                        Continuer →
                    </button>
                </div>
            </form>
            <style>{`
                .form-label {
                    display: block;
                    margin-bottom: 0.5rem;
                    font-weight: 500;
                    font-size: 0.875rem;
                    color: var(--text-main);
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};

export default Step2Identite;
