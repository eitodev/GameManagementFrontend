import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { demoLogin as demoLoginRequest, login as loginRequest, setAccessToken, setUnauthorizedHandler } from './api'
import type { CurrentAdmin, DemoAccount } from './api'

type AuthContextValue = {
  admin: CurrentAdmin | null
  login: (username: string, password: string) => Promise<CurrentAdmin>
  demoLogin: (account: DemoAccount) => Promise<CurrentAdmin>
  logout: () => void
  hasPermission: (permission: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<CurrentAdmin | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const locationRef = useRef(location)

  useEffect(() => {
    locationRef.current = location
  }, [location])

  const logout = useCallback(() => {
    setAccessToken(null)
    setAdmin(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      const current = locationRef.current
      if (current.pathname !== '/login') {
        navigate('/login', {
          replace: true,
          state: { from: current.pathname + current.search, sessionExpired: true },
        })
      }
    })
    return () => setUnauthorizedHandler(null)
  }, [logout, navigate])

  const login = useCallback(async (username: string, password: string) => {
    const currentAdmin = await loginRequest(username, password)
    setAdmin(currentAdmin)
    return currentAdmin
  }, [])

  const demoLogin = useCallback(async (account: DemoAccount) => {
    const currentAdmin = await demoLoginRequest(account)
    setAdmin(currentAdmin)
    return currentAdmin
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    admin,
    login,
    demoLogin,
    logout,
    hasPermission: (permission) => admin?.permission_codes.includes(permission) ?? false,
  }), [admin, login, demoLogin, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('AuthProvider 尚未掛載。')
  return context
}
