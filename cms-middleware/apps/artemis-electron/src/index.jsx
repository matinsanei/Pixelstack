import React from "react";
import { createRoot } from "react-dom/client";
// PixelStack SDUI version
import App from "./App.pixelstack";
import "./styles/tailwind.css";
import "./styles/index.css";

const container = document.getElementById("root");
const root = createRoot(container);

root.render(<App />);
