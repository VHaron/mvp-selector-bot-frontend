export function PriorityBadge({ value }: { value?: string | number }) {
  const rank = String(value ?? "").trim();
  if (!["1", "2", "3"].includes(rank)) return null;
  const label = "Приоритет " + rank;
  return (
    <i className="priority-badge" data-priority={rank} role="img" aria-label={label} title={label} />
  );
}

export function TournamentName({ name, priority, text = name }: {
  name: string;
  priority?: string | number;
  text?: string;
}) {
  const rank = String(priority ?? "").trim();
  const label = ["1", "2", "3"].includes(rank) ? name + " · Приоритет " + rank : name;
  return (
    <span className="tournament-name" data-priority={rank} title={label}
      onClick={event => event.stopPropagation()}>
      {text}
    </span>
  );
}
