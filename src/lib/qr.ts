import crypto from 'crypto';

const secret = process.env.QR_SIGNING_SECRET;
if (!secret) throw new Error('QR_SIGNING_SECRET is missing');

export type QrPayload = {
    uid: number;
    exp: number; // epoch ms
};

function hmac(input: string) {
    return crypto.createHmac('sha256', secret!).update(input).digest('hex');
}

export function makeQrToken(payload: QrPayload) {
    const body = `${payload.uid}.${payload.exp}`;
    const sig = hmac(body);
    return `${body}.${sig}`; // e.g. "12.1737373737373.abcd..."
}

export function verifyQrToken(token: string): QrPayload {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Invalid token format');

    const uid = Number(parts[0]);
    const exp = Number(parts[1]);
    const sig = parts[2];

    if (!Number.isFinite(uid) || !Number.isFinite(exp)) {
        throw new Error('Invalid token payload');
    }

    const body = `${uid}.${exp}`;
    const expected = hmac(body);

    // timing-safe compare
    const ok = expected.length === sig.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));

    if (!ok) throw new Error('Bad signature');
    if (Date.now() > exp) throw new Error('Token expired');

    return { uid, exp };
}
