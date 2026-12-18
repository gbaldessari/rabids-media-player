import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import { inApp } from "./commons/command";
import { applyTheme, savedTheme } from "./commons/theme";

applyTheme(savedTheme());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if (inApp()) {
  const win = getCurrentWindow();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      void win.show();
    }),
  );
}
