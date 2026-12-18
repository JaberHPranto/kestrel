import type { ChangeEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import { Mascot } from "../../components/mascot";
import { TagChip } from "../../components/ui/tag";
import { cn } from "../../lib/cn";
import type { LibraryEntry } from "../../lib/library-store";
import { useLibrary } from "../../lib/library-store";
import { siteColor } from "../../lib/swatch";
import { useProject } from "../../lib/use-project";
import { DetailSheet } from "./detail-sheet";
import { HandoffTray } from "./handoff-tray";
import type { Kind } from "./shared";
import { countBy, hostOf, KIND_NAMES, matchesQuery } from "./shared";
import { SpecimenCard } from "./specimen-card";

const TOAST_MS = 6000;

interface FilterLinkProps {
  active: boolean;
  chip?: string;
  count: number;
  label: string;
  onPick: (value: string) => void;
  value: string;
}

function FilterLink({
  active,
  chip,
  count,
  label,
  onPick,
  value,
}: FilterLinkProps) {
  const pick = useCallback(() => onPick(value), [onPick, value]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 rounded-[7px] px-2 py-1.75 text-left",
        active ? "bg-[#EEF2FF] font-semibold text-[#1E3FCC]" : "hover:bg-mist"
      )}
      onClick={pick}
      type="button"
    >
      {chip ? (
        <span
          className="size-3.5 shrink-0 rounded-[4px]"
          style={{ background: chip }}
        />
      ) : null}
      <span className="min-w-0 flex-1 truncate" title={label}>
        {label}
      </span>
      <span className={cn("font-mono text-xs", !active && "text-slate")}>
        {count}
      </span>
    </button>
  );
}

function NavGroup({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-slate m-0 mb-1.5 ml-2 text-xs font-medium">
        {title}
      </h2>
      {children}
    </div>
  );
}

/** "6 references · 2 selected · 3 already in bearbell" */
function summaryLine(
  shown: number,
  selected: number,
  inProject: number,
  project: string | null
): string {
  const parts = [`${shown} ${shown === 1 ? "reference" : "references"}`];
  if (selected > 0) {
    parts.push(`${selected} selected`);
  }
  if (project && inProject > 0) {
    parts.push(`${inProject} already in ${project}`);
  }
  return parts.join(" · ");
}

interface FiltersProps {
  all: readonly LibraryEntry[];
  kind: Kind;
  onKind: (value: string) => void;
  onSite: (value: string) => void;
  onTag: (value: string) => void;
  site: string | null;
  tag: string | null;
}

/** Kinds, sites and tags, each with how many references have it. */
function Filters({
  all,
  kind,
  onKind,
  onSite,
  onTag,
  site,
  tag,
}: FiltersProps) {
  const kinds = useMemo(() => countBy(all, (e) => [e.kind]), [all]);
  const tags = useMemo(() => countBy(all, (e) => e.tags), [all]);
  const sites = useMemo(
    () => countBy(all, (e) => [hostOf(e.source.url)]),
    [all]
  );
  const pickKind = onKind;
  const pickSite = onSite;
  const pickTag = onTag;
  return (
    <nav
      aria-label="Filters"
      className="flex flex-col gap-5.5 overflow-y-auto px-3.5 py-5 shadow-[inset_-1px_0_0_var(--color-hairline)]"
    >
      <NavGroup title="Kinds">
        <FilterLink
          active={kind === "all"}
          count={all.length}
          label={KIND_NAMES.all}
          onPick={pickKind}
          value="all"
        />
        {kinds.map(([value, count]) => (
          <FilterLink
            active={kind === value}
            count={count}
            key={value}
            label={KIND_NAMES[value as Kind]}
            onPick={pickKind}
            value={value}
          />
        ))}
      </NavGroup>
      {sites.length ? (
        <NavGroup title="Sites">
          {sites.map(([value, count]) => (
            <FilterLink
              active={site === value}
              chip={siteColor(value)}
              count={count}
              key={value}
              label={value}
              onPick={pickSite}
              value={value}
            />
          ))}
        </NavGroup>
      ) : null}
      {tags.length ? (
        <NavGroup title="Tags">
          <div className="flex flex-wrap gap-1.5 px-1.5">
            {tags.map(([value, count]) => (
              <TagChip
                active={tag === value}
                count={count}
                key={value}
                onClick={pickTag}
                size="md"
                tag={value}
              />
            ))}
          </div>
        </NavGroup>
      ) : null}
    </nav>
  );
}

