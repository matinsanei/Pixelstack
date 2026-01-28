// app/auth/confirm-account/page.tsx

import React from 'react';
import AccountConfirmPage from './AccountConfirmPage';

// Mark as dynamic since it uses headers/cookies
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'تایید حساب کاربری',
  description: 'صفحه تایید حساب کاربری. در حال اعتبارسنجی اطلاعات شما...',
};

const Page = () => {
  return <AccountConfirmPage />;
};

export default Page;