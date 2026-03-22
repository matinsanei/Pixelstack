import React from 'react';
import { FiMail } from 'react-icons/fi';
import Button from '../../../components/ui/Button';

/**
 * EmailSentView
 *
 * Displays a confirmation message after a password reset or verification
 * email has been successfully sent. Guides the user to check their inbox
 * and provides a quick navigation back to the login screen.
 *
 * Accessibility:
 * - Uses ARIA live region to immediately announce the status to screen readers.
 * - Icon marked as decorative via aria-hidden.
 */
const EmailSentView = ({ setTab }) => {
  return (
    <div className="space-y-6 text-center" role="alert" aria-live="assertive">
      <div className="mb-4">
        <FiMail size={32} className="text-blue-600 mb-2 mx-auto" aria-hidden="true" />

        <h2 className="font-bold text-lg text-blue-800">
          Verification Email Sent
        </h2>

        <p className="text-gray-700 text-sm mt-2">
          Please check your email inbox for the verification message.
          <br />
          If you do not see it, check your spam or junk folder.
        </p>
      </div>

      <Button
        type="button"
        variant="primary"
        size="lg"
        fullWidth
        onClick={() => setTab('login')}
        className="font-semibold text-base h-10"
        aria-label="Return to login page"
      >
        Back to Login
      </Button>
    </div>
  );
};

export default React.memo(EmailSentView);