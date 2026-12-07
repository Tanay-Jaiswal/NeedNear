import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { createNeed, getCategories, listOrganizations } from '../lib/api.js';
import { useRole } from '../lib/role.jsx';

const EMPTY_ITEM = { name: '', qty_required: '', unit: 'pcs', perishable: false };

// Coordinator posts a new need by hand. Before it goes live, the duplicate /
// red-flag check runs (lib/duplicates.js). Flagged needs wait for a moderator.
// M4 will add "paste a message and let AI fill this form".
export default function PostNeed() {
  const { role } = useRole();
  const [orgs, setOrgs] = useState([]);
  const [form, setForm] = useState({
    org_id: '',
    title: '',
    category: 'food',
    deadline: '',
    people_affected: '',
    is_sos: false,
  });
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listOrganizations().then(setOrgs);
  }, []);

  if (role !== 'coordinator') {
    return <p className="p-4">Switch to the <strong>Coordinator</strong> role to post a need.</p>;
  }

  const update = (field, value) => setForm({ ...form, [field]: value });
  const updateItem = (index, field, value) =>
    setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const cleanItems = items
      .filter((item) => item.name.trim())
      .map((item) => ({ ...item, name: item.name.trim(), qty_required: Number(item.qty_required) }));
    if (cleanItems.length === 0) return setError('Add at least one item');
    if (cleanItems.some((item) => !Number.isInteger(item.qty_required) || item.qty_required <= 0)) {
      return setError('Every item needs a whole-number quantity above 0');
    }

    setSaving(true);
    try {
      const saved = await createNeed({
        ...form,
        title: form.title.trim(),
        deadline: form.deadline ? new Date(`${form.deadline}T23:59:00`).toISOString() : null,
        people_affected: form.people_affected === '' ? null : Number(form.people_affected),
        items: cleanItems,
      });
      setResult(saved);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-4">
        {result.status === 'open' ? (
          <>
            <h1 className="text-lg font-bold text-green-800">Published</h1>
            <p className="mt-1 text-sm">No duplicates or red flags found. The need is now on the map.</p>
            <Link to={`/needs/${result.id}`} className="mt-3 inline-block text-teal-700 underline">
              Open the need
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold text-orange-800">Sent to a moderator for review</h1>
            <p className="mt-1 text-sm">The check found:</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {result.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-slate-600">It will appear on the map once a moderator approves it.</p>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setItems([{ ...EMPTY_ITEM }]);
          }}
          className="mt-3 block text-sm text-teal-700 underline"
        >
          Post another need
        </button>
      </div>
    );
  }

  const input = 'mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm';

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-4">
      <h1 className="text-xl font-bold">Post a need</h1>
      <p className="text-sm text-slate-600">Before publishing, we check for duplicates and red flags.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">
          Organisation
          <select required value={form.org_id} onChange={(e) => update('org_id', e.target.value)} className={input}>
            <option value="">Choose…</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Title
          <input required value={form.title} onChange={(e) => update('title', e.target.value)} className={input} />
        </label>
        <label className="text-sm font-medium">
          Category
          <select value={form.category} onChange={(e) => update('category', e.target.value)} className={input}>
            {getCategories().map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Deadline
          <input type="date" value={form.deadline} onChange={(e) => update('deadline', e.target.value)} className={input} />
        </label>
        <label className="text-sm font-medium">
          People affected
          <input
            type="number"
            min={0}
            value={form.people_affected}
            onChange={(e) => update('people_affected', e.target.value)}
            className={input}
          />
        </label>
        <label className="flex items-center gap-2 self-end text-sm font-medium">
          <input type="checkbox" checked={form.is_sos} onChange={(e) => update('is_sos', e.target.checked)} />
          SOS (emergency)
        </label>
      </div>

      <h2 className="mt-5 font-semibold">Items</h2>
      <div className="mt-2 space-y-2">
        {items.map((item, index) => (
          <div key={index} className="grid grid-cols-[1fr_5rem_5rem_auto] items-end gap-2 sm:grid-cols-[1fr_6rem_6rem_auto_auto]">
            <label className="text-xs text-slate-500">
              Item
              <input
                aria-label={`Item ${index + 1} name`}
                value={item.name}
                onChange={(e) => updateItem(index, 'name', e.target.value)}
                className={input}
              />
            </label>
            <label className="text-xs text-slate-500">
              Qty
              <input
                aria-label={`Item ${index + 1} quantity`}
                type="number"
                min={1}
                value={item.qty_required}
                onChange={(e) => updateItem(index, 'qty_required', e.target.value)}
                className={input}
              />
            </label>
            <label className="text-xs text-slate-500">
              Unit
              <input
                aria-label={`Item ${index + 1} unit`}
                value={item.unit}
                onChange={(e) => updateItem(index, 'unit', e.target.value)}
                className={input}
              />
            </label>
            <label className="col-span-3 flex items-center gap-1 text-xs text-slate-600 sm:col-span-1 sm:pb-2">
              <input
                type="checkbox"
                checked={item.perishable}
                onChange={(e) => updateItem(index, 'perishable', e.target.checked)}
              />
              Perishable
            </label>
            <button
              type="button"
              aria-label={`Remove item ${index + 1}`}
              onClick={() => setItems(items.filter((_, i) => i !== index))}
              disabled={items.length === 1}
              className="row-start-1 col-start-4 rounded p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30 sm:col-start-5"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setItems([...items, { ...EMPTY_ITEM }])}
        className="mt-2 inline-flex items-center gap-1 text-sm text-teal-700"
      >
        <Plus size={16} /> Add item
      </button>

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          Check and publish
        </button>
      </div>
    </form>
  );
}
