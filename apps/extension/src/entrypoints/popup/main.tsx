import "../../styles/extension-page.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PopupApp } from "../../features/popup/popup-app";

const root = document.querySelector("#root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <PopupApp />
    </StrictMode>
  );
}
