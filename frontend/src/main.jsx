import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { initPwaInstallListener } from "./hooks/usePwaInstall.js";
import { registerServiceWorker } from "./services/registerSw.js";
import "./styles/index.css";

// Capture `beforeinstallprompt` immediately before React mounts so mobile drawer
// and header buttons never miss the browser's native install prompt event.
initPwaInstallListener();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);

registerServiceWorker();
