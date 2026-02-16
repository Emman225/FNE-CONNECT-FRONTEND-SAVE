import React, { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    loadingText?: string;
    fullWidth?: boolean;
    icon?: React.ReactNode;
    iconPosition?: 'left' | 'right';
}

const Button: React.FC<ButtonProps> = ({
    children,
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingText,
    fullWidth = false,
    icon,
    iconPosition = 'left',
    className = '',
    disabled,
    style,
    ...props
}) => {
    const getVariantStyles = (): React.CSSProperties => {
        const variants = {
            primary: {
                backgroundColor: '#00B56A',
                color: '#ffffff',
                border: 'none',
                boxShadow: '0 2px 8px rgba(0, 181, 106, 0.3)'
            },
            secondary: {
                backgroundColor: '#1e293b',
                color: '#ffffff',
                border: 'none',
                boxShadow: '0 2px 8px rgba(30, 41, 59, 0.2)'
            },
            outline: {
                backgroundColor: 'transparent',
                color: '#00B56A',
                border: '2px solid #00B56A',
                boxShadow: 'none'
            },
            ghost: {
                backgroundColor: 'transparent',
                color: '#64748b',
                border: 'none',
                boxShadow: 'none'
            },
            danger: {
                backgroundColor: '#ef4444',
                color: '#ffffff',
                border: 'none',
                boxShadow: '0 2px 8px rgba(239, 68, 68, 0.3)'
            }
        };
        return variants[variant];
    };

    const getSizeStyles = (): React.CSSProperties => {
        const sizes = {
            sm: {
                padding: '0.5rem 1rem',
                fontSize: '0.875rem',
                borderRadius: '8px',
                minHeight: '36px'
            },
            md: {
                padding: '0.75rem 1.5rem',
                fontSize: '0.95rem',
                borderRadius: '10px',
                minHeight: '44px'
            },
            lg: {
                padding: '1rem 2rem',
                fontSize: '1rem',
                borderRadius: '12px',
                minHeight: '52px'
            }
        };
        return sizes[size];
    };

    const isDisabled = disabled || loading;

    const buttonStyle: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.5rem',
        fontWeight: 500,
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s ease',
        opacity: isDisabled ? 0.7 : 1,
        width: fullWidth ? '100%' : 'auto',
        position: 'relative',
        overflow: 'hidden',
        ...getVariantStyles(),
        ...getSizeStyles(),
        ...style
    };

    // Spinner component inline for button
    const Spinner = () => (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            style={{ animation: 'button-spin 0.8s linear infinite' }}
        >
            <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
                strokeOpacity="0.3"
                fill="none"
            />
            <path
                d="M12 2C6.477 2 2 6.477 2 12"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
            />
            <style>{`
                @keyframes button-spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </svg>
    );

    const renderContent = () => {
        if (loading) {
            return (
                <>
                    <Spinner />
                    {loadingText && <span>{loadingText}</span>}
                </>
            );
        }

        return (
            <>
                {icon && iconPosition === 'left' && <span className="btn-icon">{icon}</span>}
                {children}
                {icon && iconPosition === 'right' && <span className="btn-icon">{icon}</span>}
            </>
        );
    };

    return (
        <button
            className={`btn btn-${variant} btn-${size} ${className}`}
            style={buttonStyle}
            disabled={isDisabled}
            {...props}
        >
            {renderContent()}
        </button>
    );
};

export default Button;
