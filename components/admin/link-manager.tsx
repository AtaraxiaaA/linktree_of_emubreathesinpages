"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteLink, reorderLinks, setVisible } from "@/app/admin/actions";
import { LinkIcon } from "@/components/glyph";
import { groupBySection, isExpired, KIND_LABELS, SUGGESTED_SECTIONS, type LinkItem } from "@/lib/types";
import { hostOf } from "@/lib/url";
import { LinkEditor } from "./link-editor";

function swap<T>(list: T[], from: number, to: number) {
  const next = [...list];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export function LinkManager({ links: saved }: { links: LinkItem[] }) {
  const [links, setLinks] = useOptimistic(saved);
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<LinkItem | "new" | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [problem, setProblem] = useState("");

  const groups = groupBySection(links);
  const sections = [...new Set([...groups.map((group) => group.section).filter(Boolean), ...SUGGESTED_SECTIONS])];

  /** Shows the change right away; React puts the old list back if saving fails. */
  function apply(next: LinkItem[], save: () => Promise<void>) {
    startTransition(async () => {
      setProblem("");
      setLinks(next);
      try {
        await save();
      } catch {
        setProblem("That change was not saved. Check your connection and try again.");
      }
    });
  }

  function reorder(nextGroups: typeof groups) {
    const next = nextGroups.flatMap((group) => group.items);
    apply(next, () => reorderLinks(next.map((link) => link.id)));
  }

  return (
    <>
      <div className="panel-head">
        <h1>Links</h1>
        <button className="primary" onClick={() => setEditing("new")}><Plus aria-hidden size={18} /> Add link</button>
      </div>
      <p className="error" role="alert">{problem}</p>
      {links.length === 0 && <p className="blank">No links yet. Add the first app or website you want to recommend.</p>}

      {groups.map((group, groupIndex) => (
        <section key={group.section} className="group">
          {(group.section || groups.length > 1) && (
            <div className="group-head">
              <h2>{group.section || "No section"}</h2>
              <Movers
                name={`section ${group.section || "without a name"}`}
                index={groupIndex}
                count={groups.length}
                onMove={(to) => reorder(swap(groups, groupIndex, to))}
              />
            </div>
          )}
          <ul className="rows">
            {group.items.map((link, index) => (
              <li key={link.id} className="row" data-hidden={!link.visible || undefined}>
                <LinkIcon image={link.imageId && `/img/${link.imageId}`} glyph={link.glyph} />
                <div className="row-text">
                  <p className="row-title">{link.title}</p>
                  <p className="row-meta">
                    {link.kind === "both" ? "App and website" : KIND_LABELS[link.kind]} · {hostOf(link.url)} · {link.clicks} {link.clicks === 1 ? "click" : "clicks"}
                    {!link.visible && " · Hidden"}
                  </p>
                  {link.couponCode && (
                    <p className="row-code">{link.couponCode}{isExpired(link.couponExpires) && " (expired, not shown)"}</p>
                  )}
                </div>
                {confirming === link.id ? (
                  <div className="row-actions">
                    <button className="quiet" onClick={() => setConfirming(null)}>Keep</button>
                    <button
                      className="delete"
                      autoFocus
                      onClick={() => {
                        setConfirming(null);
                        apply(links.filter((item) => item.id !== link.id), () => deleteLink(link.id));
                      }}
                    >
                      Delete link
                    </button>
                  </div>
                ) : (
                  <div className="row-actions">
                    <Movers
                      name={link.title}
                      index={index}
                      count={group.items.length}
                      onMove={(to) =>
                        reorder(groups.map((item) => (item === group ? { ...group, items: swap(group.items, index, to) } : item)))
                      }
                    />
                    <button
                      className="icon"
                      aria-label={link.visible ? `Hide ${link.title}` : `Show ${link.title}`}
                      title={link.visible ? "Hide from page" : "Show on page"}
                      onClick={() =>
                        apply(
                          links.map((item) => (item.id === link.id ? { ...item, visible: !link.visible } : item)),
                          () => setVisible(link.id, !link.visible),
                        )
                      }
                    >
                      {link.visible ? <Eye aria-hidden size={20} /> : <EyeOff aria-hidden size={20} />}
                    </button>
                    <button className="icon" aria-label={`Edit ${link.title}`} title="Edit" onClick={() => setEditing(link)}>
                      <Pencil aria-hidden size={19} />
                    </button>
                    <button className="icon" aria-label={`Delete ${link.title}`} title="Delete" onClick={() => setConfirming(link.id)}>
                      <Trash2 aria-hidden size={19} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {editing && (
        <LinkEditor
          key={editing === "new" ? "new" : editing.id}
          link={editing === "new" ? null : editing}
          sections={sections}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function Movers({ name, index, count, onMove }: { name: string; index: number; count: number; onMove: (to: number) => void }) {
  return (
    <>
      <button className="icon" aria-label={`Move ${name} up`} title="Move up" disabled={index === 0} onClick={() => onMove(index - 1)}>
        <ArrowUp aria-hidden size={20} />
      </button>
      <button className="icon" aria-label={`Move ${name} down`} title="Move down" disabled={index === count - 1} onClick={() => onMove(index + 1)}>
        <ArrowDown aria-hidden size={20} />
      </button>
    </>
  );
}
