import React from 'react';
import { FiMail } from 'react-icons/fi';
import Button from '../../../components/ui/Button';

const MagicSent = ({ setTab }) => (
  <div className="space-y-6 text-center" role="alert" aria-live="assertive">
    <FiMail size={32} className="text-green-700 mb-2 mx-auto" aria-hidden="true" />
    <h2 className="font-bold text-lg text-green-700">لینک ورود ارسال شد!</h2>
    <p className="text-gray-700 text-sm">لطفاً ایمیل یا پیامک خود را بررسی کنید.</p>
    <Button
      variant="secondary"
      onClick={() => setTab('login')}
      className="font-semibold text-base h-10"
      aria-label="بازگشت به صفحه ورود"
    >
      بازگشت
    </Button>
  </div>
);

export default React.memo(MagicSent);