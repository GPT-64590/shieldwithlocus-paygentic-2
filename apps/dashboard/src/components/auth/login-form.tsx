'use client';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const FormSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
type FormData = z.infer<typeof FormSchema>;

const DEMO_EMAIL = 'demo@shieldwithlocus.local';
const DEMO_PASSWORD = 'demo1234';

export function LoginForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(FormSchema),
  });

  async function signInWith(email: string, password: string) {
    const result = await signIn('credentials', { email, password, redirect: false });
    if (result?.error) {
      toast.error('invalid credentials');
      return;
    }
    router.push('/command-center');
  }

  async function onSubmit(values: FormData) {
    await signInWith(values.email, values.password);
  }

  async function onDemo() {
    await signInWith(DEMO_EMAIL, DEMO_PASSWORD);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <h1 className="type-display-lg">Sign in</h1>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" {...register('email')} />
        {errors.email && <p className="type-body-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" {...register('password')} />
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'signing in…' : 'Sign in'}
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
        New here?{' '}
        <Link href="/register" className="link-lime">
          Create an account
        </Link>
      </p>
    </form>
  );
}
