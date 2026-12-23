export default function LoadingState({ label = "Loading..." }) {
  return (
    <div className="grid min-h-56 place-items-center text-sm font-medium text-slate-500" role="status">
      <span className="flex items-center gap-3"><span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-brand" />{label}</span>
    </div>
  );
}
