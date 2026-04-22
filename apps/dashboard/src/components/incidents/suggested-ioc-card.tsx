'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function SuggestedIocCard({
  incidentId,
  iocId,
  regex,
  rationale,
  category,
}: {
  incidentId: string;
  iocId: string;
  regex: string;
  rationale: string;
  category: string;
}) {
  const [done, setDone] = useState<'approved' | 'dismissed' | null>(null);

  const act = async (kind: 'approve' | 'dismiss') => {
    const res = await fetch(
      `/api/agent/incidents/${incidentId}/ioc/${iocId}/${kind}`,
      { method: 'POST' },
    );
    if (!res.ok) {
      toast.error('action failed');
      return;
    }
    setDone(kind === 'approve' ? 'approved' : 'dismissed');
    toast.success(kind === 'approve' ? 'Added to active patterns' : 'Dismissed');
  };

  if (done) {
    return (
      <div className="border border-border p-4 type-body-sm text-muted-foreground">
        IOC {done}.
      </div>
    );
  }

  return (
    <div className="border border-border p-4 space-y-3">
      <div className="type-caption text-muted-foreground">AI-suggested pattern</div>
      <div className="type-mono text-xs break-all">/{regex}/</div>
      <div className="type-body-sm text-muted-foreground">
        <strong>{category}</strong> — {rationale}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => act('approve')}>
          Add to library
        </Button>
        <Button size="sm" variant="outline" onClick={() => act('dismiss')}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
