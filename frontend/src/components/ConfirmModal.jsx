import Modal from './Modal';

export default function ConfirmModal({ title = 'Please confirm', message, confirmLabel = 'Confirm', onConfirm, onClose, busy }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working...' : confirmLabel}</button>
        </>
      }
    >
      <p className="mb-0">{message}</p>
    </Modal>
  );
}
