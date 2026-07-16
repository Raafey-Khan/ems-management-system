export type Role = 'SUPER_ADMIN' | 'HR_MANAGER' | 'EMPLOYEE';
export type Status = 'ACTIVE' | 'INACTIVE';

export interface ManagerRef {
  _id: string;
  name: string;
  email: string;
  designation: string;
  employeeId: string;
  profileImage?: string;
}

export interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  salary: number;
  joiningDate: string;
  status: Status;
  role: Role;
  reportingManager: ManagerRef | null;
  profileImage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  departmentCount: number;
  departments: { name: string; count: number }[];
  roles: { role: Role; count: number }[];
  recentJoiners: Employee[];
}

export interface TreeNode {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  role: Role;
  status: Status;
  profileImage?: string;
  directReports: TreeNode[];
}

export interface ApiError {
  success: false;
  message: string;
  errors?: { field: string; message: string }[];
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  HR_MANAGER: 'HR Manager',
  EMPLOYEE: 'Employee',
};
