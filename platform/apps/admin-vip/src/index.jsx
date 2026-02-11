import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ApolloProvider } from '@apollo/client'; // added
import client from './api/apolloClient';       // added
import "./styles/tailwind.css";
import "./styles/index.css";

const container = document.getElementById("root");
const root = createRoot(container);

// Wrap the whole application with ApolloProvider
root.render(
  <React.StrictMode>
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  </React.StrictMode>
);