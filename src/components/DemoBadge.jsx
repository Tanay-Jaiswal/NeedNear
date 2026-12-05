// Small label for anything that is mocked in the demo.
export default function DemoBadge({ children }) {
  return (
    <span className="inline-block rounded border border-dashed border-slate-400 bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
      {children}
    </span>
  );
}
