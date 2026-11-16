import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { CornerDownLeft, Search } from "lucide-react";
import {
  connectNavGroup,
  getProjectNavGroups,
} from "@/client/navigation/items";
import {
  pushRecent,
  rankCommands,
  TOOL_KEYWORDS,
} from "@/client/navigation/command-search";

const RECENT_KEY = "openseo:recentCommands";

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

function writeRecent(ids: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {
    // Private mode or disabled storage: recents simply stay per-session.
  }
}

function buildCommands(projectId: string | null) {
  const groups = [
    ...(projectId ? getProjectNavGroups(projectId) : []),
    connectNavGroup,
  ];
  return groups.flatMap((group) =>
    group.items.map((item) => {
      const { icon, label, ...linkProps } = item;
      return {
        id: item.to,
        label,
        group: group.label,
        icon,
        keywords: TOOL_KEYWORDS[item.to] ?? [],
        linkProps,
      };
    }),
  );
}

/** True on Apple platforms, where the shortcut is ⌘K rather than Ctrl+K. */
export function usesCommandKey(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  );
}

export function openCommandPalette() {
  window.dispatchEvent(new Event("openseo:command-palette"));
}

/**
 * ⌘K / Ctrl+K jump-to-anything. Opens from the keyboard anywhere, or from the
 * sidebar button; works fully by keyboard (arrows, Home/End, Enter, Escape)
 * and by mouse. Recently used tools come first, so the common case is
 * shortcut → Enter.
 */
export function CommandPalette({ projectId }: { projectId: string | null }) {
  const navigate = useNavigate();
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [recent, setRecent] = React.useState<string[]>([]);

  const commands = React.useMemo(() => buildCommands(projectId), [projectId]);
  const results = rankCommands(commands, query, recent);
  const listId = React.useId();
  const optionId = (index: number) => `${listId}-option-${index}`;

  const show = React.useCallback(() => {
    setRecent(readRecent());
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        if (dialogRef.current?.open) dialogRef.current.close();
        else show();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("openseo:command-palette", show);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("openseo:command-palette", show);
    };
  }, [show]);

  // showModal() gives a real focus trap, inert background and Escape-to-close;
  // the browser also returns focus to the opener when the dialog closes.
  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    }
  }, [open]);

  React.useEffect(() => {
    document
      .getElementById(`${listId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [listId, activeIndex]);

  const run = (index: number) => {
    const command = results[index];
    if (!command) return;
    const nextRecent = pushRecent(recent, command.id);
    writeRecent(nextRecent);
    setRecent(nextRecent);
    dialogRef.current?.close();
    void navigate(command.linkProps);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const last = results.length - 1;
    const moves: Record<string, () => number> = {
      ArrowDown: () => (activeIndex >= last ? 0 : activeIndex + 1),
      ArrowUp: () => (activeIndex <= 0 ? last : activeIndex - 1),
      Home: () => 0,
      End: () => last,
    };
    const move = moves[event.key];
    if (move && results.length > 0) {
      event.preventDefault();
      setActiveIndex(move());
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(activeIndex);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="command-palette"
      aria-label="Go to a tool"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === dialogRef.current) dialogRef.current.close();
      }}
    >
      {open ? (
        <div className="command-palette-panel">
          <label className="command-palette-search">
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={
                results.length > 0 ? optionId(activeIndex) : undefined
              }
              aria-autocomplete="list"
              aria-label="Go to a tool"
              placeholder="Go to… clicks, map pack, competitor"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onInputKeyDown}
            />
            <kbd className="command-palette-kbd">Esc</kbd>
          </label>

          <ul
            id={listId}
            role="listbox"
            aria-label="Tools"
            className="command-palette-list"
          >
            {results.map((command, index) => {
              const Icon = command.icon;
              const active = index === activeIndex;
              return (
                <li
                  key={command.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={active}
                  className="command-palette-option"
                  data-active={active || undefined}
                  onMouseMove={() => {
                    if (!active) setActiveIndex(index);
                  }}
                  onClick={() => run(index)}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="command-palette-label">{command.label}</span>
                  <span className="command-palette-group">{command.group}</span>
                  {active ? (
                    <CornerDownLeft
                      className="command-palette-enter size-3.5"
                      aria-hidden="true"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>

          {results.length === 0 ? (
            <p role="status" className="command-palette-empty">
              Nothing matches “{query.trim()}”.
            </p>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
