'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, UserCog } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import type { Employee, TreeNode } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { Avatar, EmptyState, Modal, RoleBadge, Spinner, StatusBadge } from '@/components/ui';

function TreeBranch({
  node,
  depth,
  onAssign,
  canAssign,
}: {
  node: TreeNode;
  depth: number;
  onAssign: (node: TreeNode) => void;
  canAssign: boolean;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasReports = node.directReports.length > 0;

  return (
    <div className={depth > 0 ? 'ml-5 border-l border-slate-200 pl-4 dark:border-slate-700' : ''}>
      <div className="group my-1.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition hover:border-brand-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700">
        <button
          onClick={() => setExpanded((e) => !e)}
          className={`rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 ${hasReports ? '' : 'invisible'}`}
          aria-label={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>

        <Avatar name={node.name} src={node.profileImage} size={34} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{node.name}</p>
            <RoleBadge role={node.role} />
            <StatusBadge status={node.status} />
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {node.designation} · {node.department} · {node.employeeId}
          </p>
        </div>

        {hasReports && (
          <span className="hidden whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400 sm:inline">
            {node.directReports.length} report{node.directReports.length === 1 ? '' : 's'}
          </span>
        )}

        {canAssign && (
          <button
            onClick={() => onAssign(node)}
            className="rounded-lg p-2 text-slate-300 opacity-0 transition hover:bg-slate-100 hover:text-brand-600 group-hover:opacity-100 dark:hover:bg-slate-800"
            title="Change reporting manager"
          >
            <UserCog className="h-4 w-4" />
          </button>
        )}
      </div>

      {expanded && hasReports && (
        <div>
          {node.directReports.map((child) => (
            <TreeBranch key={child._id} node={child} depth={depth + 1} onAssign={onAssign} canAssign={canAssign} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrganizationPage() {
  const { user } = useAuth();
  const [tree, setTree] = useState<TreeNode[] | null>(null);
  const [error, setError] = useState('');
  const [assignTarget, setAssignTarget] = useState<TreeNode | null>(null);
  const [managers, setManagers] = useState<Employee[]>([]);
  const [selectedManager, setSelectedManager] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const canAssign = user?.role === 'SUPER_ADMIN';

  const fetchTree = useCallback(() => {
    api
      .get<{ data: { tree: TreeNode[] } }>('/api/organization/tree')
      .then((res) => setTree(res.data.tree))
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : 'Failed to load organization tree.'));
  }, []);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  const openAssign = async (node: TreeNode) => {
    setAssignTarget(node);
    setAssignError('');
    setSelectedManager('');
    try {
      const res = await api.get<{ data: { employees: Employee[] } }>('/api/employees?limit=100&status=ACTIVE');
      setManagers(res.data.employees.filter((m) => m._id !== node._id));
    } catch {
      setManagers([]);
    }
  };

  const handleAssign = async () => {
    if (!assignTarget) return;
    setAssigning(true);
    setAssignError('');
    try {
      await api.patch(`/api/employees/${assignTarget._id}/manager`, {
        managerId: selectedManager || null,
      });
      setAssignTarget(null);
      fetchTree();
    } catch (err) {
      setAssignError(err instanceof ApiRequestError ? err.message : 'Failed to assign manager.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Organization</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Reporting hierarchy across the company
          {canAssign && ' — hover over an employee to reassign their manager'}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {tree === null && !error ? (
        <Spinner label="Building organization tree…" />
      ) : tree && tree.length === 0 ? (
        <EmptyState title="No employees yet" />
      ) : (
        <div className="card p-4">
          {tree?.map((root) => (
            <TreeBranch key={root._id} node={root} depth={0} onAssign={openAssign} canAssign={canAssign} />
          ))}
        </div>
      )}

      {assignTarget && (
        <Modal title={`Reporting manager for ${assignTarget.name}`} onClose={() => setAssignTarget(null)}>
          <div className="space-y-4">
            <div>
              <label className="label">New Reporting Manager</label>
              <select className="input" value={selectedManager} onChange={(e) => setSelectedManager(e.target.value)}>
                <option value="">— No manager (top level) —</option>
                {managers.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} · {m.designation}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-400">
                Circular reporting chains are automatically rejected by the server.
              </p>
            </div>

            {assignError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                {assignError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setAssignTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleAssign} disabled={assigning} className="btn-primary">
                {assigning ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
