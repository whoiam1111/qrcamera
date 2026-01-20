import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest) {
    try {
        const { token, type } = (await req.json()) as {
            token?: string; // QR에서 읽힌 원문
            type?: 'IN' | 'OUT'; // 출석/퇴실
        };

        if (!token) {
            return NextResponse.json({ ok: false, error: 'token required' }, { status: 400 });
        }
        if (type !== 'IN' && type !== 'OUT') {
            return NextResponse.json({ ok: false, error: 'type must be IN or OUT' }, { status: 400 });
        }

        // ✅ QR 문자열 그대로 유저 매칭
        const users = (await sql`
      select id, name
      from users
      where qr_token = ${token}
      limit 1
    `) as { id: number; name: string }[];

        if (users.length === 0) {
            return NextResponse.json({ ok: false, error: '등록되지 않은 QR 입니다' }, { status: 404 });
        }

        const uid = users[0].id;

        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;

        const device = req.headers.get('user-agent') || null;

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
