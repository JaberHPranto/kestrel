import "../../styles/extension-page.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WorkspaceApp } from "../../features/workspace/workspace-app";

const root = document.querySelector("#root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <WorkspaceApp />
    </StrictMode>
  );
}
