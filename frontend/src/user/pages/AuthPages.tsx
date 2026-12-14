import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button, ErrorNotice, Input, LoadingState } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useForgotPassword } from '../hooks/useSocialQueries';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { asApiError, getErrorMessage } from '../services/api/apiClient';
import { loginDestination } from '../utils/authRedirect';
import { API_CONFIG } from '../constants/config';
import { authApi } from '../services/api/auth.api';
import type { ForgotPasswordResponse } from '../types';

function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 size-96 rounded-full bg-violet-600/40 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-2 text-xl font-black">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-500">C</span>circlo
        </Link>
        <div className="relative my-auto max-w-xl">
          <p className="mb-5 text-sm font-bold uppercase tracking-[.2em] text-violet-300">
            Better together
          </p>
          <h2 className="text-5xl font-bold leading-[1.1] tracking-tight">
            The people you care about, all in one circle.
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
            Share ideas, keep up with friends, and make room for conversations that matter.
          </p>
        </div>
        <p className="relative text-sm text-slate-500">A thoughtfully simple social network.</p>
      </aside>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-10 inline-flex items-center gap-2 font-black text-slate-950 lg:hidden"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-violet-600 text-white">
              C
            </span>
            circlo
          </Link>
          <p className="text-sm font-bold uppercase tracking-[.16em] text-violet-600">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}

