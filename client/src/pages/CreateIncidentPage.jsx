import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { incidentApi } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { INCIDENT_CATEGORIES, INCIDENT_SEVERITIES } from '../utils/constants.js';
import { getErrorMessage } from '../utils/formatters.js';

export const CreateIncidentPage = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Suspicious activity',
    severity: 'Medium',
    affectedSystem: '',
    detectionDate: new Date().toISOString().slice(0, 16),
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 4) next.title = 'Title must be at least 4 characters.';
    if (form.description.trim().length < 10)
      next.description = 'Description must be at least 10 characters.';
    if (form.affectedSystem.trim().length < 2)
      next.affectedSystem = 'Affected system is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        affectedSystem: form.affectedSystem.trim(),
        detectionDate: new Date(form.detectionDate).toISOString(),
      };
      const { data } = await incidentApi.create(payload);
      toast.success(`Incident ${data.data.incident.incidentId} created.`);
      navigate(`/incidents/${data.data.incident._id}`);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to create incident.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/incidents"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-cyan-400"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Incidents
      </Link>

      <div className="glass-panel rounded-2xl p-6">
        <h2 className="text-xl font-semibold text-white">Log New Security Incident</h2>
        <p className="mt-1 text-sm text-slate-400">
          A unique Incident ID (INC-YYYY-XXXX) will be assigned automatically.
        </p>

        {serverError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-slate-200">
              Incident Title
            </label>
            <input
              id="title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Suspicious SSH login attempts on jump host"
              className="input-field"
            />
            {errors.title && <p className="mt-1 text-xs text-red-400">{errors.title}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-200">
                Category
              </label>
              <select
                id="category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="input-field"
              >
                {INCIDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="severity" className="mb-1.5 block text-sm font-medium text-slate-200">
                Severity
              </label>
              <select
                id="severity"
                value={form.severity}
                onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
                className="input-field"
              >
                {INCIDENT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="affectedSystem"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Affected System / Asset
              </label>
              <input
                id="affectedSystem"
                type="text"
                value={form.affectedSystem}
                onChange={(e) => setForm((f) => ({ ...f, affectedSystem: e.target.value }))}
                placeholder="e.g., web-api-02.internal"
                className="input-field"
              />
              {errors.affectedSystem && (
                <p className="mt-1 text-xs text-red-400">{errors.affectedSystem}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="detectionDate"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Detection Date & Time
              </label>
              <input
                id="detectionDate"
                type="datetime-local"
                value={form.detectionDate}
                onChange={(e) => setForm((f) => ({ ...f, detectionDate: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Description
            </label>
            <textarea
              id="description"
              rows={5}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Summarize indicators observed, initial triage details, and scope..."
              className="input-field"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-400">{errors.description}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link to="/incidents" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Creating...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
