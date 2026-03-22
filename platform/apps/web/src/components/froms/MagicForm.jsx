import React, { useState, useCallback, useEffect } from 'react';
import { FiMail, FiPhone } from 'react-icons/fi';
import Button from '../../../components/ui/Button';
import useAxios from '../../../hook/useAxios';
import { toast } from 'sonner';

/**
 * Normalize Iranian mobile numbers to standard format: 09XXXXXXXXX
 * Accepts multiple formats such as:
 *  - +989XXXXXXXXX
 *  - 989XXXXXXXXX
 *  - 9XXXXXXXXX
 *  - 09XXXXXXXXX
 */
const normalizePhoneNumber = (phone) => {
  if (!phone) return '';

  let cleaned = phone.replace(/\D/g, '');

  if (cleaned.startsWith('98')) cleaned = cleaned.substring(2);

  if (cleaned.startsWith('0') && cleaned.length === 11) {
    return cleaned;
  }

  if (cleaned.startsWith('9') && cleaned.length === 10) {
    return '0' + cleaned;
  }

  return cleaned;
};

const MagicForm = ({ updateState, onPhoneSubmit }) => {
  const [magicData, setMagicData] = useState({ identifier: '' });
  const api = useAxios();

  useEffect(() => {
    // Remove any unintended focus when the component mounts
    if (document.activeElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleMagic = useCallback(
    async (e) => {
      e.preventDefault();

      if (!magicData.identifier) {
        return updateState({ error: 'Please enter your email or mobile number.' });
      }

      updateState({ error: '', loading: true });

      try {
        const deviceId = localStorage.getItem('deviceId');
        const identifier = magicData.identifier.trim();

        const isEmail = /\S+@\S+\.\S+/.test(identifier);
        const isPhone =
          /^09\d{9}$/.test(identifier) ||
          /^\+989\d{9}$/.test(identifier) ||
          /^9\d{9}$/.test(identifier);

        if (!isEmail && !isPhone) {
          return updateState({
            error: 'Please enter a valid email or mobile number.',
            loading: false,
          });
        }

        if (isPhone) {
          const normalizedPhone = normalizePhoneNumber(identifier);

          if (!/^09\d{9}$/.test(normalizedPhone)) {
            return updateState({
              error: 'The provided mobile number is not valid.',
              loading: false,
            });
          }

          await api.post('auth/phone/magic-code/request', {
            phone: normalizedPhone,
          });

          toast.success('Login verification code has been sent.');

          onPhoneSubmit(normalizedPhone);

          updateState({ loading: false });
        } else {
          await api.post('auth/magic-link/request', {
            email: identifier,
            deviceId,
          });

          toast.success('Login link has been sent to your email.');

          updateState({
            loading: false,
            magicSent: true,
          });
        }
      } catch (err) {
        const message =
          err.response?.data?.message ||
          'An error occurred while sending the login link or verification code.';

        updateState({
          error: message,
          loading: false,
        });

        console.error('Magic login error:', err);
      }
    },
    [magicData, api, updateState, onPhoneSubmit]
  );

  return (
    <form
      onSubmit={handleMagic}
      className="space-y-6"
      aria-labelledby="magic-heading"
    >
      <div className="mb-4 text-center">
        <FiMail
          size={32}
          className="text-violet-600 mb-2 mx-auto"
          aria-hidden="true"
        />

        <h2
          id="magic-heading"
          className="font-bold text-lg text-violet-800"
        >
          Passwordless Login
        </h2>

        <p className="text-gray-700 text-sm mt-2">
          A login link or verification code will be sent to you.
        </p>
      </div>

      <div className="relative">
        <label htmlFor="identifier" className="sr-only">
          Email or Mobile Number
        </label>

        <input
          id="identifier"
          type="text"
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-4 text-base font-semibold outline-none transition-colors focus:border-violet-500 bg-gray-50"
          placeholder="Email or mobile number"
          value={magicData.identifier}
          onChange={(e) =>
            setMagicData({ identifier: e.target.value })
          }
          autoComplete="username"
          aria-required="true"
        />

        <span
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500"
          aria-hidden="true"
        >
          {/\S+@\S+\.\S+/.test(magicData.identifier) ? (
            <FiMail size={18} />
          ) : (
            <FiPhone size={18} />
          )}
        </span>
      </div>

      {updateState.error && (
        <p
          className="text-red-600 text-sm text-center font-semibold"
          role="alert"
        >
          {updateState.error}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={updateState.loading}
        className="font-semibold text-base h-10"
        aria-label="Send login link or verification code"
      >
        Send Login Link / Code
      </Button>
    </form>
  );
};

export default React.memo(MagicForm);