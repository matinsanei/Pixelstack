import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';

// Link for smart error handling
const errorLink = onError(({ graphQLErrors, networkError }) => {
  if (graphQLErrors) {
    for (let err of graphQLErrors) {
      // Extract error code from server response
      const errorCode = err.extensions?.exception?.code;

      // If the token is expired or invalid
      if (errorCode === 'ExpiredSignatureError' || errorCode === 'InvalidSignatureError' || err.message?.includes('authorization')) {
        console.error("Token expired or invalid. Logging out automatically.");

        // 1. Remove the token from local storage
        localStorage.removeItem('pixelstack_admin_token');

        // 2. Redirect user to login page
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }
  }

  if (networkError) {
    console.log(`[Network error]: ${networkError}`);
  }
});

// Main HTTP link for API
const httpLink = createHttpLink({
  uri: '/graphql',
  credentials: 'include',
  fetchOptions: {
    mode: 'cors',
  },
});

// Link to add token to request headers (customize as needed)
const authLink = setContext((_, { headers }) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('pixelstack_admin_token') : null;
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

// Compose final client with links
const client = new ApolloClient({
  // Link order matters: errorLink should be first so it can handle errors early
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});

export default client;