/**
 * Services Index
 * Export centralisé de tous les services API
 */

// Core API client
export { default as api, getToken, setToken, removeToken, getStoredUser, setStoredUser, ApiError } from './api';
export type { ApiResponse, PaginatedResponse } from './api';

// Authentication
export { default as authService } from './authService';
export type { LoginCredentials, RegisterData, AuthUser, AuthResponse, OtpData, VerifyOtpData, ForgotPasswordData, ResetPasswordData } from './authService';

// Dashboard
export { default as dashboardService } from './dashboardService';
export type { VendorDashboardStats, RevenueAnalytics, RevenueDataPoint, ActivityItem, TopClient, PaymentMethodBreakdown, AdminDashboardStats, TopVendor, PendingAction } from './dashboardService';

// Invoices
export { default as invoiceService } from './invoiceService';
export type { Invoice, InvoiceItem, InvoiceCustomTax, InvoicePayment, InvoiceFilters, InvoiceCreateData, InvoiceStatistics, InvoiceType, InvoiceStatus } from './invoiceService';

// Clients
export { default as clientService } from './clientService';
export type { Client, ClientFilters, ClientCreateData, ClientStatistics } from './clientService';

// Payments
export { default as paymentService } from './paymentService';
export type { Payment, PaymentFilters, PaymentCreateData, PaymentStatistics, PaymentMethod, PaymentStatus } from './paymentService';

// Commissions
export { default as commissionService } from './commissionService';
export type { Commission, CommissionFilters, CommissionStatistics, CommissionStatus } from './commissionService';

// Payouts
export { default as payoutService } from './payoutService';
export type { Payout, PayoutFilters, PayoutCreateData, PayoutStatistics, PayoutStatus, PayoutMethod, PayoutValidation } from './payoutService';

// Profile (Vendor)
export { default as profileService } from './profileService';
export type { VendorProfile, VendorSettings, VendorDocument, UpdateProfileData, UpdateCompanyData, ChangePasswordData } from './profileService';

// Profile (Admin)
export { default as adminProfileService } from './adminProfileService';
export type { AdminProfile, UpdateAdminProfileData, ChangePasswordData as AdminChangePasswordData } from './adminProfileService';

// Establishments
export { default as establishmentService } from './establishmentService';
export type { Establishment, PointOfSale, EstablishmentFilters, EstablishmentCreateData, PointOfSaleCreateData } from './establishmentService';

// Admin - Vendors
export { default as vendorAdminService } from './vendorAdminService';
export type { Vendor, VendorFilters, VendorStatistics, VendorStatus, KycStatus } from './vendorAdminService';

// Admin - Users
export { default as userAdminService } from './userAdminService';
export type { AdminUser, UserFilters, UserCreateData, UserUpdateData, RoleInfo, AdminRole, UserStatus } from './userAdminService';

// Admin - Settings
export { default as settingsAdminService } from './settingsAdminService';
export type { Setting, CommissionSettings, FneSettings, PlatformSettings } from './settingsAdminService';

// CinetPay
export { default as cinetpayService, CINETPAY_CONFIG } from './cinetpayService';
export type { CinetPayPaymentData, CinetPayPaymentResponse, CinetPayStatusResponse, CinetPayChannel, CinetPayOperator } from './cinetpayService';

// Subscriptions
export { default as subscriptionService, PAYMENT_METHODS } from './subscriptionService';
export type { Subscription, SubscriptionPlan, SubscribeRequest, PaymentMethod as SubscriptionPaymentMethod, SubscriptionStatusResponse, PaymentInitResponse, PaymentStatusResponse } from './subscriptionService';
