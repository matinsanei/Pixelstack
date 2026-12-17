import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { getAccessToken, removeAccessToken } from 'services/authStore';

const errorLink = onError(({ graphQLErrors, networkError }) => {
  let shouldLogout = false;
  if (graphQLErrors) {
    for (let err of graphQLErrors) {
      const errorCode = err.extensions?.exception?.code;
      const msg = err.message?.toLowerCase() || '';

      if (
        errorCode === 'ExpiredSignatureError' ||
        errorCode === 'InvalidSignatureError' ||
        msg.includes('authorization') ||
        msg.includes('unauthorized')
      ) {
        shouldLogout = true;
      }
    }
  }

  if (networkError) {
    console.log(`[Network error]: ${networkError}`);
    if (networkError.statusCode === 401) {
      shouldLogout = true;
    }
  }

  if (shouldLogout) {
    console.error("Token expired or invalid. Logging out automatically.");
    removeAccessToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
});

// Production: call Saleor GraphQL directly (VITE_API_URL is absolute, e.g.
// https://api-saleor.artemify.cloud/graphql/). Dev: keep the relative path so
// the Vite dev-server proxy handles it.
const GRAPHQL_URI = import.meta.env.PROD
  ? (import.meta.env.VITE_API_URL || '/graphql')
  : '/graphql';

const httpLink = createHttpLink({
  uri: GRAPHQL_URI,
  credentials: 'include',
  fetchOptions: {
    mode: 'cors',
  },
});

const authLink = setContext((_, { headers }) => {
  const token = getAccessToken();
  const nextHeaders = { ...headers };
  if (token) {
    nextHeaders.authorization = `Bearer ${token}`;
  }
  return {
    headers: nextHeaders,
  };
});

const client = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});

export default client;