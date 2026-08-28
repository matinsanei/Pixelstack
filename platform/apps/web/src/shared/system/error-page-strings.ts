// Self-contained bilingual strings for error pages rendered OUTSIDE the
// [locale] layout (app/error.tsx, app/not-found.tsx, app/global-error.tsx)
// where no NextIntlClientProvider exists.

export function isFaPathname(pathname: string): boolean {
  return pathname.startsWith("/fa");
}

export const errorStrings = {
  fa: {
    code: "Error code: 500",
    title: "مشکلی پیش آمد",
    description: "خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید یا به صفحه اصلی بازگردید.",
    tryAgain: "تلاش مجدد",
    backToHome: "بازگشت به صفحه اصلی",
    details: "جزئیات خطا",
    errorId: "شناسه خطا:",
  },
  en: {
    code: "Error code: 500",
    title: "Something went wrong",
    description: "An unexpected error occurred. Please try again or return to the homepage.",
    tryAgain: "Try Again",
    backToHome: "Back to Home",
    details: "Error Details",
    errorId: "Error ID:",
  },
};

export const notFoundStrings = {
  fa: {
    errorCode: "کد خطا: 404",
    title: "ای وای! لیوانمون رو اینجا گم کردیم!",
    description: "انگار اینجا یک لیوان کم است. به صفحه اصلی بازگردید یا مستقیم محصول موردنظر را جستجو کنید.",
    backHome: "بازگشت به صفحه اصلی",
    visitSupport: "مرکز پشتیبانی",
    searchHint: "جستجو کنید تا آنچه نیاز دارید را پیدا کنید",
  },
  en: {
    errorCode: "Error code: 404",
    title: "Oops! Looks like this cup went missing!",
    description: "Seems a cup is missing around here. Head back home or search for what you need.",
    backHome: "Go to Homepage",
    visitSupport: "Visit Help Center",
    searchHint: "Try searching for what you need",
  },
};
