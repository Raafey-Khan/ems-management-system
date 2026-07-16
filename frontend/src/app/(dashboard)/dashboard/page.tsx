'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, UserCheck, UserX, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/lib/api';
import type { DashboardStats } from '@/lib/types';
import { ROLE_LABELS } from '@/lib/types';
import { Avatar, Spinner } from '@/components/ui';

const PIE_COLORS = ['#3563fc', '#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#ec4899'];

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ data: DashboardStats }>('/api/dashboard/stats')
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <div className="card p-6 text-sm text-rose-600">{error}</div>;
  }
  if (!stats) return <Spinner label="Loading dashboard…" />;

  const cards = [
    { label: 'Total Employees', value: stats.totalEmployees, icon: Users, tone: 'bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300' },
    { label: 'Active Employees', value: stats.activeEmployees, icon: UserCheck, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { label: 'Inactive Employees', value: stats.inactiveEmployees, icon: UserX, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300' },
    { label: 'Departments', value: stats.departmentCount, icon: Building2, tone: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Organization overview at a glance
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card flex items-center gap-4 p-5">
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none">{value}</p>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <h2 className="mb-4 font-semibold">Employees by Department</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.departments} margin={{ top: 4, right: 8, left: -16, bottom: 4 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}
                />
                <Bar dataKey="count" name="Employees" fill="#3563fc" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 font-semibold">Role Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.roles.map((r) => ({ name: ROLE_LABELS[r.role], value: r.count }))}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {stats.roles.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
            {stats.roles.map((r, i) => (
              <span key={r.role} className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                {ROLE_LABELS[r.role]} ({r.count})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Recent joiners */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Recent Joiners</h2>
          <Link href="/employees" className="text-sm font-medium text-brand-600 hover:underline">
            View all
          </Link>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {stats.recentJoiners.map((e) => (
            <div key={e._id} className="flex items-center gap-3 py-3">
              <Avatar name={e.name} src={e.profileImage} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{e.name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {e.designation} · {e.department}
                </p>
              </div>
              <p className="text-xs text-slate-400">
                {new Date(e.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
