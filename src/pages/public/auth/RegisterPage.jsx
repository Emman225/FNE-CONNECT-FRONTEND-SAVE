import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Navbar from '../../../app/public/components/Navbar';
import RegistrationStepper from '../../../auth/components/RegistrationStepper';
import Step1Compte from './registration/Step1Compte';
import Step2Identite from './registration/Step2Identite';
import Step3Activite from './registration/Step3Activite';
import Step4Documents from './registration/Step4Documents';
import Step5Paiement from './registration/Step5Paiement';
import Step6Contrat from './registration/Step6Contrat';
import Step7Validation from './registration/Step7Validation';
import authService from '../../../services/authService';
import profileService from '../../../services/profileService';

const RegisterPage = () => {
    const navigate = useNavigate();
    const [currentStep, setCurrentStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        // Step 1 - User Account Info
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        otpCode: '',
        // Step 2 - Company & Vendor Type
        companyName: '',
        vendorType: '', // B2B, B2C, B2F, B2G
        // Informations vendeur
        vendorNcc: '',
        vendorName: '',
        vendorPhone: '',
        vendorEmail: '',
        // Personne de contact
        contactName: '',
        contactFunction: '',
        contactPhone: '',
        // B2F specific
        currency: '',
        exchangeRate: '',
        // Step 3 (Activity)
        activityNature: '', // Artisan, Commerçant... instead of TypeActivite
        activityDescription: '',
        activityStartYear: '',
        // Step 4
        cniRecto: null,
        cniVerso: null,
        cniSelfie: null,
        justificatifDomicile: null,
        // Step 5 (Payment - moved from step 5 to 6 in logic but data remains)
        selectedPlan: '', // instead of typeComptePaiement
        paymentMethod: '', // instead of telPaiement
        // Step 6 (Contract - moved to step 5 in new flow but let's keep structure flexible)
        agreements: {
            cgu: false,
            confidentialite: false,
            contratFiscal: false
        }
    });

    const updateFormData = (newData) => {
        setFormData(prev => ({ ...prev, ...newData }));
    };

    const nextStep = () => {
        setCurrentStep(prev => Math.min(prev + 1, 7));
    };

    const prevStep = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    const handleSubmit = async () => {
        if (isSubmitting) return;

        setIsSubmitting(true);

        try {
            // Map form data to backend expected format
            const registrationData = {
                // User fields
                email: formData.email,
                phone: formData.phone,
                password: formData.password,
                password_confirmation: formData.confirmPassword,

                // Required vendor fields
                company_name: formData.companyName || formData.vendorName,
                vendor_type: formData.vendorType,
                activity_type: formData.activityNature,
                activity_description: formData.activityDescription,

                // Informations vendeur (conditionnelles selon vendor_type)
                vendor_ncc: formData.vendorNcc || null,
                vendor_name: formData.vendorName,
                vendor_phone: formData.vendorPhone || null,
                vendor_email: formData.vendorEmail || null,

                // Personne de contact
                contact_name: formData.contactName || null,
                contact_function: formData.contactFunction || null,
                contact_phone: formData.contactPhone || null,

                // B2F spécifique
                currency: formData.currency || null,
                exchange_rate: formData.exchangeRate || null,

                // Contract acceptance
                contract_accepted: formData.agreements.cgu &&
                                   formData.agreements.confidentialite &&
                                   formData.agreements.contratFiscal
            };

            const response = await authService.register(registrationData);

            if (response.success) {
                // Upload KYC documents after successful registration
                const hasDocuments = formData.cniRecto || formData.cniVerso || formData.cniSelfie || formData.justificatifDomicile;

                if (hasDocuments) {
                    try {
                        await profileService.uploadKycDocuments({
                            cniRecto: formData.cniRecto,
                            cniVerso: formData.cniVerso,
                            cniSelfie: formData.cniSelfie,
                            justificatifDomicile: formData.justificatifDomicile,
                        });
                    } catch (docError) {
                        // Don't block registration, just log the error
                        toast.error('Les documents n\'ont pas pu être uploadés. Vous pourrez les ajouter plus tard.');
                    }
                }

                toast.success('Inscription réussie !');
                nextStep(); // Go to validation step
            } else {
                // Handle validation errors
                if (response.errors) {
                    const firstError = Object.values(response.errors)[0];
                    toast.error(Array.isArray(firstError) ? firstError[0] : firstError);
                } else {
                    toast.error(response.message || 'Erreur lors de l\'inscription');
                }
            }
        } catch (error) {
            // Handle field-level validation errors (422)
            if (error.errors) {
                const errorMessages = {
                    phone: 'Ce numéro de téléphone est déjà utilisé.',
                    email: 'Cette adresse email est déjà utilisée.',
                };

                const fieldKeys = Object.keys(error.errors);
                const knownField = fieldKeys.find(key => errorMessages[key]);

                if (knownField) {
                    toast.error(errorMessages[knownField] + ' Veuillez revenir à l\'étape 1 pour modifier.');
                } else {
                    const firstError = Object.values(error.errors)[0];
                    toast.error(Array.isArray(firstError) ? firstError[0] : firstError);
                }
            } else {
                toast.error(error.message || 'Erreur lors de l\'inscription. Veuillez réessayer.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderStep = () => {
        switch (currentStep) {
            case 1:
                return <Step1Compte data={formData} updateData={updateFormData} onNext={nextStep} />;
            case 2:
                return <Step2Identite data={formData} updateData={updateFormData} onNext={nextStep} onBack={prevStep} />;
            case 3:
                return <Step3Activite data={formData} updateData={updateFormData} onNext={nextStep} onBack={prevStep} />;
            case 4:
                return <Step4Documents data={formData} updateData={updateFormData} onNext={nextStep} onBack={prevStep} />;
            case 5:
                return <Step6Contrat data={formData} updateData={updateFormData} onNext={nextStep} onBack={prevStep} />;
            case 6:
                return <Step5Paiement data={formData} updateData={updateFormData} onSubmit={handleSubmit} onBack={prevStep} />;
            case 7:
                return <Step7Validation />;
            default:
                return <Step1Compte data={formData} updateData={updateFormData} onNext={nextStep} />;
        }
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-main)' }}>
            {/* Public Navbar */}
            <Navbar />

            {/* Main Content */}
            <div style={{ padding: '3rem 1rem', maxWidth: '900px', margin: '0 auto' }}>
                {/* Header */}
                <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
                    <h1 style={{
                        fontSize: '2rem',
                        fontWeight: '700',
                        color: 'var(--primary)',
                        marginBottom: '0.5rem'
                    }}>
                        Créer votre compte
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>
                        Étape {currentStep} sur 7
                    </p>
                </div>

                {/* Stepper */}
                <RegistrationStepper currentStep={currentStep} totalSteps={7} />

                {/* Step Content */}
                <div style={{
                    backgroundColor: 'white',
                    borderRadius: 'var(--radius-lg)',
                    padding: '2.5rem',
                    boxShadow: 'var(--shadow-md)',
                    marginBottom: '2rem'
                }}>
                    {renderStep()}
                </div>

                {/* Bottom Link - Only show on first step */}
                {currentStep === 1 && (
                    <div style={{
                        marginTop: '2rem',
                        textAlign: 'center',
                        fontSize: '0.9rem'
                    }}>
                        Déjà un compte ? <Link to="/auth/login" style={{ fontWeight: '600', color: 'var(--primary)' }}>Se connecter</Link>
                    </div>
                )}
            </div>
        </div>
    );
};

export default RegisterPage;
