"use client";

import { Toast } from "@base-ui/react/toast";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon } from "./icon-set";
import { useSansa } from "./provider";

const tones: Record<string, string> = { success: "var(--sui-success)", error: "var(--sui-danger)", warning: "var(--sui-warning)", info: "var(--sui-info)" };

interface CountdownData {
  /** Milliseconds before the toast closes itself. */
  countdown?: number;
  /** The undo button's label. It is kept here rather than in actionProps, where Base UI would render it in place of the seconds. */
  actionLabel?: ReactNode;
}

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The seconds left on an undo toast, as text in the action and as a bar along the foot. The time stops while the stack
 * is fanned out (hovered or focused, which Base UI marks with data-expanded) or the window is in the background, and
 * the toast closes itself at zero. Base UI's own timer is off for these toasts (timeout 0), so the count shown is the
 * count kept.
 */
function useCountdown(ms: number | undefined, onDone: () => void) {
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [left, setLeft] = useState(ms ?? 0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!ms) return;
    const root = rootRef.current;
    const bar = barRef.current;
    let remaining = ms;
    let last = performance.now();
    let running = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const anim = bar && !reducedMotion() && bar.animate ? bar.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: ms, easing: "linear", fill: "forwards" }) : undefined;
    anim?.pause();

    const tick = () => {
      const now = performance.now();
      if (running) remaining -= now - last;
      last = now;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(timer);
        done.current();
      }
    };
    const update = () => {
      tick();
      const paused = !!root?.hasAttribute("data-expanded") || document.visibilityState === "hidden" || !document.hasFocus();
      running = !paused && remaining > 0;
      if (anim) {
        anim.currentTime = ms - remaining;
        if (running) anim.play();
        else anim.pause();
      }
    };
    const observer = root ? new MutationObserver(update) : undefined;
    if (root) observer!.observe(root, { attributes: true, attributeFilter: ["data-expanded"] });
    window.addEventListener("blur", update);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    timer = setInterval(tick, 250);
    update();
    return () => {
      clearInterval(timer);
      observer?.disconnect();
      anim?.cancel();
      window.removeEventListener("blur", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [ms]);

  return { rootRef, barRef, seconds: Math.ceil(left / 1000) };
}

function SansaToast({ toast }: { toast: Toast.Root.ToastObject<CountdownData> }) {
  const manager = Toast.useToastManager();
  const ms = toast.data?.countdown;
  const close = useCallback(() => manager.close(toast.id), [manager, toast.id]);
  const { rootRef, barRef, seconds } = useCountdown(ms, close);
  const hasAction = !!toast.actionProps;
  return (
    <Toast.Root
      ref={rootRef}
      toast={toast}
      className="sui-toast"
      // Base UI calls each toast a dialog, though it takes no focus and asks nothing. It is a named group in the
      // "Notifications" region, which announces it.
      role="group"
      aria-modal={undefined}
      style={toast.type && tones[toast.type] ? ({ "--sui-tone": tones[toast.type] } as CSSProperties) : undefined}
    >
      <Toast.Content className="sui-toast-content">
        <div className="sui-toast-text">
          <Toast.Title className="sui-toast-title" />
          <Toast.Description className="sui-toast-description" />
        </div>
        {hasAction && (
          // Runs after the app's own onClick, which can keep the toast open with event.preventDefault().
          <Toast.Action className="sui-toast-action" onClick={(e) => e.defaultPrevented || close()}>
            {toast.data?.actionLabel}
            {ms ? (
              <span className="sui-toast-seconds" aria-hidden="true">
                {seconds}s
              </span>
            ) : null}
          </Toast.Action>
        )}
      </Toast.Content>
      {/* Base UI hides this from screen readers until the stack fans out, though Tab reaches it all the while. */}
      <Toast.Close className="sui-toast-close" aria-label="Close" aria-hidden={undefined}>
        <CloseIcon />
      </Toast.Close>
      {ms ? <span ref={barRef} className="sui-toast-countdown" aria-hidden="true" /> : null}
    </Toast.Root>
  );
}

/** Rendered by SansaUI. Where the stack sits and how it moves come from the influence. */
export function ToastViewport() {
  const { toasts } = Toast.useToastManager();
  const { container } = useSansa();
  return (
    <Toast.Portal container={container}>
      {/* A landmark only while it holds something: a page with several SansaUI parts would list as many empty ones. It stays a
          live region throughout, so the first toast is announced. Not "Notifications", its default: many pages have a section
          of that name, and two landmarks may not share one. */}
      <Toast.Viewport className="sui-toast-viewport" role={toasts.length ? "region" : undefined} aria-label={toasts.length ? "Status messages" : undefined}>
        {toasts.map((toast) => (
          <SansaToast key={toast.id} toast={toast as Toast.Root.ToastObject<CountdownData>} />
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

/**
 * toast.add({ title, description, type, actionProps }) from anywhere inside SansaUI. Pressing the action closes the toast;
 * call event.preventDefault() in its onClick to keep it open.
 */
export const useToast = Toast.useToastManager;

export interface UndoToastOptions {
  title: ReactNode;
  description?: ReactNode;
  /** Called when the person presses the undo button. The toast closes itself first. */
  onUndo: () => void;
  undoLabel?: ReactNode;
  /** Milliseconds the undo stays on offer, counted only while the stack is neither hovered nor focused. Default 8000. */
  duration?: number;
  type?: "success" | "error" | "info" | "warning";
}

/**
 * A toast that offers to undo what just happened, with the seconds left shown on the button and as a bar.
 * `const undoToast = useUndoToast(); undoToast({ title: "3 files deleted", onUndo: restore })`.
 */
export function useUndoToast() {
  const manager = Toast.useToastManager();
  return useCallback(
    ({ title, description, onUndo, undoLabel = "Undo", duration = 8000, type }: UndoToastOptions) => {
      const id: string = manager.add<CountdownData>({
        title,
        description,
        type,
        timeout: 0,
        data: { countdown: duration, actionLabel: undoLabel },
        actionProps: {
          onClick() {
            manager.close(id);
            onUndo();
          },
        },
      });
      return id;
    },
    [manager],
  );
}
