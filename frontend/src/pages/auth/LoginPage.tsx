import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLogin } from '../../hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui';
import type { RoleName } from '../../types';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const loginMutation = useLogin();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const from = (location.state as any)?.from?.pathname || '/customer';

  const getRedirectPath = (role: RoleName | undefined): string => {
    // Priority order for role-based redirects
    if (role === 'ADMIN') return '/admin';
    if (role === 'SECURITY') return '/security';
    if (role === 'PRODUCT_MANAGER') return '/product-manager';
    if (role === 'STORE_MANAGER') return '/store-manager';
    return '/customer';
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format';
    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const response = await loginMutation.mutateAsync({ email, password });
      showToast({ type: 'success', title: 'Welcome back!', message: 'You have been signed in successfully.' });

      // Wait for user data to be loaded (query invalidated in onSuccess)
      await queryClient.ensureQueryData({ queryKey: ['currentUser'] });

      // Use role-based redirect if available, otherwise fall back to 'from' or default
      const redirectPath = response?.role ? getRedirectPath(response.role) : from;
      navigate(redirectPath, { replace: true });
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { detail?: string } } };
      const message = axiosError.response?.data?.detail || 'Invalid email or password';
      showToast({ type: 'error', title: 'Sign in failed', message });
    }
  };

  return (
    <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-primary-600 font-bold text-2xl mb-6" aria-label="QuickCart Home">
            <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span>QuickCart</span>
          </Link>
          <h1 className="text-2xl font-bold text-surface-900">Sign in to your account</h1>
          <p className="text-surface-500 mt-2">Enter your credentials to access your dashboard</p>
        </div>

        <Card variant="default" padding="lg">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Sign In</CardTitle>
            <CardDescription>Use your email and password</CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              error={errors.email}
              disabled={loginMutation.isPending}
              icon={<Mail className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                error={errors.password}
                disabled={loginMutation.isPending}
                icon={<Lock className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-[38px] text-surface-400 hover:text-surface-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-surface-300 text-primary-600 focus:ring-primary-500"
                  id="remember"
                />
                <span className="text-sm text-surface-600">Remember me</span>
              </label>
              <a href="/auth/forgot-password" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                Forgot password?
              </a>
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={loginMutation.isPending}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign In
            </Button>

            {loginMutation.isError && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm" role="alert">
                <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                <span>
                  {(loginMutation.error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Sign in failed. Please try again.'}
                </span>
              </div>
            )}
          </form>

          <CardFooter className="flex flex-col items-center gap-4">
            <p className="text-sm text-surface-500">
              Don't have an account?{' '}
              <button
                onClick={() => navigate('/auth/register', { state: { from } })}
                className="text-primary-600 hover:text-primary-700 font-medium"
              >
                Create one
              </button>
            </p>
            <p className="text-xs text-surface-400 text-center">
              Demo mode: Use any email/password (min 8 chars)
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}