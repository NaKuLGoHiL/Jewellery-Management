export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-4">
      <div className="skeleton h-6 w-48 rounded-md" />
      <div className="skeleton h-9 w-full max-w-xl rounded-md" />
      <div className="skeleton h-96 rounded-xl" />
    </div>
  );
}
