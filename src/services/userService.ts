/**
 * User Service
 * Provides basic user operations for the authenticated user
 * Note: For admin user management, use userAdminService instead
 * Note: For vendor profile operations, use profileService instead
 */

import api, { ApiResponse } from './api';

export interface User {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
    vendor_id?: string;
    avatar?: string;
    created_at?: string;
    updated_at?: string;
}

export interface UpdateUserData {
    name?: string;
    email?: string;
    phone?: string;
}

export interface ChangePasswordData {
    current_password: string;
    password: string;
    password_confirmation: string;
}

export const userService = {
    /**
     * Get the current authenticated user
     */
    async getCurrentUser(): Promise<User> {
        const response = await api.get<ApiResponse<User>>('/user');
        return response.data!;
    },

    /**
     * Update the current user's profile
     */
    async updateProfile(data: UpdateUserData): Promise<User> {
        const response = await api.put<ApiResponse<User>>('/user/profile', data);
        return response.data!;
    },

    /**
     * Change the current user's password
     */
    async changePassword(data: ChangePasswordData): Promise<void> {
        await api.put('/user/password', data);
    },

    /**
     * Upload user avatar
     */
    async uploadAvatar(file: File): Promise<{ avatar_url: string }> {
        const formData = new FormData();
        formData.append('avatar', file);
        const response = await api.upload<ApiResponse<{ avatar_url: string }>>('/user/avatar', formData);
        return response.data!;
    },

    /**
     * Delete user avatar
     */
    async deleteAvatar(): Promise<void> {
        await api.delete('/user/avatar');
    },

    /**
     * Update notification preferences
     */
    async updateNotificationPreferences(preferences: {
        email_notifications?: boolean;
        sms_notifications?: boolean;
        push_notifications?: boolean;
    }): Promise<void> {
        await api.put('/user/notifications', preferences);
    },

    /**
     * Get user's notification preferences
     */
    async getNotificationPreferences(): Promise<{
        email_notifications: boolean;
        sms_notifications: boolean;
        push_notifications: boolean;
    }> {
        const response = await api.get<ApiResponse<{
            email_notifications: boolean;
            sms_notifications: boolean;
            push_notifications: boolean;
        }>>('/user/notifications');
        return response.data!;
    },
};

export default userService;
