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
    title: "این صفحه وجود ندارد",
    description: "ممکن است لینکی که دنبالش بودید خراب شده یا صفحه حذف شده باشد. شما را به مسیر درست برمی‌گردانیم.",
    backHome: "بازگشت به صفحه اصلی",
    visitSupport: "مرکز پشتیبانی",
    searchHint: "جستجو کنید تا آنچه نیاز دارید را پیدا کنید",
  },
  en: {
    errorCode: "Error code: 404",
    title: "This page doesn't exist",
    description: "The link you followed may be broken, or the page may have been removed. Let's get you back on a more productive path.",
    backHome: "Go to Homepage",
    visitSupport: "Visit Help Center",
    searchHint: "Try searching for what you need",
  },
};
