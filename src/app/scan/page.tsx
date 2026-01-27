'use client';

import { useEffect, useRef, useState } from 'react';
import QrScanner from 'qr-scanner';

type Result =
    | { ok: true; user: { id: number; name: string }; log: { id: number; scanned_at: string } }
    | { ok: false; error: string };

export default function ScanPage() {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const scannerRef = useRef<QrScanner | null>(null);

    const lastTokenRef = useRef<string | null>(null); // ✅ 중복 방지용

    const [type, setType] = useState<'IN' | 'OUT'>('IN');
    const [status, setStatus] = useState<string>('카메라 준비 중...');
    const [last, setLast] = useState<Result | null>(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        setLoading(true);

        const scanner = new QrScanner(
            video,
            async (scanResult: { data: string }) => {
                const token = scanResult.data;

                // 🚫 처리 중이거나 같은 QR 연속 감지 방지
                if (busy) return;
                if (lastTokenRef.current === token) return;

                lastTokenRef.current = token;
                setBusy(true);

                try {
                    setStatus('스캔됨 → 서버 기록 중...');

                    const res = await fetch('/api/attendance/check', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ token, type }),
                    });

                    const json = (await res.json()) as Result;
                    setLast(json);

                    if (json.ok) {
                        setStatus(`✅ ${json.user.name} (${type}) 기록 완료`);
                    } else {
                        setStatus(`❌ 실패: ${json.error}`);
                    }
                } catch (e: any) {
                    setLast({ ok: false, error: e?.message ?? 'network error' });
                    setStatus('❌ 네트워크 오류');
                } finally {
                    // 🔁 연속 스캔 리셋
                    setTimeout(() => {
                        setBusy(false);
                        lastTokenRef.current = null;

                        scannerRef.current?.stop();
                        scannerRef.current?.start();
                    }, 1200);
                }
            },
            {
                returnDetailedScanResult: true,
                highlightScanRegion: true,
            },
        );

        scannerRef.current = scanner;

        (async () => {
            try {
                setStatus('카메라 권한 요청 중...');
                await scanner.start();
                setLoading(false);
                setStatus('카메라 ON. 다음 사람 QR을 보여주세요.');
            } catch (err: any) {
                setLoading(true);
                setStatus(`카메라 연결 대기 중... (${err?.message ?? ''})`);
            }
        })();

        return () => {
            scanner.stop();
            scanner.destroy();
            scannerRef.current = null;
        };
    }, [type]);

    return (
        <div style={{ maxWidth: 720, margin: '0 auto', padding: 20, fontFamily: 'system-ui' }}>
            <h1 style={{ fontSize: 24, fontWeight: 700 }}>QR 출결 스캔</h1>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
                <label style={{ fontWeight: 600 }}>기록 타입</label>
                <select value={type} onChange={(e) => setType(e.target.value as any)}>
                    <option value="IN">IN (출석)</option>
                    <option value="OUT">OUT (퇴실)</option>
                </select>
            </div>

            <p style={{ marginTop: 10 }}>{status}</p>

            {/* 📷 카메라 영역 */}
            <div
                style={{
                    marginTop: 12,
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid #ddd',
                    position: 'relative',
                    minHeight: 280,
                }}
            >
                <video
                    ref={videoRef}
                    style={{
                        width: '100%',
                        display: loading ? 'none' : 'block',
                    }}
                    muted
                    playsInline
                />

                {/* ⏳ 로딩 */}
                {loading && (
                    <div
                        style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#fafafa',
                            color: '#555',
                            gap: 12,
                        }}
                    >
                        <div
                            style={{
                                width: 40,
                                height: 40,
                                border: '4px solid #ddd',
                                borderTop: '4px solid #333',
                                borderRadius: '50%',
                                animation: 'spin 1s linear infinite',
                            }}
                        />
                        <div>카메라 연결 중입니다...</div>
                    </div>
                )}
            </div>

            {/* 📄 최근 결과 */}
            <div style={{ marginTop: 16, padding: 12, border: '1px solid #eee', borderRadius: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>최근 결과</div>

                {!last && <div style={{ color: '#666' }}>아직 스캔된 결과가 없습니다.</div>}

                {last && last.ok && (
                    <div>
                        <div>
                            이름: <b>{last.user.name}</b> (ID: {last.user.id})
                        </div>
                        <div>로그ID: {last.log.id}</div>
                        <div>시간: {new Date(last.log.scanned_at).toLocaleString()}</div>
                    </div>
                )}

                {last && !last.ok && <div style={{ color: 'crimson' }}>{last.error}</div>}
            </div>

            <style jsx>{`
                @keyframes spin {
                    from {
                        transform: rotate(0deg);
                    }
                    to {
                        transform: rotate(360deg);
                    }
                }
            `}</style>
        </div>
    );
}
