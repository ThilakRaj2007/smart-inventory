export default function StatusBadge({ value }) {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return <span className={`badge status-${slug}`}>{value}</span>;
}
