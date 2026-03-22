import React from "react";
import { FiMail } from "react-icons/fi";
import Button from "../../../components/ui/Button";

/**
 * MagicSent Component
 * Displays confirmation after a magic login link has been sent to the user.
 * Provides a clear success message and allows navigation back to the login tab.
 */

const MagicSent = ({ setTab }) => (
  <div className="space-y-6 text-center" role="alert" aria-live="assertive">
    <FiMail
      size={32}
      className="text-green-700 mb-2 mx-auto"
      aria-hidden="true"
    />

    <h2 className="font-bold text-lg text-green-700">
      Login link sent successfully
    </h2>

    <p className="text-gray-700 text-sm">
      Please check your email or SMS messages to continue.
    </p>

    <Button
      variant="secondary"
      onClick={() => setTab("login")}
      className="font-semibold text-base h-10"
      aria-label="Return to login page"
    >
      Back to login
    </Button>
  </div>
);

export default React.memo(MagicSent);