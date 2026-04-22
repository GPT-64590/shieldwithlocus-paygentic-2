'use client';
import { useState } from 'react';

export function RemediationChecklist({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  return (
    <div className="space-y-2">
      <h3 className="type-caption text-muted-foreground">{title}</h3>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={checked.has(i)}
              onChange={() =>
                setChecked((s) => {
                  const n = new Set(s);
                  n.has(i) ? n.delete(i) : n.add(i);
                  return n;
                })
              }
              className="mt-1 accent-[var(--color-lime)]"
            />
            <span className={checked.has(i) ? 'text-muted-foreground line-through' : ''}>
              {it}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
