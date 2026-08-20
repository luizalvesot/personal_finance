import api from './axios'
import type { AuthResponse, LoginResponse, User, ApiResponse } from '../types'

export const getCsrfCookie = () =>
  api.get('/sanctum/csrf-cookie')

export const register = (name: string, email: string, password: string, password_confirmation: string) =>
  api.post<AuthResponse>('/auth/register', { name, email, password, password_confirmation })

export const login = (email: string, password: string) =>
  api.post<LoginResponse>('/auth/login', { email, password })

export const twoFactorChallenge = (code: string) =>
  api.post<AuthResponse>('/auth/2fa-challenge', { code })

export const logout = () =>
  api.post('/auth/logout')

export const me = () =>
  api.get<User>('/auth/me')

export const getPreferences = () =>
  api.get<ApiResponse<{ theme: 'light' | 'dark'; updated_at: string }>>('/user/preferences')

export const updatePreferences = (data: { theme: 'light' | 'dark' }) =>
  api.put<ApiResponse<{ theme: 'light' | 'dark'; updated_at: string }>>('/user/preferences', data)

export const forgotPassword = (email: string) =>
  api.post<{ message: string }>('/auth/forgot-password', { email })

export const resetPassword = (token: string, email: string, password: string, password_confirmation: string) =>
  api.post<{ message: string }>('/auth/reset-password', { token, email, password, password_confirmation })

export const changePassword = (current_password: string, password: string, password_confirmation: string) =>
  api.put<{ message: string }>('/user/password', { current_password, password, password_confirmation })

export const resendVerificationEmail = () =>
  api.post<{ message: string }>('/email/verification-notification')

export const enableTwoFactor = () =>
  api.post<{ data: { secret: string; qr_code: string } }>('/2fa/enable')

export const confirmTwoFactor = (code: string) =>
  api.post<{ data: { recovery_codes: string[] } }>('/2fa/confirm', { code })

export const disableTwoFactor = (password: string) =>
  api.post<{ message: string }>('/2fa/disable', { password })

export const requestAccountDeletion = (current_password: string) =>
  api.post<User>('/user/request-deletion', { current_password })

export const cancelAccountDeletion = () =>
  api.post<User>('/user/cancel-deletion')

export const exportUserData = () =>
  api.get<Blob>('/user/data-export', { responseType: 'blob' })
