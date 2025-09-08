import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';

// لینک برای مدیریت هوشمند خطاها
const errorLink = onError(({ graphQLErrors, networkError }) => {
  if (graphQLErrors) {
    for (let err of graphQLErrors) {
      // کد خطا را از پاسخ سرور استخراج می‌کنیم
      const errorCode = err.extensions?.exception?.code;

      // اگر توکن منقضی یا نامعتبر بود
      if (errorCode === 'ExpiredSignatureError' || errorCode === 'InvalidSignatureError') {
        console.error("Token expired or invalid. Logging out automatically.");
        
        // 1. توکن را از حافظه مرورگر پاک می‌کنیم
        // از همان کلیدی استفاده می‌کنیم که برای ذخیره توکن به کار بردی: 'saleor_token'
        localStorage.removeItem('saleor_token');

        // 2. کاربر را به صفحه لاگین هدایت می‌کنیم
        // این کار باعث رفرش کامل و پاک شدن state های قدیمی می‌شود
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }
  }

  if (networkError) {
    console.log(`[Network error]: ${networkError}`);
  }
});

// لینک اصلی برای ارتباط با API
const httpLink = createHttpLink({
  uri: import.meta.env.VITE_API_URL,
});

// لینک برای اضافه کردن توکن به هدر درخواست‌ها (کد خودتان)
const authLink = setContext((_, { headers }) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('saleor_token') : null;
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

// ساخت کلاینت نهایی با ترکیب صحیح لینک‌ها
const client = new ApolloClient({
  // ترتیب لینک‌ها مهم است: errorLink باید اول باشد تا خطاهای بعدی را مدیریت کند
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});

export default client;