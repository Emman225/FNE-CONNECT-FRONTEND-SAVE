import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { UserRole, isAdminRole } from '../types/roles';
import Spinner from '../components/ui/Spinner';

interface RequireRoleProps {
    allowedRoles: UserRole[];
}

const RequireRole: React.FC<RequireRoleProps> = ({ allowedRoles }) => {
    const { user, isLoading } = useAuth();
    const location = useLocation();

    // Show loading spinner while checking authentication
    if (isLoading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
                backgroundColor: 'var(--bg-primary)'
            }}>
                <Spinner size="xl" color="primary" />
            </div>
        );
    }

    if (!user) {
        // Redirect to appropriate login page based on the route
        const isAdminRoute = location.pathname.startsWith('/admin');
        const loginPath = isAdminRoute ? '/admin' : '/auth/login';
        return <Navigate to={loginPath} state={{ from: location }} replace />;
    }

    if (!allowedRoles.includes(user.role)) {
        // Redirect based on user role
        if (isAdminRole(user.role)) {
            return <Navigate to="/admin/dashboard" replace />;
        }
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
};

export default RequireRole;
