export function PriorityBadge({ value }: { value?: string | number }) {
  const rank = String(value ?? "").trim();
  if (!["1", "2", "3"].includes(rank)) return null;
  const label = "Приоритет " + rank;
  return (
    <i className="priority-badge" data-priority={rank} role="img" aria-label={label} title={label}>
      {rank}
    </i>
  );
}
