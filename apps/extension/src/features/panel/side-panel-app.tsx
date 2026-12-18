import { useCallback, useEffect, useState } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import { Button } from "../../components/ui/button";
import { Kbd } from "../../components/ui/kbd";
import type { TabItem } from "../../components/ui/segmented-tabs";
import { SegmentedTabs } from "../../components/ui/segmented-tabs";
import { BRAND_NAME, TOGGLE_SHORTCUT } from "../../lib/brand";
import { sendMessage } from "../../lib/messaging";
import { announcePanel, panelTabId } from "../../lib/side-panel";
import { useActiveTabInspector } from "../../lib/use-active-tab-inspector";
import { Library } from "../assets/library";
import { PageStyles } from "../assets/page-styles";
import { PageSvgList } from "../assets/page-svgs";
import { ReviewView } from "../critique/review-view";
import { TailwindView } from "../editor/tailwind-view";
import { NotesView } from "../notes/notes-view";
import { EmptyState } from "./empty-state";
import { InspectView } from "./inspect-view";

type PanelTab =
  "inspect" | "tailwind" | "page" | "review" | "library" | "notes";

const TABS: readonly TabItem<PanelTab>[] = [
  { value: "inspect", label: "Inspect" },
  { value: "tailwind", label: "Tailwind" },
  { value: "page", label: "Page" },
  { value: "review", label: "Review" },
  { value: "library", label: "Library" },
  { value: "notes", label: "Notes" },
];

const pageHost = (page: string) => {
  try {
    return new URL(page).host;
  } catch {
    return null;
  }
};

export function SidePanelApp() {
  const [tab, setTab] = useState<PanelTab>("inspect");
  // A panel opened for one tab follows that tab, even while another one is showing.
  const [pinnedTab] = useState(panelTabId);
  const { tabId, state, problem, busy, setEnabled } =
    useActiveTabInspector(pinnedTab);
  // Lets the panel shortcut close this panel when pressed again.
  useEffect(
    () => (pinnedTab === null ? undefined : announcePanel(pinnedTab)),
    [pinnedTab]
  );
  // The same shortcut pressed while the panel has focus closes it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const panelKey =
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "k";
      if (panelKey) {
        event.preventDefault();
        window.close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const host = state.selection ? pageHost(state.selection.page) : null;
  const start = useCallback(() => setEnabled(true), [setEnabled]);
  const stop = useCallback(() => setEnabled(false), [setEnabled]);
  const startNotes = useCallback(async () => {
    if (tabId !== null && (await setEnabled(true))) {
      await sendMessage("notes:start", undefined, tabId).catch(() => undefined);
    }
  }, [setEnabled, tabId]);

  const startButton = (
    <Button disabled={busy} onClick={start} variant="primary">
      Start inspecting
      <Kbd keys={TOGGLE_SHORTCUT} tone="dark" />
    </Button>
  );

  const inspectBody = () => {
    if (problem === "restricted-page") {
      return (
        <EmptyState mascot="error" title="Chrome blocks extensions here">
          Browser pages and the Chrome Web Store can't be inspected. Switch to
          another tab.
        </EmptyState>
      );
    }
    if (problem === "needs-gesture") {
      return (
        <EmptyState
          action={startButton}
          mascot="help"
          title="Start from the toolbar once"
        >
          Chrome lets {BRAND_NAME} into a tab after you click its toolbar button
          or press the shortcut there. After that, this button works too.
        </EmptyState>
      );
    }
    if (!state.enabled) {
      return (
        <EmptyState
          action={startButton}
          mascot="hovering"
          title="Inspect this page"
        >
          Point at anything to see its box model, classes and type. Click to
          select it.
        </EmptyState>
      );
    }
    if (!state.selection) {
      return (
        <EmptyState mascot="inspecting" title="Click an element on the page">
          Its details show up here. Hold Alt to measure the distance to another
          element.
        </EmptyState>
      );
    }
    return <InspectView snapshot={state.selection} />;
  };

  return (
    <div className="flex h-screen flex-col shadow-[inset_1px_0_0_var(--color-hairline)]">
      <header className="flex h-12 shrink-0 items-center gap-2.5 pr-3 pl-4">
        <KestrelMark size={22} />
        <span className="text-base font-semibold">{BRAND_NAME}</span>
        {host ? (
          <span className="text-slate min-w-0 truncate text-xs">{host}</span>
        ) : null}
        {state.enabled ? (
          <Button
            className="ml-auto shrink-0 whitespace-nowrap"
            disabled={busy}
            onClick={stop}
            size="sm"
            variant="secondary"
          >
            Stop inspecting
          </Button>
        ) : null}
      </header>
      <div className="shrink-0 px-3 pb-2.5">
        <SegmentedTabs
          items={TABS}
          label="Panel views"
          onChange={setTab}
          value={tab}
        />
      </div>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {tab === "inspect" ? inspectBody() : null}
        {tab === "tailwind" && state.selection ? (
          <TailwindView
            canUndo={state.canUndo}
            snapshot={state.selection}
            tabId={tabId}
          />
        ) : null}
        {tab === "tailwind" && !state.selection ? (
          <EmptyState
            mascot="coding"
            title="Select an element to edit its classes"
          >
            {state.enabled
              ? "Click an element on the page. Its classes show up here, ready to edit."
              : "Start the inspector, then click an element on the page."}
          </EmptyState>
        ) : null}
        {tab === "page" && state.enabled ? (
          <>
            <PageSvgList tabId={tabId} />
            <PageStyles tabId={tabId} />
          </>
        ) : null}
        {tab === "page" && !state.enabled ? (
          <EmptyState
            action={startButton}
            mascot="capturing"
            title="Colors, fonts and SVGs"
          >
            Start the inspector to see every color, font and SVG this page uses.
            Press C on the page to pick a color.
          </EmptyState>
        ) : null}
        {tab === "review" ? (
          <ReviewView onStart={start} state={state} tabId={tabId} />
        ) : null}
        {tab === "library" ? <Library /> : null}
        {tab === "notes" ? (
          <NotesView
            onStartNotes={startNotes}
            page={state.page}
            tabId={tabId}
          />
        ) : null}
      </main>
    </div>
  );
}
