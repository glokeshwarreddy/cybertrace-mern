import { Modal } from './Modal.jsx';

export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
    <p className="text-sm leading-relaxed text-slate-300">{message}</p>
    <div className="mt-6 flex items-center justify-end gap-3">
      <button type="button" className="btn-secondary" onClick={onCancel} disabled={loading}>
        {cancelLabel}
      </button>
      <button
        type="button"
        className={variant === 'danger' ? 'btn-danger' : 'btn-primary'}
        onClick={onConfirm}
        disabled={loading}
      >
        {loading ? 'Processing...' : confirmLabel}
      </button>
    </div>
  </Modal>
);
