import Link from 'next/link';

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="type-display-lg">Settings</h1>
      <Link href="/settings/connect-locus" className="link-lime">
        Connect / manage Locus workspace →
      </Link>
    </div>
  );
}
