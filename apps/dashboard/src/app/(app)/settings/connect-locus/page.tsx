import { ConnectLocusForm } from '@/components/settings/connect-locus-form';

export default function ConnectLocusPage() {
  return (
    <div className="space-y-6">
      <h1 className="type-display-lg">Connect your Locus workspace</h1>
      <p className="type-body text-muted-foreground max-w-xl">
        ShieldWithLocus currently operates as a shared demo environment. Every
        account sees the same live incidents from{' '}
        <code className="font-mono text-foreground">shield-demo-vulnerable</code>{' '}
        on the operator&rsquo;s Locus workspace. Per-account workspace scoping
        ships post-hackathon &mdash; until then this form is read-only.
      </p>
      <ConnectLocusForm />
    </div>
  );
}
