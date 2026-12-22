import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useCurrentUser, useLogout } from '../hooks/useApi';
import { api } from '../api/client';
import type { User, RoleName } from '../types';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRole: (role: RoleName | RoleName[]) => boolean;
  storeId: string | undefined;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { data: currentUserData, isLoading: userLoading, isFetching: userFetching, isError, refetch } = useCurrentUser();
  const logoutMutation = useLogout();

  // Sync user from query - backend returns user data directly with role and store_id
  useEffect(() => {
    // Keep loading true while the query is fetching (either initial load or refetch after invalidation)
    if (userLoading || userFetching) {
      setIsLoading(true);
      return;
    }

    // Handle query error (e.g., network error, non-401 error)
    if (isError) {
      // Clear any stale tokens and redirect to login
      api.clearTokens();
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
      setIsLoading(false);
      return;
    }

    // Check if we have valid user data
    // currentUserData can be: { user: UserData } | { user: null } | undefined
    const hasValidUserData = currentUserData && currentUserData.user !== null && currentUserData.user !== undefined;

    if (hasValidUserData) {
      const userData = currentUserData.user;
      // Merge role and store_id from the response
      // Backend returns role as string (e.g., "ADMIN"), User type expects RoleName | null
      const userWithRole = {
        ...userData,
        role: (userData.role as RoleName) || null,
        store_id: userData.store_id,
      };
      setUser(userWithRole);
      setIsLoading(false);
    } else {
      // No valid user data (either query returned null user, or no data at all)
      // This means the token was invalid/expired - clear tokens and redirect to login
      api.clearTokens();
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      } else {
        // On login/register page, just stop loading
        setIsLoading(false);
      }
    }
  }, [currentUserData, userLoading, userFetching, isError]);

  const hasRole = useCallback((role: RoleName | RoleName[]): boolean => {
    if (!user) return false;
    if (!user.role) return false;
    const roles = Array.isArray(role) ? role : [role];
    return roles.includes(user.role);
  }, [user]);

  const logout = useCallback(async () => {
    await logoutMutation.mutateAsync();
    setUser(null);
  }, [logoutMutation]);

  const refreshUser = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const storeId = user?.store_id;

  return (
    <AuthContext.Provider value={{
      user,
      isLoading: isLoading || userLoading,
      isAuthenticated: !!user,
      hasRole,
      storeId,
      logout,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}