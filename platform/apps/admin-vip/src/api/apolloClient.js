import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { getAccessToken, removeAccessToken } from 'services/authStore';

const errorLink = onError(({ graphQLErrors, networkError }) => {
  if (graphQLErrors) {
    for (let err of graphQLErrors) {
      const errorCode = err.extensions?.exception?.code;

      if (errorCode === 'ExpiredSignatureError' || errorCode === 'InvalidSignatureError' || err.message?.includes('authorization')) {
        console.error("Token expired or invalid. Logging out automatically.");
        removeAccessToken();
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

const httpLink = createHttpLink({
  uri: '/graphql',
  credentials: 'include',
  fetchOptions: {
    mode: 'cors',
  },
});

const authLink = setContext((_, { headers }) => {
  const token = getAccessToken();
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

const client = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});

export default client;