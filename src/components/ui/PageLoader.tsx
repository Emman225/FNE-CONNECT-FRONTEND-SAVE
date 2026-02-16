import React from 'react';

interface PageLoaderProps {
    message?: string;
    fullScreen?: boolean;
}

const PageLoader: React.FC<PageLoaderProps> = ({
    message = 'Chargement...',
    fullScreen = false
}) => {
    const containerStyle: React.CSSProperties = fullScreen
        ? {
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999
        }
        : {
            width: '100%',
            minHeight: '300px',
            backgroundColor: 'transparent'
        };

    return (
        <div
            style={{
                ...containerStyle,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.5rem'
            }}
        >
            {/* Modern animated loader */}
            <div style={{ position: 'relative', width: '60px', height: '60px' }}>
                {/* Outer ring */}
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        border: '3px solid #e2e8f0',
                        borderRadius: '50%'
                    }}
                />
                {/* Spinning arc */}
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        border: '3px solid transparent',
                        borderTopColor: '#00B56A',
                        borderRadius: '50%',
                        animation: 'loader-spin 0.8s linear infinite'
                    }}
                />
                {/* Inner dot */}
                <div
                    style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        width: '12px',
                        height: '12px',
                        backgroundColor: '#00B56A',
                        borderRadius: '50%',
                        transform: 'translate(-50%, -50%)',
                        animation: 'loader-pulse 1s ease-in-out infinite'
                    }}
                />
            </div>

            {/* Loading text */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                }}
            >
                <span
                    style={{
                        fontSize: '0.95rem',
                        fontWeight: 500,
                        color: '#64748b',
                        letterSpacing: '0.02em'
                    }}
                >
                    {message}
                </span>
                <span className="loading-dots" style={{ display: 'flex', gap: '3px' }}>
                    <span style={{ animation: 'dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0s' }}>.</span>
                    <span style={{ animation: 'dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0.2s' }}>.</span>
                    <span style={{ animation: 'dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0.4s' }}>.</span>
                </span>
            </div>

            <style>{`
                @keyframes loader-spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes loader-pulse {
                    0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
                    50% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.7; }
                }
                @keyframes dot-bounce {
                    0%, 80%, 100% { transform: translateY(0); }
                    40% { transform: translateY(-4px); }
                }
            `}</style>
        </div>
    );
};

export default PageLoader;
