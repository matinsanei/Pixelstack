// src/lib/apollo-wrapper.jsx
"use client";

import { ApolloLink, HttpLink } from "@apollo/client";
import {
  ApolloNextAppProvider,
  NextSSRApolloClient,
  NextSSRInMemoryCache,
  SSRMultipartLink,
} from "@apollo/experimental-nextjs-app-support/ssr";

function makeClient() {
  const httpLink = new HttpLink({
    // آدرس سرور GraphQL شما از فایل index.jsx قدیمی
    uri: process.env.NEXT_PUBLIC_SALEOR_URL || "http://saleor-api:8000/graphql/",
  });

  return new NextSSRApolloClient({
    cache: new NextSSRInMemoryCache(),
    link:
      typeof window === "undefined"
        ? ApolloLink.from([
            new SSRMultipartLink({
              stripDefer: true,
            }),
            httpLink,
          ])
        : httpLink,
    // Ensure we don't attempt to connect to Apollo DevTools on the server (or in production).
    // Newer Apollo versions expect `devtools.enabled` rather than `connectToDevTools`.
    devtools: {
      enabled: typeof window !== "undefined" && process.env.NODE_ENV === "development",
    },
  });
}

export function ApolloWrapper({ children }) {
  return (
    <ApolloNextAppProvider makeClient={makeClient}>
      {children}
    </ApolloNextAppProvider>
  );
}