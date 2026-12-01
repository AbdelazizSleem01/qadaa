const NEXTAUTH_ERROR_MAP: Record<string, string> = {
  CredentialsSignin: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  OAuthSignin: 'تعذر بدء تسجيل الدخول عبر Google، يرجى المحاولة مجدداً.',
  OAuthCallback: 'حدثت مشكلة أثناء تأكيد الدخول عبر Google، يرجى المحاولة مجدداً.',
  OAuthCreateAccount: 'تعذر إنشاء الحساب عبر Google، حاول مجدداً.',
  OAuthAccountNotLinked: 'هذا البريد مسجل بالفعل بطريقة دخول أخرى.',
  AccessDenied: 'تم رفض الوصول أو إلغاء تسجيل الدخول.',
  inactive: 'تم إيقاف هذا الحساب من قبل الأدمن.',
  Configuration: 'تعذر إتمام الاتصال بالخادم حالياً، يرجى المحاولة بعد قليل.',
  Default: 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.',
};

const TECHNICAL_ERROR_PATTERNS = [
  /querySrv/i,
  /ECONNREFUSED/i,
  /ENOTFOUND/i,
  /ETIMEDOUT/i,
  /EAI_AGAIN/i,
  /ECONNRESET/i,
  /Mongo/i,
  /mongoose/i,
  /E11000/i,
  /fetch failed/i,
  /NetworkError/i,
  /SSL|TLS/i,
  /bad auth/i,
  /SyntaxError/i,
  /TypeError/i,
  /ReferenceError/i,
  /URI/i,
  /MONGODB_URI/i,
];

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

/**
 * Convert raw technical, database, or NextAuth error codes into calm, user-friendly Arabic messages.
 */
export function toFriendlyArabicError(
  input: unknown,
  fallback = 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.'
): string {
  const raw =
    typeof input === 'string'
      ? input.trim()
      : input instanceof Error
        ? input.message.trim()
        : '';

  if (!raw) return fallback;

  if (NEXTAUTH_ERROR_MAP[raw]) {
    return NEXTAUTH_ERROR_MAP[raw];
  }

  if (TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(raw))) {
    if (/E11000/i.test(raw)) {
      return 'هذه البيانات مسجلة بالفعل.';
    }
    return 'تعذر الاتصال بالخادم حالياً، يرجى التحقق من الاتصال والمحاولة بعد قليل.';
  }

  if (ARABIC_CHAR_REGEX.test(raw)) {
    return raw;
  }

  return fallback;
}
