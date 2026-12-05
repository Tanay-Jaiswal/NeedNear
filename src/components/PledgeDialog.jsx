import { useState } from 'react';
import { X } from 'lucide-react';
import { createPledge } from '../lib/api.js';

// Helper promises to bring some quantity of one item.
// The pledge shows as "on the way"; the progress bar only moves when the
// organisation confirms receipt (coordinator flow, milestone M2).
export default function PledgeDialog({ item, onClose, onPledged }) {
  const [qty, setQty] = useState(Math.min(item.remaining, 1));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createPledge({ needItemId: item.id, qty });
      onPledged();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pledge-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-xl bg-white p-4 shadow-xl">
        <div className="flex items-start justify-between">
          <h2 id="pledge-title" className="text-lg font-semibold">
            Pledge {item.name.toLowerCase()}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Still needed: {item.remaining} {item.unit}. Your pledge shows as “on the way”. It counts only after the
          organisation confirms they received it.
        </p>
        <label htmlFor="qty" className="mt-4 block text-sm font-medium">
          Quantity ({item.unit})
        </label>
        <input
          id="qty"
          type="number"
          min={1}
          max={item.remaining}
          step={1}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          autoFocus
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
        />
        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-sm hover:bg-slate-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            Pledge
          </button>
        </div>
      </form>
    </div>
  );
}
