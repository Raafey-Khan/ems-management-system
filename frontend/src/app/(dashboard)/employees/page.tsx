'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users2,
} from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import type { Employee, Pagination } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { Avatar, EmptyState, Modal, RoleBadge, Spinner, StatusBadge } from '@/components/ui';
import EmployeeFormModal from '@/components/EmployeeFormModal';
import CsvImportModal from '@/components/CsvImportModal';

type SortField = 'name' | 'joiningDate';

export default function EmployeesPage() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Query state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('joiningDate');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  // Modals
  const [formTarget, setFormTarget] = useState<Employee | null | 'new'>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [reporteesTarget, setReporteesTarget] = useState<Employee | null>(null);
  const [reportees, setReportees] = useState<Employee[] | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        sortBy,
        order,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (department) params.set('department', department);
      if (role) params.set('role', role);
      if (status) params.set('status', status);

      const res = await api.get<{ data: { employees: Employee[]; pagination: Pagination } }>(
        `/api/employees?${params.toString()}`
      );
      setEmployees(res.data.employees);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, order, debouncedSearch, department, role, status]);

  const fetchDepartments = useCallback(() => {
    api
      .get<{ data: { departments: string[] } }>('/api/employees/meta/departments')
      .then((res) => setDepartments(res.data.departments))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const refresh = () => {
    fetchEmployees();
    fetchDepartments();
  };

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setOrder('asc');
    }
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/employees/${deleteTarget._id}`);
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openReportees = async (emp: Employee) => {
    setReporteesTarget(emp);
    setReportees(null);
    try {
      const res = await api.get<{ data: { reportees: Employee[] } }>(`/api/employees/${emp._id}/reportees`);
      setReportees(res.data.reportees);
    } catch {
      setReportees([]);
    }
  };

  const SortIcon = order === 'asc' ? ArrowUpAZ : ArrowDownAZ;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Employees</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {pagination ? `${pagination.total} employee${pagination.total === 1 ? '' : 's'} found` : 'Manage your workforce'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowImport(true)} className="btn-secondary">
            <FileUp className="h-4 w-4" />
            Import CSV
          </button>
          <button onClick={() => setFormTarget('new')} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by name, email or employee ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-auto" value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select className="input w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="HR_MANAGER">HR Manager</option>
          <option value="EMPLOYEE">Employee</option>
        </select>
        <select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <Spinner label="Loading employees…" />
        ) : employees.length === 0 ? (
          <EmptyState title="No employees found" subtitle="Try adjusting your search or filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">
                    <button onClick={() => toggleSort('name')} className="flex items-center gap-1 font-semibold hover:text-brand-600">
                      Employee {sortBy === 'name' && <SortIcon className="h-3.5 w-3.5" />}
                    </button>
                  </th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">
                    <button onClick={() => toggleSort('joiningDate')} className="flex items-center gap-1 font-semibold hover:text-brand-600">
                      Joined {sortBy === 'joiningDate' && <SortIcon className="h-3.5 w-3.5" />}
                    </button>
                  </th>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {employees.map((emp) => (
                  <tr key={emp._id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={emp.name} src={emp.profileImage} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{emp.name}</p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {emp.employeeId} · {emp.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{emp.department}</td>
                    <td className="px-4 py-3">{emp.designation}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {new Date(emp.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      {emp.reportingManager ? (
                        <span className="text-slate-600 dark:text-slate-300">{emp.reportingManager.name}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><RoleBadge role={emp.role} /></td>
                    <td className="px-4 py-3"><StatusBadge status={emp.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openReportees(emp)}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                          title="View direct reports"
                        >
                          <Users2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setFormTarget(emp)}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {isSuperAdmin && (
                          <button
                            onClick={() => setDeleteTarget(emp)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={pagination.page <= 1}
                className="btn-secondary px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="btn-secondary px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {formTarget !== null && (
        <EmployeeFormModal
          employee={formTarget === 'new' ? null : formTarget}
          onClose={() => setFormTarget(null)}
          onSaved={refresh}
        />
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <Modal title="Delete Employee" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <span className="font-semibold">{deleteTarget.name}</span> (
            {deleteTarget.employeeId})? This is a soft delete — the record is retained but the employee
            can no longer log in and their reports will be unassigned.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDeleteTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleDelete} disabled={deleting} className="btn-danger">
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}

      {/* Reportees modal */}
      {reporteesTarget && (
        <Modal title={`Direct reports of ${reporteesTarget.name}`} onClose={() => setReporteesTarget(null)}>
          {reportees === null ? (
            <Spinner label="Loading…" />
          ) : reportees.length === 0 ? (
            <EmptyState title="No direct reports" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reportees.map((r) => (
                <div key={r._id} className="flex items-center gap-3 py-3">
                  <Avatar name={r.name} src={r.profileImage} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {r.designation} · {r.department}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* CSV import */}
      {showImport && <CsvImportModal onClose={() => setShowImport(false)} onImported={refresh} />}
    </div>
  );
}
