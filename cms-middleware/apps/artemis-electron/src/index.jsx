import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { installSsoFetch } from "./sso-fetch";
import "./styles/tailwind.css";
import "./styles/index.css";
import "./styles/artemis-unified-theme.css";

// Zero-friction auth: API 401s bounce through hub SSO (no login screens).
installSsoFetch();

// Artemis is dark-only (unified theme): force `.dark` before first paint
// so all pages + modals render one theme even if stored pref says light.
if (typeof document !== "undefined") {
  document.documentElement.classList.add("dark");
  try {
    localStorage.setItem("artemis-dark-mode", "true");
  } catch {}
}

const container = document.getElementById("root");
const root = createRoot(container);

root.render(<App />);