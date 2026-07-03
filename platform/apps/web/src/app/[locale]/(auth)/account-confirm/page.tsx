import React from "react";
import AccountConfirmPage from "./AccountConfirmPage";

/**
 * Account Confirmation Route
 * ------------------------------------------------
 * This page handles the account verification process.
 * It is marked as dynamic because it may rely on
 * request-specific data such as headers or cookies.
 */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Account Confirmation",
  description: "Account verification page. Validating your information...",
};

const Page = () => {
  return <AccountConfirmPage />;
};

export default Page;