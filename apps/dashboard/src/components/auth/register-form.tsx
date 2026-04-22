'use client';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const FormSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'at least 8 characters'),
});
type FormData = z.infer<typeof FormSchema>;

const DEMO_EMAIL = 'demo@shieldwithlocus.local';
const DEMO_PASSWORD = 'demo1234';

export function RegisterForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(FormSchema) });

  async function onSubmit(values: FormData) {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(values),
    });
    if (!res.ok) {
      const { error } = await res.json();
      toast.error(error ?? 'registration failed');
      return;
    }
    toast.success('account created — signing you in');
    await signIn('credentials', { email: values.email, password: values.password, redirect: false });
    router.push('/settings/connect-locus');
  }

  async function onDemo() {
    const result = await signIn('credentials', {
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      redirect: false,
    });
    if (result?.error) {
      toast.error('demo account unavailable — try signing up');
      return;
    }
    router.push('/command-center');
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <h1 className="type-display-lg">Create your ShieldWithLocus account</h1>
      <p className="type-body-sm text-muted-foreground">Connect a Locus workspace after sign-up.</p>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" {...register('email')} />
        {errors.email && <p className="type-body-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" {...register('password')} />
        {errors.password && <p className="type-body-sm text-destructive">{errors.password.message}</p>}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'creating…' : 'Create account'}
      </Button>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-background px-2 type-body-sm text-muted-foreground">or</span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={onDemo}
        disabled={isSubmitting}
      >
        Use demo account
      </Button>

      <p className="type-body-sm text-center text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="link-lime">
          Sign in
        </Link>
      </p>
    </form>
  );
}
