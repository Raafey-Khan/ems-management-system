'use client';

import { useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { Modal } from '@/components/ui';

interface ImportResult {
  created: number;
  failed: number;
  errors: { row: number; email: string; message: string }[];
}

export default function CsvImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');

  const handleImport = async () => {
    if (!file) {
      setError('Please choose a CSV file first.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.postForm<{ data: ImportResult }>('/api/employees/import', form);
      setResult(res.data);
      onImported();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Import failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal title="Import Employees from CSV" onClose={onClose}>
      {result ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
            {result.created} employee(s) imported, {result.failed} failed.
          </div>
          {result.errors.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 text-sm dark:border-slate-700">
              {result.errors.map((e, i) => (
                <div key={i} className="border-b border-slate-100 px-3 py-2 last:border-0 dark:border-slate-800">
                  <span className="font-semibold">Row {e.row}</span> ({e.email}): {e.message}
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end">
            <button onClick={onClose} className="btn-primary">
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Upload a CSV with columns:{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">
              name, email, phone, department, designation, salary, joiningDate
            </code>{' '}
            (optional: <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">password, status, role</code>).
            Default password is <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">Welcome@123</code>.
          </p>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center transition hover:border-brand-400 dark:border-slate-700">
            <FileUp className="h-8 w-8 text-slate-400" />
            <span className="text-sm font-medium">{file ? file.name : 'Click to choose a .csv file'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setError('');
              }}
            />
          </label>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleImport} disabled={uploading} className="btn-primary">
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              Import
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
