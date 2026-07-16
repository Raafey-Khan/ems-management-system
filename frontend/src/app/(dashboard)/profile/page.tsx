'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, Building2, Calendar, Loader2, Mail, Phone, Wallet } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import type { Employee } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { Avatar, RoleBadge, Spinner, StatusBadge } from '@/components/ui';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<Employee | null>(null);

  const [phone, setPhone] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .get<{ data: { employee: Employee } }>(`/api/employees/${user._id}`)
      .then((res) => {
        setProfile(res.data.employee);
        setPhone(res.data.employee.phone);
        setProfileImage(res.data.employee.profileImage || '');
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : 'Failed to load profile.'));
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
      setError('Phone must be 10-15 digits (optionally starting with +).');
      return;
    }
    if (password && password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (password && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const payload: Record<string, string> = { phone: phone.trim(), profileImage: profileImage.trim() };
    if (password) payload.password = password;

    setSaving(true);
    try {
      const res = await api.put<{ data: { employee: Employee } }>(`/api/employees/${profile!._id}`, payload);
      setProfile(res.data.employee);
      setPassword('');
      setConfirmPassword('');
      setSuccess('Profile updated successfully.');
      refreshUser();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Update failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return error ? <div className="card p-6 text-sm text-rose-600">{error}</div> : <Spinner label="Loading profile…" />;

  const infoItems = [
    { icon: Mail, label: 'Email', value: profile.email },
    { icon: Phone, label: 'Phone', value: profile.phone },
    { icon: Building2, label: 'Department', value: profile.department },
    { icon: BadgeCheck, label: 'Designation', value: profile.designation },
    {
      icon: Calendar,
      label: 'Joining Date',
      value: new Date(profile.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
    },
    { icon: Wallet, label: 'Salary', value: `₹${profile.salary.toLocaleString('en-IN')} / month` },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          View your details and update your contact information
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Profile card */}
        <div className="card p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={profile.name} src={profile.profileImage} size={72} />
            <div>
              <h2 className="text-xl font-bold">{profile.name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{profile.employeeId}</p>
              <div className="mt-2 flex gap-2">
                <RoleBadge role={profile.role} />
                <StatusBadge status={profile.status} />
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {infoItems.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                  <p className="mt-0.5 truncate text-sm font-medium">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {profile.reportingManager && (
            <div className="mt-4 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Reports to</p>
              <div className="flex items-center gap-3">
                <Avatar name={profile.reportingManager.name} src={profile.reportingManager.profileImage} />
                <div>
                  <p className="text-sm font-semibold">{profile.reportingManager.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{profile.reportingManager.designation}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Edit form (limited fields for self-service) */}
        <div className="card h-fit p-6">
          <h3 className="mb-4 font-semibold">Edit Details</h3>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label className="label">Phone</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" />
            </div>
            <div>
              <label className="label">Profile Image URL</label>
              <input className="input" value={profileImage} onChange={(e) => setProfileImage(e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <label className="label">New Password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current"
              />
            </div>
            <div>
              <label className="label">Confirm New Password</label>
              <input
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
                {success}
              </div>
            )}

            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
            <p className="text-center text-xs text-slate-400">
              Other fields are managed by HR / administrators.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
