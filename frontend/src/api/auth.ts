import api from './axios'
import type { AuthResponse, User, ApiResponse } from '../types'

export const getCsrfCookie = () =>
  api.get('/sanctum/csrf-cookie')

export const register = (name: string, email: string, password: string, password_confirmation: string) =>
  api.post<AuthResponse>('/auth/register', { name, email, password, password_confirmation })

export const login = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password })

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