export function LoginPage() {
  const { login, user, isAuthenticated, isBootstrapping, isPending } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  if (isBootstrapping) return <LoadingState />;
  if (isAuthenticated)
    return <Navigate to={loginDestination(user?.role, location.state)} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    setError('');
    try {
      const account = await login({ email, password });
      navigate(loginDestination(account.role, location.state), { replace: true });
    } catch (err) {
      const failure = asApiError(err);
      setError(
        failure.status === 401
          ? failure.message
          : getErrorMessage(failure, 'Could not sign in. Please try again.')
      );
    }
  };
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your circle"
      description="Sign in with your email address and password."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">
          Email address
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="pl-10"
              autoComplete="email"
              required
            />
          </div>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <div className="relative mt-1.5">
            <LockKeyhole className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="px-10"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? 'Hide password' : 'Show password'}
              className="absolute right-3.5 top-3 text-slate-400"
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </label>
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-violet-600 hover:text-violet-700"
          >
            Forgot password?
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}
        <Button type="submit" loading={isPending} className="w-full">
          Sign in <ArrowRight className="size-4" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        New to Circlo?{' '}
        <Link to="/register" state={location.state} className="font-bold text-violet-600">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, user, isAuthenticated, isBootstrapping, isPending } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  if (isBootstrapping) return <LoadingState />;
  if (isAuthenticated)
    return <Navigate to={loginDestination(user?.role, location.state)} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    setError('');
    try {
      if (!form.name.trim() || !form.username.trim()) {
        setError('Enter your name and username to create an account.');
        return;
      }
      const account = await register(form);
      navigate(loginDestination(account.role, location.state), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create your account. Please try again.'));
    }
  };
  return (
    <AuthShell
      eyebrow="Join circlo"
      title="Create your account"
      description="Start sharing moments and connecting with your people."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">
          Full name
          <Input
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="mt-1.5"
            placeholder="Your name"
            autoComplete="name"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Username
          <div className="relative mt-1.5">
            <UserRound className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value.replace(/\s/g, '') })}
              className="pl-10"
              placeholder="username"
              autoComplete="username"
              required
            />
          </div>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Email
          <Input
            type="email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            className="mt-1.5"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <Input
            type="password"
            minLength={6}
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            className="mt-1.5"
            placeholder="At least 6 characters"
            autoComplete="new-password"
            required
          />
        </label>
        <ErrorNotice message={error} />
        <Button type="submit" loading={isPending} className="w-full">
          Create account <ArrowRight className="size-4" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already a member?{' '}
        <Link to="/login" state={location.state} className="font-bold text-violet-600">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [recovery, setRecovery] = useState<ForgotPasswordResponse | null>(null);
  const reset = useForgotPassword();
  const action = useAsyncAction();
  const busy = action.pending || reset.isPending;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const succeeded = await action.run(async () => {
      setRecovery(await reset.mutateAsync(email));
    }, 'Could not send the password reset link. Please try again.');
    if (succeeded) setSent(true);
  };
  return (
    <AuthShell
      eyebrow="Account recovery"
      title={
        sent
          ? API_CONFIG.useMock
            ? recovery?.resetToken
              ? 'Your reset link is ready'
              : 'Request received'
            : 'Request received'
          : 'Reset your password'
      }
      description={
        sent
          ? API_CONFIG.useMock
            ? 'Demo mode does not send email. A reset link is shown here for a matching account.'
            : 'Your recovery request has been received. Password recovery is not available yet.'
          : API_CONFIG.useMock
            ? 'Enter a demo account email or an account you created in this browser.'
            : 'Enter your email to request account recovery.'
      }
    >
      {sent ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto size-14 text-emerald-500" />
          {recovery?.resetToken && (
            <div className="mt-6">
              <Link
                to={`/reset-password?token=${encodeURIComponent(recovery.resetToken)}`}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700"
              >
                Choose a new password <ArrowRight className="size-4" />
              </Link>
              <p className="mt-2 text-xs text-slate-500">
                This link expires in 15 minutes and can be used once.
              </p>
            </div>
          )}
          <Button
            variant="secondary"
            className="mt-8 w-full"
            onClick={() => {
              action.clearError();
              setRecovery(null);
              setSent(false);
            }}
          >
            Use another email
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label className="block text-sm font-semibold text-slate-700">
            Email address
            <Input
              type="email"
              value={email}
              disabled={busy}
              onChange={e => {
                setEmail(e.target.value);
                action.clearError();
              }}
              className="mt-1.5"
              required
            />
          </label>
          <ErrorNotice message={action.error} className="mt-3" />
          <Button type="submit" loading={busy} className="mt-5 w-full">
            Send reset link
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
      >
        <ArrowLeft className="size-4" />
        Back to sign in
      </Link>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [succeeded, setSucceeded] = useState(false);
  const [, updateClock] = useState(0);
  const action = useAsyncAction();
  const status = authApi.resetPasswordState(token);
  useEffect(() => {
    setPassword('');
    setConfirmation('');
    setSucceeded(false);
    setValidationError('');
    action.clearError();
  }, [token, action.clearError]);
  useEffect(() => {
    if (!status.expiresAt) return;
    const timer = window.setTimeout(
      () => updateClock(value => value + 1),
      Math.max(0, status.expiresAt - Date.now() + 25)
    );
    return () => window.clearTimeout(timer);
  }, [token, status.expiresAt]);

  const errors = {
    missing: 'This link is missing a reset token. Request a new password reset link.',
    invalid: 'This reset link is not valid in this browser. Request a new link.',
    expired: 'This reset link has expired. Request a new link to continue.',
    used: 'This reset link has already been used. Sign in or request a new link.',
    unavailable: 'Password reset is not available yet. Please try again later.',
    valid: '',
  };
  const clearErrors = () => {
    setValidationError('');
    action.clearError();
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (action.isRunning() || succeeded || status.state !== 'valid') return;
    if (password.length < 6) {
      setValidationError('Use a password with at least 6 characters.');
      return;
    }
    if (password !== confirmation) {
      setValidationError('The passwords do not match. Please enter them again.');
      return;
    }
    setValidationError('');
    const saved = await action.run(
      () => authApi.resetPassword({ token, password }),
      'Could not update your password. Please try again.'
    );
    if (saved) {
      setPassword('');
      setConfirmation('');
      setSucceeded(true);
    }
  };
  return (
    <AuthShell
      eyebrow="Account recovery"
      title={succeeded ? 'Password updated' : 'Choose a new password'}
      description={
        succeeded
          ? 'You can now sign in with your new password.'
          : 'Choose a password with at least 6 characters.'
      }
    >
      {succeeded ? (
        <div
          className="rounded-xl bg-emerald-50 p-5 text-center text-sm text-emerald-800"
          role="status"
        >
          <CheckCircle2 className="mx-auto mb-3 size-12" />
          Your password has been updated successfully.
        </div>
      ) : status.state !== 'valid' ? (
        <div>
          <ErrorNotice message={errors[status.state]} />
          <Link
            to="/forgot-password"
            className="mt-5 inline-flex font-semibold text-violet-600 hover:text-violet-700"
          >
            Request a new reset link
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            New password
            <Input
              autoComplete="new-password"
              type={visible ? 'text' : 'password'}
              value={password}
              minLength={6}
              required
              disabled={action.pending}
              onChange={event => {
                setPassword(event.target.value);
                clearErrors();
              }}
              className="mt-1.5"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Confirm new password
            <Input
              autoComplete="new-password"
              type={visible ? 'text' : 'password'}
              value={confirmation}
              minLength={6}
              required
              disabled={action.pending}
              onChange={event => {
                setConfirmation(event.target.value);
                clearErrors();
              }}
              className="mt-1.5"
              aria-invalid={validationError ? true : undefined}
            />
          </label>
          <button
            type="button"
            disabled={action.pending}
            aria-pressed={visible}
            onClick={() => setVisible(value => !value)}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-violet-600"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {visible ? 'Hide passwords' : 'Show passwords'}
          </button>
          <ErrorNotice message={validationError || action.error} />
          <Button type="submit" loading={action.pending} className="w-full">
            Update password <ArrowRight className="size-4" />
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-6 flex min-h-10 items-center justify-center gap-2 text-sm font-semibold text-violet-600 hover:text-violet-700"
      >
        <ArrowLeft className="size-4" />
        Back to sign in
      </Link>
    </AuthShell>
  );
}