/** Everything saved with Kestrel, laid out like specimen sheets, and handed to Claude Code. */
export function WorkspaceApp() {
  const entries = useLibrary();
  const [kind, setKind] = useState<Kind>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [site, setSite] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const project = useProject(setToast);
  const projectName = project.folder?.name ?? null;

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // "/" jumps to search; Esc clears the selection, then closes the details.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        search.current?.focus();
      } else if (event.key === "Escape" && !typing) {
        setSelected((current) => {
          if (current.size > 0) {
            return new Set();
          }
          setOpenId(null);
          return current;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const all = useMemo(() => entries ?? [], [entries]);
  const shown = useMemo(
    () =>
      all.filter(
        (e) =>
          (kind === "all" || e.kind === kind) &&
          (tag === null || e.tags.includes(tag)) &&
          (site === null || hostOf(e.source.url) === site) &&
          matchesQuery(e, query)
      ),
    [all, kind, query, site, tag]
  );
  const inProject = all.filter(
    (e) => projectName !== null && e.sent?.project === projectName
  ).length;
  const allTags = useMemo(
    () => countBy(all, (e) => e.tags).map(([t]) => t),
    [all]
  );
  const selectedEntries = all.filter((e) => selected.has(e.id));
  const open = all.find((e) => e.id === openId) ?? null;

  const pickKind = useCallback((value: string) => setKind(value as Kind), []);
  const pickTag = useCallback(
    (value: string) => setTag((t) => (t === value ? null : value)),
    []
  );
  const pickSite = useCallback(
    (value: string) => setSite((s) => (s === value ? null : value)),
    []
  );
  const onQuery = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
    []
  );
  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
  const clearSelection = useCallback(() => setSelected(new Set()), []);
  const closeDetail = useCallback(() => setOpenId(null), []);
  const report = useCallback((error: unknown) => {
    setToast(
      error instanceof Error
        ? `That didn't work: ${error.message}`
        : "That didn't work."
    );
  }, []);
  const send = useCallback(
    (ids: string[]) => {
      project
        .send(ids)
        .then((sent) => {
          if (sent) {
            setSelected(new Set());
          }
        })
        .catch(report);
    },
    [project, report]
  );
  const sendSelected = useCallback(() => send([...selected]), [selected, send]);
  const zipSelected = useCallback(() => {
    project.zip([...selected]).catch(report);
  }, [project, report, selected]);
  const chooseFolder = useCallback(() => {
    project.choose().catch(() => undefined);
  }, [project]);

  const heading = site ?? (tag ? `#${tag}` : KIND_NAMES[kind]);
  const summary = summaryLine(
    shown.length,
    selected.size,
    inProject,
    projectName
  );

  return (
    <div className="text-graphite flex h-screen flex-col bg-white font-sans text-[13px] antialiased">
      <header className="flex h-15 shrink-0 items-center gap-4 px-5 shadow-[inset_0_-1px_0_var(--color-hairline)]">
        <div className="flex items-center gap-2.5">
          <KestrelMark className="size-6.5" />
          <h1 className="m-0 text-[15px] font-semibold">References</h1>
        </div>
        <label className="bg-mist text-slate flex h-9 max-w-[460px] flex-1 items-center gap-2 rounded-[9px] px-3">
          <svg
            aria-hidden="true"
            className="size-3.75"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            aria-label="Search references"
            className="text-graphite min-w-0 flex-1 bg-transparent outline-none"
            onChange={onQuery}
            placeholder="Search titles, notes, tags and sites"
            ref={search}
            type="search"
            value={query}
          />
          <kbd className="bg-paper rounded-[4px] px-1.25 font-mono text-[11px] shadow-[0_0_0_1px_var(--color-hairline)]">
            /
          </kbd>
        </label>
        <button
          className="hover:bg-mist ml-auto flex h-9 cursor-pointer items-center gap-2 rounded-[9px] px-3 shadow-[inset_0_0_0_1px_var(--color-hairline)]"
          onClick={chooseFolder}
          title={
            projectName
              ? "Change the project folder"
              : "Choose the project folder references are written to"
          }
          type="button"
        >
          <svg
            aria-hidden="true"
            className="text-slate size-4"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          {projectName ? (
            <span className="font-mono text-xs">{projectName}</span>
          ) : (
            <span>Choose project folder</span>
          )}
        </button>
      </header>

      <div
        className={cn(
          "grid min-h-0 flex-1",
          open
            ? "grid-cols-[220px_minmax(0,1fr)_420px]"
            : "grid-cols-[220px_minmax(0,1fr)]"
        )}
      >
        <Filters
          all={all}
          kind={kind}
          onKind={pickKind}
          onSite={pickSite}
          onTag={pickTag}
          site={site}
          tag={tag}
        />

        <div className="relative flex min-h-0 min-w-0 flex-col">
          <main className="kestrel-board flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto px-7 pt-7 pb-32">
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="m-0 text-[22px] font-semibold tracking-[-0.01em]">
                {heading}
              </h2>
              <span className="text-slate">{summary}</span>
            </div>
            {entries !== null && all.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <Mascot className="size-28" state="capturing" />
                <h3 className="m-0 text-base font-semibold">
                  Nothing saved yet
                </h3>
                <p className="text-slate m-0 max-w-sm">
                  On any page, turn on the inspector, press Y and click an
                  element, then Save to library. It lands here with its picture
                  and code, ready to send to Claude Code.
                </p>
              </div>
            ) : (
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-6 p-0">
                {shown.map((entry) => (
                  <SpecimenCard
                    active={entry.id === openId}
                    entry={entry}
                    key={entry.id}
                    onOpen={setOpenId}
                    onSelect={toggle}
                    onTag={pickTag}
                    project={projectName}
                    selected={selected.has(entry.id)}
                  />
                ))}
              </ul>
            )}
            {all.length > 0 && shown.length === 0 ? (
              <p className="text-slate m-0">Nothing matches.</p>
            ) : null}
          </main>
          {selected.size > 0 ? (
            <HandoffTray
              onClear={clearSelection}
              onSend={sendSelected}
              onZip={zipSelected}
              project={projectName}
              selected={selectedEntries}
            />
          ) : null}
        </div>

        {open ? (
          <DetailSheet
            allTags={allTags}
            entry={open}
            onClose={closeDetail}
            onSend={send}
            onToast={setToast}
            project={projectName}
          />
        ) : null}
      </div>

      {toast ? (
        <div
          className={cn(
            "bg-graphite text-paper fixed left-[calc(50%+110px)] z-30 max-w-lg -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm shadow-[0_14px_36px_-10px_rgb(29_32_38/0.55)]",
            selected.size > 0 ? "bottom-28" : "bottom-6"
          )}
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
