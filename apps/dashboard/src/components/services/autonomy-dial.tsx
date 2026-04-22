'use client';
import { useState } from 'react';
import type { Autonomy } from '@shield/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

const OPTIONS: Array<{ value: Autonomy; label: string }> = [
  { value: 'observe', label: 'Observe — alert only' },
  { value: 'contain', label: 'Contain — auto scale-to-zero + rollback' },
  { value: 'recover', label: 'Recover — auto rebuild on CRITICAL' },
  { value: 'paranoid', label: 'Paranoid — block redeploys on HIGH+' },
];

export function AutonomyDial({
  serviceId,
  value,
}: {
  serviceId: string;
  value: Autonomy;
}) {
  const [current, setCurrent] = useState<Autonomy>(value);

  async function onChange(v: string | null) {
    if (!v) return;
    const next = v as Autonomy;
    setCurrent(next);
    const res = await fetch(`/api/agent/api/services/${serviceId}/autonomy`, {
      method: 'PATCH',
      body: JSON.stringify({ autonomy: next }),
      headers: { 'content-type': 'application/json' },
    });
    if (!res.ok) toast.error('failed to update autonomy');
    else toast.success(`autonomy set to ${next}`);
  }

  return (
    <Select value={current} onValueChange={onChange}>
      <SelectTrigger className="w-64">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
