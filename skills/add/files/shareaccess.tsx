"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { type CSSProperties, type ReactElement, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { Button } from "./button";
import { useSansa } from "./provider";
import { Select } from "./select";
import { TagInput } from "./taginput";
import { GlobeIcon, LockIcon } from "./icon-set";

export interface SharePerson {
  name: string;
  email: string;
  src?: string;
  /** A role value, or "owner", shown as text. */
  role: string;
}

export type ShareAccessLevel = "restricted" | "anyone";

export interface ShareAccessProps {
  trigger: ReactElement<Record<string, unknown>>;
  title: ReactNode;
  people: SharePerson[];
  roles?: { value: string; label: string }[];
  onInvite: (emails: string[], role: string) => void;
  /** null removes their access. */
  onRoleChange: (email: string, role: string | null) => void;
  access: ShareAccessLevel;
  onAccessChange: (access: ShareAccessLevel) => void;
  /** The role anyone with the link gets. */
  linkRole?: string;
  onLinkRoleChange?: (role: string) => void;
  link: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  labels?: Partial<typeof LABELS>;
}

const ROLES = [
  { value: "viewer", label: "Viewer" },
  { value: "commenter", label: "Commenter" },
  { value: "editor", label: "Editor" },
];

const LABELS = {
  invite: "Invite",
  inviteField: "Add people by email",
  inviteRole: "Role for new people",
  people: "People with access",
  owner: "Owner",
  remove: "Remove access",
  general: "General access",
  restricted: "Restricted",
  anyone: "Anyone with the link",
  restrictedHint: "Only people with access can open it",
  anyoneHint: "Anyone on the internet with the link can open it",
  link: "Link",
  copy: "Copy link",
  copied: "Copied",
  copiedSaid: "Link copied",
  done: "Done",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


/**
 * Sharing in the influence's own dialog: invite by email with a role, change or remove each person's role, set who
 * else may open it, and copy the link.
 */
export function ShareAccess({
  trigger,
  title,
  people,
  roles = ROLES,
  onInvite,
  onRoleChange,
  access,
  onAccessChange,
  linkRole = roles[0]?.value,
  onLinkRoleChange,
  link,
  open,
  onOpenChange,
  labels,
}: ShareAccessProps) {
  const { container } = useSansa();
  const words = { ...LABELS, ...labels };
  const [emails, setEmails] = useState<string[]>([]);
  const [role, setRole] = useState(roles[0]?.value ?? "");
  const [copied, setCopied] = useState(false);
  const [said, setSaid] = useState("");
  const timer = useRef(0);
  const row = useRef<HTMLDivElement>(null);
  const headingId = useId();
  const generalId = useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(link);
      ok = true;
    } catch {
      // Without clipboard permission, fall back to a selection copy.
      const back = document.activeElement as HTMLElement | null;
      const area = document.createElement("textarea");
      area.value = link;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
      (row.current ?? document.body).appendChild(area);
      area.select();
      ok = document.execCommand?.("copy") ?? false;
      area.remove();
      back?.focus();
    }
    if (ok) {
      setCopied(true);
      setSaid(words.copiedSaid);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } else setSaid(`${words.link}: ${link}`);
  };

  const invite = () => {
    if (!emails.length) return;
    onInvite(emails, role);
    setSaid(`Invited ${emails.join(", ")}`);
    setEmails([]);
  };

  const roleItems = [...roles, { value: "__remove", label: words.remove }];
  const open_ = access === "anyone";

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange ? (o) => onOpenChange(o) : undefined}>
      <BaseDialog.Trigger render={trigger} />
      <BaseDialog.Portal container={container}>
        <BaseDialog.Backdrop className="sui-dialog-backdrop" />
        <BaseDialog.Popup className="sui-dialog" style={{ "--sui-dialog-width": "var(--sui-shareaccess-width)" } as CSSProperties}>
          <BaseDialog.Title className="sui-dialog-title">{title}</BaseDialog.Title>
          <div className="sui-dialog-body">
            <div className="sui-shareaccess">
              <div className="sui-shareaccess-invite">
                <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                  <TagInput aria-label={words.inviteField} placeholder={words.inviteField} listLabel="People to invite" value={emails} onValueChange={setEmails} validate={(t) => EMAIL.test(t)} />
                </div>
                <div className="sui-shareaccess-role">
                  <Select aria-label={words.inviteRole} items={roles} value={role} onValueChange={(v) => v && setRole(v)} />
                </div>
                <Button disabled={!emails.length} onClick={invite}>
                  {words.invite}
                </Button>
              </div>

              <section className="sui-shareaccess-section" aria-labelledby={headingId}>
                <h3 id={headingId} className="sui-shareaccess-heading">
                  {words.people}
                </h3>
                <ul className="sui-shareaccess-list">
                  {people.map((person) => (
                    <li key={person.email} className="sui-shareaccess-person">
                      <Avatar name={person.name} src={person.src} aria-hidden="true" />
                      <span className="sui-shareaccess-who">
                        <span className="sui-shareaccess-name">{person.name}</span>
                        <span className="sui-shareaccess-email">{person.email}</span>
                      </span>
                      {person.role === "owner" ? (
                        <span className="sui-shareaccess-fixed">{words.owner}</span>
                      ) : (
                        <div className="sui-shareaccess-role">
                          <Select
                            size="sm"
                            aria-label={`Role for ${person.name}`}
                            items={roleItems}
                            value={person.role}
                            onValueChange={(v) => {
                              if (!v) return;
                              const next = v === "__remove" ? null : v;
                              onRoleChange(person.email, next);
                              setSaid(next ? `${person.name} is now ${roles.find((r) => r.value === next)?.label ?? next}` : `Removed ${person.name}`);
                            }}
                          />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="sui-shareaccess-section" aria-labelledby={generalId}>
                <h3 id={generalId} className="sui-shareaccess-heading">
                  {words.general}
                </h3>
                <div className="sui-shareaccess-access">
                  <span className="sui-shareaccess-access-icon" data-checked={open_ || undefined} aria-hidden="true">
                    {open_ ? <GlobeIcon /> : <LockIcon />}
                  </span>
                  <span className="sui-shareaccess-access-text">
                    <span className="sui-shareaccess-access-control">
                      <Select
                        size="sm"
                        aria-label={words.general}
                        items={[
                          { value: "restricted", label: words.restricted },
                          { value: "anyone", label: words.anyone },
                        ]}
                        value={access}
                        onValueChange={(v) => v && onAccessChange(v as ShareAccessLevel)}
                      />
                    </span>
                    <span className="sui-shareaccess-email">{open_ ? words.anyoneHint : words.restrictedHint}</span>
                  </span>
                  {open_ && onLinkRoleChange && (
                    <div className="sui-shareaccess-role">
                      <Select size="sm" aria-label="Role for anyone with the link" items={roles} value={linkRole} onValueChange={(v) => v && onLinkRoleChange(v)} />
                    </div>
                  )}
                </div>
              </section>

              <div ref={row} className="sui-shareaccess-link">
                <span className="sui-shareaccess-link-text" title={link}>
                  {link}
                </span>
                <Button variant="secondary" size="sm" onClick={copy}>
                  {copied ? words.copied : words.copy}
                </Button>
              </div>
              <span className="sui-shareaccess-status" role="status" aria-live="polite">
                {said}
              </span>
            </div>
          </div>
          <div className="sui-dialog-actions">
            <BaseDialog.Close render={<Button>{words.done}</Button>} />
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
