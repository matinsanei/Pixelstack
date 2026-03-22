import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FiUser, FiLock, FiEye, FiEyeOff } from "react-icons/fi";
import Button from "../../../components/ui/Button";
import api from "../../../services/api";
import { useAuth } from "../../../contexts/AuthContext.jsx";
import { toast } from "sonner";
import { getDeviceId } from "../../../utils/device";

/**
 * PixelStack Authentication Module
 * Login Form Component
 *
 * Supports authentication via:
 * - Email + password
 * - Mobile phone + password
 *
 * Automatically determines the authentication method
 * based on the username input format.
 */

const LoginForm = ({ formState, updateState, setTab }) => {
  const [loginData, setLoginData] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();
  const { login } = useAuth();

  /**
   * Ensure no input remains focused when the component mounts.
   * Prevents unwanted mobile keyboard popups.
   */
  useEffect(() => {
    document.activeElement?.blur();
  }, []);

  /**
   * Handles the login submission workflow.
   *
   * Flow:
   * 1. Validate required fields
   * 2. Detect username type (phone or email)
   * 3. Attach device identifier
   * 4. Call authentication endpoint
   * 5. Store token via AuthContext
   * 6. Redirect user to dashboard
   */
  const handleLogin = useCallback(
    async (e) => {
      e.preventDefault();

      updateState({ error: "", loading: true });

      if (!loginData.username || !loginData.password) {
        updateState({
          error: "Please fill in all required fields.",
          loading: false,
        });
        return;
      }

      try {
        const isPhone = /^09\d{9}$/.test(loginData.username);
        const deviceId = getDeviceId();

        const endpoint = isPhone ? "auth/phone/login" : "auth/login";

        const body = isPhone
          ? {
              phone: loginData.username,
              password: loginData.password,
              deviceId,
            }
          : {
              email: loginData.username,
              password: loginData.password,
              deviceId,
            };

        const response = await api.post(endpoint, body);

        await login(response.data.accessToken);

        updateState({ success: true, loading: false });

        toast.success("Login successful.");

        setTimeout(() => {
          router.push("/dashboard");
        }, 1000);
      } catch (err) {
        const message =
          err.response?.data?.message || "Login failed. Please try again.";

        updateState({ error: message, loading: false });

        console.error("Login request failed:", err);
      }
    },
    [loginData, router, updateState, login]
  );

  return (
    <form
      onSubmit={handleLogin}
      className="space-y-6"
      aria-labelledby="login-heading"
    >
      <div className="mb-4 text-center">
        <FiUser
          size={32}
          className="text-blue-600 mb-2 mx-auto"
          aria-hidden="true"
        />
        <h2 id="login-heading" className="font-bold text-lg text-blue-800">
          Login
        </h2>
      </div>

      <div className="relative">
        <label htmlFor="username" className="sr-only">
          Email or mobile number
        </label>

        <input
          id="username"
          type="text"
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-4 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="Email or mobile number"
          value={loginData.username}
          onChange={(e) =>
            setLoginData((v) => ({ ...v, username: e.target.value }))
          }
          disabled={formState.loading}
          autoComplete="username"
          aria-required="true"
        />

        <span
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500"
          aria-hidden="true"
        >
          <FiUser size={18} />
        </span>
      </div>

      <div className="relative">
        <label htmlFor="password" className="sr-only">
          Password
        </label>

        <input
          id="password"
          type={showPassword ? "text" : "password"}
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-10 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="Password"
          value={loginData.password}
          onChange={(e) =>
            setLoginData((v) => ({ ...v, password: e.target.value }))
          }
          disabled={formState.loading}
          autoComplete="current-password"
          aria-required="true"
        />

        <span
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500"
          aria-hidden="true"
        >
          <FiLock size={18} />
        </span>

        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-600 hover:text-blue-600"
          tabIndex={-1}
          aria-label={
            showPassword ? "Hide password visibility" : "Show password"
          }
        >
          {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>

      <button
        type="button"
        className="text-blue-600 hover:text-blue-800 text-sm underline text-right w-full"
        onClick={() => setTab("magic")}
        aria-label="Passwordless login"
      >
        Login without password
      </button>

      {formState.error && (
        <p
          className="text-red-600 text-sm text-center font-semibold"
          role="alert"
        >
          {formState.error}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={formState.loading}
        className="font-semibold text-base h-10"
        aria-label="Login to account"
      >
        Login
      </Button>

      <div className="text-center text-sm">
        <span className="text-gray-700">Don't have an account? </span>

        <button
          type="button"
          className="text-blue-600 hover:text-blue-800 font-semibold"
          onClick={() => setTab("register")}
          aria-label="Create a new account"
        >
          Register
        </button>
      </div>
    </form>
  );
};

export default React.memo(LoginForm);