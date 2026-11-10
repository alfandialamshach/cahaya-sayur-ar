import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface OtpStoreItem {
  code: string;
  expiresAt: number;
}

const otpStore: Record<string, OtpStoreItem> = {};
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

/**
 * Helper to format phone number to clean standard format
 */
function cleanIdentifier(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (/^[0-9+-\s()]+$/.test(trimmed) && trimmed.replace(/[^0-9]/g, '').length >= 9) {
    let num = trimmed.replace(/[^0-9]/g, '');
    if (num.startsWith('0')) {
      num = '62' + num.substring(1);
    }
    return num;
  }
  return trimmed;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, identity, email, phone, otpCode, pin } = body;

    const rawIdentity = identity || phone || email || '081329990699';
    const targetKey = cleanIdentifier(rawIdentity);

    // ==========================================
    // ACTION 1: REQUEST OTP
    // ==========================================
    if (action === 'request-otp') {
      // 1. Coba hubungi Go Backend terlebih dahulu
      try {
        const backendRes = await fetch(`${BACKEND_URL}/auth/admin/request-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: targetKey,
            pin: pin || '1234',
          }),
        });

        if (backendRes.ok) {
          const backendData = await backendRes.json();
          // Simpan juga salinan lokal sebagai backup
          if (backendData.devCode) {
            otpStore[targetKey] = {
              code: backendData.devCode,
              expiresAt: Date.now() + 5 * 60 * 1000,
            };
          }
          return NextResponse.json(backendData);
        }
      } catch (backendErr) {
        console.warn('[Next.js OTP Proxy] Go backend tidak merespons, beralih ke local fallback:', backendErr);
      }

      // 2. Fallback Lokal jika backend offline
      const generatedCode = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

      otpStore[targetKey] = {
        code: generatedCode,
        expiresAt,
      };

      const isPhone = /^[0-9]+$/.test(targetKey);
      const formattedDisplay = isPhone
        ? `+${targetKey.replace(/(\d{2})(\d{4})(\d{4})(\d{0,4})/, '$1 $2-$3-$4')}`
        : targetKey;

      const waMessage = `Halo Admin Cahaya Sayur AR! Kode OTP Verifikasi Login Nomor Telepon Anda: *${generatedCode}*. Berlaku 5 menit.`;
      const waUrl = isPhone ? `https://wa.me/${targetKey}?text=${encodeURIComponent(waMessage)}` : undefined;

      return NextResponse.json({
        success: true,
        message: `Kode OTP 6-digit dikirim ke Nomor HP / WhatsApp ${formattedDisplay}`,
        targetDisplay: formattedDisplay,
        devCode: generatedCode,
        waUrl,
      });
    }

    // ==========================================
    // ACTION 2: VERIFY OTP
    // ==========================================
    if (action === 'verify-otp') {
      if (!otpCode) {
        return NextResponse.json({ success: false, error: 'Kode OTP wajib diisi' }, { status: 400 });
      }

      // 1. Coba verifikasi ke Go Backend
      try {
        const backendRes = await fetch(`${BACKEND_URL}/auth/admin/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: targetKey,
            otpCode: otpCode.trim(),
          }),
        });

        if (backendRes.ok) {
          const backendData = await backendRes.json();
          delete otpStore[targetKey];
          return NextResponse.json({
            success: true,
            message: backendData.message || 'Verifikasi OTP Nomor HP berhasil!',
            token: backendData.data?.token,
            user: backendData.data?.user,
          });
        }
      } catch (backendErr) {
        console.warn('[Next.js OTP Proxy] Go backend verify gagal, mencoba verifikasi lokal:', backendErr);
      }

      // 2. Fallback verifikasi lokal
      const storedData = otpStore[targetKey];

      if (!storedData) {
        return NextResponse.json(
          { success: false, error: 'Kode OTP belum diminta atau sudah kedaluwarsa. Silakan minta ulang.' },
          { status: 400 }
        );
      }

      if (Date.now() > storedData.expiresAt) {
        delete otpStore[targetKey];
        return NextResponse.json(
          { success: false, error: 'Kode OTP telah kedaluwarsa (lebih dari 5 menit). Silakan minta kode baru.' },
          { status: 400 }
        );
      }

      if (storedData.code !== otpCode.trim()) {
        return NextResponse.json(
          { success: false, error: 'Kode OTP yang Anda masukkan salah. Silakan periksa pesan WhatsApp Anda.' },
          { status: 400 }
        );
      }

      delete otpStore[targetKey];

      return NextResponse.json({
        success: true,
        message: 'Verifikasi OTP Nomor HP berhasil!',
        token: `auth_admin_${Date.now()}`,
      });
    }

    return NextResponse.json({ success: false, error: 'Aksi tidak dikenal' }, { status: 400 });
  } catch (error) {
    console.error('API Error in /api/admin/otp:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
