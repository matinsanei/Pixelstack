"use client";

import React, { useState } from "react";
import InvoiceModal from "../cart/components/InvoiceModal";
import type { CartData } from "@/shared/types";

const MOCK_CART: CartData = {
  id: "mock",
  lines: [
    {
      variantId: "UHJvZHVjdFZhcmlhbnQ6NA==",
      quantity: 200,
      product: {
        id: "3",
        name: "لیوان کاغذی ۹۰ سی‌سی",
        slug: "lywn-khgdhy-90-sysy",
        variantName: "لیوان کاغذی تستر پارس 90 cc",
        image: "",
        price: 800000,
        netPrice: 800000,
        grossPrice: 880000,
        taxAmount: 80000,
        originalPrice: 0,
        currency: "IRR",
        tax: { rate: 10, taxClass: "maliat", chargeTaxes: true, displayGrossPrices: false, pricesEnteredWithTax: false },
      },
    },
    {
      variantId: "UHJvZHVjdFZhcmlhbnQ6Ng==",
      quantity: 20,
      product: {
        id: "3",
        name: "لیوان کاغذی ۹۰ سی‌سی",
        slug: "lywn-khgdhy-90-sysy",
        variantName: "کارتن لیوان کاغذی تستر پارس 90 cc",
        image: "",
        price: 16000000,
        netPrice: 16000000,
        grossPrice: 17600000,
        taxAmount: 1600000,
        originalPrice: 0,
        currency: "IRR",
        tax: { rate: 10, taxClass: "maliat", chargeTaxes: true, displayGrossPrices: false, pricesEnteredWithTax: false },
      },
    },
  ],
  isGuest: false,
  subtotalPrice: { gross: { amount: 480000000 } },
  shippingPrice: { gross: { amount: 0 } },
  tax: 48000000,
  subtotalNet: 480000000,
  grossSubtotal: 528000000,
  totalPrice: { gross: { amount: 528000000 } },
  currency: "IRR",
  displayGrossPrices: false,
};

const MOCK_USER = {
  _id: "mock-user",
  firstName: "شرکت پخش پارس",
  username: "pars-distribution",
  avatarUrl: "/favicon.ico",
  settings: { theme: "light" as const, language: "fa" as const },
  authMethods: {
    phone: { number: "۰۹۱۲۳۴۵۶۷۸۹", verified: true },
    email: { email: "sales@pars-co.ir", verified: true },
  },
  sessions: [],
  roles: ["user" as const],
  status: "active" as const,
  external: { saleorId: "mock" },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export default function InvoicePreviewPage() {
  const [open, setOpen] = useState(true);
  const [dark, setDark] = useState(false);
  return (
    <div className="min-h-screen bg-gray-200 p-8">
      <button
        onClick={() => {
          setDark((d) => !d);
          document.documentElement.classList.toggle("dark", !dark);
        }}
        className="fixed top-4 left-4 z-[200] h-11 px-5 rounded-full bg-white text-slate-900 font-bold shadow-lg"
      >
        {dark ? "Light" : "Dark"}
      </button>
      <InvoiceModal
        open={open}
        cart={MOCK_CART}
        user={MOCK_USER}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}