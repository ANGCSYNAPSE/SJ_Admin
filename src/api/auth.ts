import { api, setAccessToken } from './client'
import type { ApiEnvelope, AdminUser, AuthResult, TwoStep } from '../types/api'

export async function login(email: string, password: string, remember = true) {
  const res = await api.post<ApiEnvelope<AuthResult | { twoStep: TwoStep }>>('/auth/login', { email, password, remember })
  if (res.data.data && 'twoStep' in res.data.data) return res.data.data
  // An email that belongs to an unfinished website signup (not an account) comes back without a session.
  if (!res.data.data?.accessToken) throw new Error('Invalid email or password.')
  return res.data.data
}

/** The second step: the code emailed after the password. */
export async function loginWithCode(challenge: string, code: string) {
  const res = await api.post<ApiEnvelope<AuthResult>>('/auth/login/code', { challenge, code })
  return res.data.data
}

export async function resendLoginCode(challenge: string) {
  const res = await api.post<ApiEnvelope<{ twoStep: TwoStep }>>('/auth/login/code/resend', { challenge })
  return res.data.data.twoStep
}

/** Two-step sign-in for this admin: a code proves their email works before it is switched on. */
export async function startTwoStep() {
  return (await api.post<ApiEnvelope<TwoStep>>('/me/two-step/start')).data.data
}
export async function confirmTwoStep(challenge: string, code: string) {
  await api.post('/me/two-step/confirm', { challenge, code })
}
export async function turnOffTwoStep(currentPassword: string) {
  await api.post('/me/two-step/off', { currentPassword })
}

export interface AccountChange {
  fullName?: string
  mobile?: string
  email?: string
  /** Required when the email or mobile number changes. */
  currentPassword?: string
}

/** Changes the signed-in admin's name, mobile number or sign-in email (email and mobile need the current password). */
export async function updateAccount(input: AccountChange) {
  const res = await api.patch<ApiEnvelope<AdminUser>>('/me/account', input)
  return res.data.data
}

/** Changes the password. The other devices are signed out; this one stays signed in. */
export async function changePassword(input: { currentPassword: string; newPassword: string; confirmPassword: string }) {
  const { data } = await api.post<ApiEnvelope<{ accessToken?: string } | null>>('/me/password', input)
  // every other device is signed out; this one carries on with the new access token (none from an older server)
  if (data.data?.accessToken) setAccessToken(data.data.accessToken)
}

export async function logout() {
  await api.post('/auth/logout')
}

export async function fetchMe() {
  const res = await api.get<ApiEnvelope<{ user: AdminUser }>>('/auth/me')
  return res.data.data.user
}

export async function forgotPassword(email: string) {
  await api.post('/auth/forgot-password', { email })
}

export async function resetPassword(token: string, password: string, confirmPassword: string) {
  await api.post('/auth/reset-password', { token, password, confirmPassword })
}
