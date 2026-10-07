import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App"; // تغییر از App.pixelstack به App
import "./styles/tailwind.css";
import "./styles/index.css";
import "./styles/artemis-unified-theme.css";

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