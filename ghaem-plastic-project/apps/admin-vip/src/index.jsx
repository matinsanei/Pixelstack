import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ApolloProvider } from '@apollo/client'; // <-- اضافه شده
import client from './api/apolloClient';       // <-- اضافه شده
import "./styles/tailwind.css";
import "./styles/index.css";

const container = document.getElementById("root");
const root = createRoot(container);

// حالا کل اپلیکیشن داخل آپولو پروایدر قرار میگیره
root.render(
  <React.StrictMode>
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  </React.StrictMode>
);