import { useLayoutEffect, useRef, type MouseEvent, type ReactNode, type RefObject } from "react";

function isBackdropEvent(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

export function CalendarDialog({ frame, titleId, onClose, children }: {
  frame: RefObject<HTMLElement>;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const owner = frame.current;
    if (!dialog || !owner) return;
    const viewport = window.visualViewport;
    function position() {
      if (!dialog || !owner) return;
      const bounds = owner.getBoundingClientRect();
      const viewTop = viewport?.offsetTop ?? 0;
      const viewLeft = viewport?.offsetLeft ?? 0;
      const viewBottom = viewTop + (viewport?.height ?? document.documentElement.clientHeight);
      const viewRight = viewLeft + (viewport?.width ?? document.documentElement.clientWidth);
      const top = Math.max(bounds.top, viewTop);
      const left = Math.max(bounds.left, viewLeft);
      const width = Math.max(0, Math.min(bounds.right, viewRight) - left);
      const height = Math.max(0, Math.min(bounds.bottom, viewBottom) - top);
      dialog.style.setProperty("--dialog-center-x", `${left + width / 2}px`);
      dialog.style.setProperty("--dialog-center-y", `${top + height / 2}px`);
      dialog.style.setProperty("--dialog-width", `${Math.max(0, width - 16)}px`);
      dialog.style.setProperty("--dialog-height", `${Math.max(0, height - 16)}px`);
    }

    position();
    dialog.showModal();
    const observer = new ResizeObserver(position);
    observer.observe(owner);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, { passive: true });
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      if (dialog.open) dialog.close();
    };
  }, [frame]);

  return (
    <dialog
      ref={ref}
      className="pwa-dialog"
      aria-labelledby={titleId}
      onPointerDown={(event) => { pressedBackdrop.current = isBackdropEvent(event); }}
      onPointerCancel={() => { pressedBackdrop.current = false; }}
      onClick={(event) => {
        if (pressedBackdrop.current && isBackdropEvent(event)) onClose();
        pressedBackdrop.current = false;
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
