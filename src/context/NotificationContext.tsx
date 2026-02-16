import React, { createContext, useContext, ReactNode, useRef, useCallback } from 'react';
import toast, { ToastOptions } from 'react-hot-toast';

interface NotificationContextType {
    showSuccess: (message: string, options?: ToastOptions) => void;
    showError: (message: string, options?: ToastOptions) => void;
    showInfo: (message: string, options?: ToastOptions) => void;
    showWarning: (message: string, options?: ToastOptions) => void;
    showLoading: (message: string) => string;
    dismissToast: (toastId?: string) => void;
    dismissAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

// Debounce time in ms - prevents same message from showing within this window
const DEBOUNCE_TIME = 2000;

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within NotificationProvider');
    }
    return context;
};

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
    // Track recent messages to prevent duplicates
    const recentMessages = useRef<Map<string, number>>(new Map());
    // Track active loading toasts
    const loadingToasts = useRef<Set<string>>(new Set());

    // Check if message was recently shown
    const isDuplicate = useCallback((message: string): boolean => {
        const now = Date.now();
        const lastShown = recentMessages.current.get(message);

        if (lastShown && now - lastShown < DEBOUNCE_TIME) {
            return true;
        }

        // Clean up old entries
        recentMessages.current.forEach((time, msg) => {
            if (now - time > DEBOUNCE_TIME) {
                recentMessages.current.delete(msg);
            }
        });

        // Record this message
        recentMessages.current.set(message, now);
        return false;
    }, []);

    const showSuccess = useCallback((message: string, options: ToastOptions = {}) => {
        if (isDuplicate(message)) return;

        // Dismiss any active loading toasts first
        loadingToasts.current.forEach(id => {
            toast.dismiss(id);
        });
        loadingToasts.current.clear();

        toast.success(message, {
            duration: 4000,
            position: 'top-right',
            style: {
                background: '#F0FDF4',
                border: '1px solid #22C55E',
                color: '#15803D',
                padding: '14px 18px',
                borderRadius: '12px',
                fontWeight: '500',
                fontSize: '0.95rem',
                boxShadow: '0 4px 12px rgba(34, 197, 94, 0.15)',
                maxWidth: '400px'
            },
            iconTheme: {
                primary: '#22C55E',
                secondary: '#FFFFFF',
            },
            ...options
        });
    }, [isDuplicate]);

    const showError = useCallback((message: string, options: ToastOptions = {}) => {
        if (isDuplicate(message)) return;

        // Dismiss any active loading toasts first
        loadingToasts.current.forEach(id => {
            toast.dismiss(id);
        });
        loadingToasts.current.clear();

        toast.error(message, {
            duration: 5000,
            position: 'top-right',
            style: {
                background: '#FEF2F2',
                border: '1px solid #EF4444',
                color: '#B91C1C',
                padding: '14px 18px',
                borderRadius: '12px',
                fontWeight: '500',
                fontSize: '0.95rem',
                boxShadow: '0 4px 12px rgba(239, 68, 68, 0.15)',
                maxWidth: '400px'
            },
            iconTheme: {
                primary: '#EF4444',
                secondary: '#FFFFFF',
            },
            ...options
        });
    }, [isDuplicate]);

    const showInfo = useCallback((message: string, options: ToastOptions = {}) => {
        if (isDuplicate(message)) return;

        toast(message, {
            duration: 4000,
            position: 'top-right',
            icon: (
                <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    backgroundColor: '#0ea5e9',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 'bold'
                }}>
                    i
                </span>
            ),
            style: {
                background: '#F0F9FF',
                border: '1px solid #0ea5e9',
                color: '#0369a1',
                padding: '14px 18px',
                borderRadius: '12px',
                fontWeight: '500',
                fontSize: '0.95rem',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.15)',
                maxWidth: '400px'
            },
            ...options
        });
    }, [isDuplicate]);

    const showWarning = useCallback((message: string, options: ToastOptions = {}) => {
        if (isDuplicate(message)) return;

        toast(message, {
            duration: 4000,
            position: 'top-right',
            icon: (
                <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    backgroundColor: '#f59e0b',
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 'bold'
                }}>
                    !
                </span>
            ),
            style: {
                background: '#FFFBEB',
                border: '1px solid #f59e0b',
                color: '#b45309',
                padding: '14px 18px',
                borderRadius: '12px',
                fontWeight: '500',
                fontSize: '0.95rem',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.15)',
                maxWidth: '400px'
            },
            ...options
        });
    }, [isDuplicate]);

    const showLoading = useCallback((message: string): string => {
        // Dismiss any existing loading toasts before showing a new one
        loadingToasts.current.forEach(id => {
            toast.dismiss(id);
        });
        loadingToasts.current.clear();

        const toastId = toast.loading(message, {
            position: 'top-right',
            style: {
                background: '#ffffff',
                color: '#1e293b',
                padding: '14px 18px',
                borderRadius: '12px',
                fontWeight: '500',
                fontSize: '0.95rem',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                border: '1px solid #e2e8f0',
                maxWidth: '400px'
            }
        });

        loadingToasts.current.add(toastId);
        return toastId;
    }, []);

    const dismissToast = useCallback((toastId?: string) => {
        if (toastId) {
            toast.dismiss(toastId);
            loadingToasts.current.delete(toastId);
        } else {
            toast.dismiss();
            loadingToasts.current.clear();
        }
    }, []);

    const dismissAll = useCallback(() => {
        toast.dismiss();
        loadingToasts.current.clear();
        recentMessages.current.clear();
    }, []);

    const value: NotificationContextType = {
        showSuccess,
        showError,
        showInfo,
        showWarning,
        showLoading,
        dismissToast,
        dismissAll
    };

    return (
        <NotificationContext.Provider value={value}>
            {children}
        </NotificationContext.Provider>
    );
};
