'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import type { Employee, Role } from '@/lib/types';
import { ROLE_LABELS } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { Modal } from '@/components/ui';

interface Props {
  employee: Employee | null; // null = create mode
  onClose: () => void;
  onSaved: () => void;
}

interface FormState {
  name: string;
  email: string;
  password: string;
  phone: string;
  department: string;
  designation: string;
  salary: string;
  joiningDate: string;
  status: string;
  role: string;
  reportingManager: string;
  profileImage: string;
}

const EMPTY: FormState = {
  name: '',
  email: '',
  password: '',
  phone: '',
  department: '',
  designation: '',
  salary: '',
  joiningDate: '',
  status: 'ACTIVE',
  role: 'EMPLOYEE',
  reportingManager: '',
  profileImage: '',
};

function validateForm(form: FormState, isEdit: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (form.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Enter a valid email address';
  if (!isEdit && form.password.length < 6) errors.password = 'Password must be at least 6 characters';
  if (isEdit && form.password && form.password.length < 6) errors.password = 'Password must be at least 6 characters';
  if (!/^\+?[0-9]{10,15}$/.test(form.phone.trim())) errors.phone = 'Phone must be 10-15 digits';
  if (!form.department.trim()) errors.department = 'Department is required';
  if (!form.designation.trim()) errors.designation = 'Designation is required';
  if (form.salary === '' || Number(form.salary) < 0 || Number.isNaN(Number(form.salary)))
    errors.salary = 'Salary must be a non-negative number';
  if (!form.joiningDate) errors.joiningDate = 'Joining date is required';
  return errors;
}

export default function EmployeeFormModal({ employee, onClose, onSaved }: Props) {
  const { user } = useAuth();
  const isEdit = Boolean(employee);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const [managers, setManagers] = useState<Employee[]>([]);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const roleOptions = useMemo<Role[]>(
    () => (isSuperAdmin ? ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] : ['HR_MANAGER', 'EMPLOYEE']),
    [isSuperAdmin]
  );

  useEffect(() => {
    if (employee) {
      setForm({
        name: employee.name,
        email: employee.email,
        password: '',
        phone: employee.phone,
        department: employee.department,
        designation: employee.designation,
        salary: String(employee.salary),
        joiningDate: employee.joiningDate.slice(0, 10),
        status: employee.status,
        role: employee.role,
        reportingManager: employee.reportingManager?._id || '',
        profileImage: employee.profileImage || '',
      });
    }
  }, [employee]);

  useEffect(() => {
    // Load potential managers for the dropdown
    api
      .get<{ data: { employees: Employee[] } }>('/api/employees?limit=100&status=ACTIVE')
      .then((res) => setManagers(res.data.employees.filter((m) => m._id !== employee?._id)))
      .catch(() => {});
  }, [employee?._id]);

  const set = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const clientErrors = validateForm(form, isEdit);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      salary: Number(form.salary),
      joiningDate: form.joiningDate,
      status: form.status,
      role: form.role,
      reportingManager: form.reportingManager || null,
      profileImage: form.profileImage.trim(),
    };
    if (form.password) payload.password = form.password;

    setSaving(true);
    try {
      if (isEdit && employee) {
        await api.put(`/api/employees/${employee._id}`, payload);
      } else {
        await api.post('/api/employees', payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (Object.keys(err.fieldErrors).length > 0) setErrors(err.fieldErrors);
        else setServerError(err.message);
      } else {
        setServerError('Something went wrong. Please try again.');
      }
      setSaving(false);
    }
  };

  const field = (
    label: string,
    key: keyof FormState,
    input: React.ReactNode
  ) => (
    <div>
      <label className="label">{label}</label>
      {input}
      {errors[key] && <p className="mt-1 text-xs text-rose-600">{errors[key]}</p>}
    </div>
  );

  return (
    <Modal title={isEdit ? `Edit ${employee?.name}` : 'Add Employee'} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {field('Full Name *', 'name', <input className="input" value={form.name} onChange={set('name')} placeholder="Jane Doe" />)}
          {field('Email *', 'email', <input type="email" className="input" value={form.email} onChange={set('email')} placeholder="jane@company.com" />)}
          {field(
            isEdit ? 'New Password (leave blank to keep)' : 'Password *',
            'password',
            <input type="password" className="input" value={form.password} onChange={set('password')} placeholder="Min 6 characters" />
          )}
          {field('Phone *', 'phone', <input className="input" value={form.phone} onChange={set('phone')} placeholder="+919876543210" />)}
          {field('Department *', 'department', <input className="input" value={form.department} onChange={set('department')} placeholder="Engineering" />)}
          {field('Designation *', 'designation', <input className="input" value={form.designation} onChange={set('designation')} placeholder="Software Engineer" />)}
          {field('Salary (₹/month) *', 'salary', <input type="number" min={0} className="input" value={form.salary} onChange={set('salary')} placeholder="80000" />)}
          {field('Joining Date *', 'joiningDate', <input type="date" className="input" value={form.joiningDate} onChange={set('joiningDate')} />)}
          {field(
            'Status',
            'status',
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          )}
          {field(
            'Role',
            'role',
            <select className="input" value={form.role} onChange={set('role')} disabled={!isSuperAdmin && form.role === 'SUPER_ADMIN'}>
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          )}
          {field(
            'Reporting Manager',
            'reportingManager',
            <select className="input" value={form.reportingManager} onChange={set('reportingManager')}>
              <option value="">— No manager —</option>
              {managers.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} · {m.designation}
                </option>
              ))}
            </select>
          )}
          {field('Profile Image URL', 'profileImage', <input className="input" value={form.profileImage} onChange={set('profileImage')} placeholder="https://…" />)}
        </div>

        {serverError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {serverError}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create Employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
