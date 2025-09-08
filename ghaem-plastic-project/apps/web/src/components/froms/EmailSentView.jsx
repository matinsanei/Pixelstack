import React from 'react';
import { FiMail } from 'react-icons/fi';
import Button from '../../../components/ui/Button';

const EmailSentView = ({ setTab }) => {
  return (
    <div className="space-y-6 text-center" role="alert" aria-live="assertive">
      <div className="mb-4">
        <FiMail size={32} className="text-blue-600 mb-2 mx-auto" aria-hidden="true" />
        <h2 className="font-bold text-lg text-blue-800">ایمیل تایید ارسال شد!</h2>
        <p className="text-gray-700 text-sm mt-2">
          لطفاً صندوق ورودی ایمیل خود را بررسی کنید.
          <br />
          ممکن است ایمیل در پوشه اسپم باشد.
        </p>
      </div>
      <Button
        type="button"
        variant="primary"
        size="lg"
        fullWidth
        onClick={() => setTab('login')}
        className="font-semibold text-base h-10"
        aria-label="بازگشت به صفحه ورود"
      >
        بازگشت به ورود
      </Button>
    </div>
  );
};

export default React.memo(EmailSentView);