import "../../styles/extension-page.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SidePanelApp } from "../../features/panel/side-panel-app";

const root = document.querySelector("#root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <SidePanelApp />
    </StrictMode>
  );
}
