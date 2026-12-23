import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  User,
  Mail,
  Lock,
  Building2,
  Hash,
  Eye,
  EyeOff,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  extractApiError,
  extractFieldErrors,
  getDashboardPathForRole,
} from '../utils/formatters';
import { Input } from '../components/ui/Input';
import Button from '../components/ui/Button';

export default function RegisterPage() {
  const { register, isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    department: '',
    studentId: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (formError) setFormError('');
  };

  const validate = () => {
    const next = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const dept = form.department.trim();
    const studentId = form.studentId.trim();

    if (name.length < 2 || name.length > 100) {
      next.name = 'Full name must be between 2 and 100 characters.';
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Please provide a valid email address.';
    }
    if (form.password.length < 8 || !/^(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      next.password = 'At least 8 characters including a letter and a number.';
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (dept && (dept.length < 2 || dept.length > 100)) {
      next.department = 'Department must be between 2 and 100 characters.';
    }
    if (studentId && (studentId.length < 2 || studentId.length > 50)) {
      next.studentId = 'Student ID must be between 2 and 50 characters.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
    };
    if (form.department.trim()) payload.department = form.department.trim();
    if (form.studentId.trim()) payload.studentId = form.studentId.trim();

    setSubmitting(true);
    setFormError('');
    try {
      const newUser = await register(payload);
      toast.success(`Welcome to CampusPulse, ${newUser.name}!`);
      navigate(getDashboardPathForRole(newUser.role), { replace: true });
    } catch (err) {
      const fieldErrs = extractFieldErrors(err);
      if (Object.keys(fieldErrs).length > 0) setErrors(fieldErrs);
      setFormError(extractApiError(err, 'Registration failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left branding panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-violet-700 via-indigo-700 to-indigo-800 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-20 -right-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

        <Link to="/" className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <CalendarDays className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight">CampusPulse</span>
        </Link>

        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <GraduationCap className="h-3.5 w-3.5" />
            Student Onboarding
          </span>
          <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight">
            Never miss another campus fest, seminar, or hackathon.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-indigo-100">
            Create your free student account to explore events, reserve seats before deadlines, and
            track every registration status in real time.
          </p>
        </div>

        <p className="relative text-xs text-indigo-200">
          Organizer &amp; admin accounts are provisioned directly by your college administrator.
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex items-center justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-12">
        <div className="w-full max-w-md animate-fade-in">
          <Link to="/" className="mb-6 inline-flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <CalendarDays className="h-5 w-5" />
            </span>
            <span className="text-base font-bold text-slate-900">CampusPulse</span>
          </Link>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Create student account
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Fill in your details to get started with CampusPulse.
            </p>

            {formError ? (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {formError}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <Input
                label="Full Name"
                name="name"
                icon={User}
                required
                placeholder="Aarav Sharma"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                error={errors.name}
              />

              <Input
                label="Email Address"
                name="email"
                type="email"
                icon={Mail}
                required
                autoComplete="email"
                placeholder="aarav@college.edu"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                error={errors.email}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Department"
                  name="department"
                  icon={Building2}
                  placeholder="Computer Science"
                  value={form.department}
                  onChange={(e) => handleChange('department', e.target.value)}
                  error={errors.department}
                />

                <Input
                  label="Student ID"
                  name="studentId"
                  icon={Hash}
                  placeholder="CS2026001"
                  value={form.studentId}
                  onChange={(e) => handleChange('studentId', e.target.value)}
                  error={errors.studentId}
                />
              </div>

              <div className="relative">
                <Input
                  label="Password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  icon={Lock}
                  required
                  autoComplete="new-password"
                  placeholder="Min 8 chars, letter & number"
                  value={form.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  error={errors.password}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-[34px] right-3 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <Input
                label="Confirm Password"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                icon={Lock}
                required
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                error={errors.confirmPassword}
              />

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                Create Account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
