import React from 'react';

interface SpinnerProps {
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    color?: 'primary' | 'white' | 'gray' | 'current';
    className?: string;
}

const Spinner: React.FC<SpinnerProps> = ({
    size = 'md',
    color = 'primary',
    className = ''
}) => {
    const sizeMap = {
        xs: 14,
        sm: 18,
        md: 24,
        lg: 32,
        xl: 48
    };

    const colorMap = {
        primary: '#00B56A',
        white: '#ffffff',
        gray: '#94a3b8',
        current: 'currentColor'
    };

    const dimension = sizeMap[size];
    const strokeColor = colorMap[color];

    return (
        <svg
            className={`spinner-animation ${className}`}
            width={dimension}
            height={dimension}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{
                animation: 'spin 1s linear infinite'
            }}
        >
            <circle
                cx="12"
                cy="12"
                r="10"
                stroke={strokeColor}
                strokeWidth="3"
                strokeOpacity="0.2"
                fill="none"
            />
            <path
                d="M12 2C6.477 2 2 6.477 2 12"
                stroke={strokeColor}
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
            />
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </svg>
    );
};

export default Spinner;
