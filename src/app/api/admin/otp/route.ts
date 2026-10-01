import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface OtpStoreItem {
  code: string;
  expiresAt: number;
}

const otpStore: Record<string, OtpStoreItem> = {};

/**
 * Helper to format phone number to clean standard format
 */
function cleanIdentifier(input: string): string {
  const trimmed = input.trim().toLowerCase();
  // If it looks like a phone number, strip non-digit characters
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
    const { action, identity, email, phone, otpCode } = body;

    const rawIdentity = identity || phone || email || '081329990699';
    const targetKey = cleanIdentifier(rawIdentity);

    // ACTION: REQUEST OTP
    if (action === 'request-otp') {
      const generatedCode = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

      otpStore[targetKey] = {
        code: generatedCode,
        expiresAt,
      };

      // Construct WhatsApp direct confirmation URL if phone number
      const isPhone = /^[0-9]+$/.test(targetKey);
      const formattedDisplay = isPhone
        ? `+${targetKey.replace(/(\d{2})(\d{4})(\d{4})(\d{0,4})/, '$1 $2-$3-$4')}`
        : targetKey;

      const waMessage = `Halo Admin Cahaya Sayur AR! Kode OTP 2-Langkah Anda adalah: *${generatedCode}*. Berlaku 5 menit.`;
      const waUrl = isPhone ? `https://wa.me/${targetKey}?text=${encodeURIComponent(waMessage)}` : undefined;

      return NextResponse.json({
        success: true,
        message: `Kode OTP 6-digit dikirim ke Nomor HP / WA ${formattedDisplay}`,
        targetDisplay: formattedDisplay,
        devCode: generatedCode,
        waUrl,
      });
    }

    // ACTION: VERIFY OTP
    if (action === 'verify-otp') {
      if (!otpCode) {
        return NextResponse.json({ success: false, error: 'Kode OTP wajib diisi' }, { status: 400 });
      }

      const storedData = otpStore[targetKey];

      if (!storedData) {
        return NextResponse.json(
          { success: false, error: 'Kode OTP belum diminta atau sudah kedaluwarsa. Minta ulang OTP.' },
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
          { success: false, error: 'Kode OTP yang Anda masukkan salah. Silakan periksa kembali.' },
          { status: 400 }
        );
      }

      // Success, remove OTP after use
      delete otpStore[targetKey];

      return NextResponse.json({
        success: true,
        message: 'Verifikasi OTP Nomor HP berhasil!',
        authToken: `auth_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      });
    }

    return NextResponse.json({ success: false, error: 'Aksi tidak dikenal' }, { status: 400 });
  } catch (error) {
    console.error('API Error in /api/admin/otp:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
