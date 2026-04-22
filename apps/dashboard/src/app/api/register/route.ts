import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { users } from '@db/schema';
import { db } from '@/lib/db';

const BodySchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) return NextResponse.json({ error: 'email already registered' }, { status: 409 });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await db.insert(users).values({ email, passwordHash });

  return NextResponse.json({ ok: true });
}
