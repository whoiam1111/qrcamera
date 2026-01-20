import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyQrToken } from '@/lib/qr';

export async function POST(req: NextRequest) {
    try {
        const { token, type } = (await req.json()) as {
            token?: string;
            type?: 'IN' | 'OUT';
        };

        if (!token) {
            return NextResponse.json({ ok: false, error: 'token required' }, { status: 400 });
        }
        if (type !== 'IN' && type !== 'OUT') {
            return NextResponse.json({ ok: false, error: 'type must be IN or OUT' }, { status: 400 });
        }

        const { uid } = verifyQrToken(token);

        // ✅ 유저 조회
        const users = (await sql`
      select id, name from users where id = ${uid} limit 1
    `) as { id: number; name: string }[];

        if (users.length === 0) {
            return NextResponse.json({ ok: false, error: 'user not found' }, { status: 404 });
        }

        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;

        const device = req.headers.get('user-agent') || null;

        // ✅ 출결 로그 insert
        const rows = (await sql`
      insert into attendance_logs (user_id, type, device, ip)
      values (${uid}, ${type}::attendance_type, ${device}, ${ip})
      returning id, scanned_at
    `) as { id: number; scanned_at: string }[];

        return NextResponse.json({
            ok: true,
            user: users[0],
            log: rows[0],
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? 'unknown error' }, { status: 400 });
    }
}
