import { type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";

type FloatingPanelProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  headerActions?: ReactNode;
  onClose: () => void;
  labelledBy?: string;
  placement?: "side" | "center";
  chrome?: "banded" | "plain";
  closeLabel?: string;
  closeButtonText?: string;
  className?: string;
};

export function FloatingPanel({
  title,
  subtitle,
  children,
  footer,
  headerActions,
  onClose,
  labelledBy = "floating-panel-title",
  placement = "side",
  chrome = "banded",
  closeLabel = "닫기",
  closeButtonText,
  className = "",
}: FloatingPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const panel = panelRef.current;
    panel?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== "Tab" || !panel) return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]",
      )).filter(control => !control.closest("[hidden]") && control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div className={`floating-layer ${placement}`} role="presentation" onClick={handleBackdropClick}>
      <section ref={panelRef} tabIndex={-1} className={`floating-panel ${chrome} ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <header className="floating-panel-header">
          <div className="floating-panel-title-row">
            <h2 id={labelledBy}>{title}</h2>
            {subtitle ? <span className="floating-panel-subtitle">{subtitle}</span> : null}
          </div>
          <div className="widget-dialog-actions">
            {headerActions}
            {closeButtonText ? (
              <button type="button" className="category-dialog-button" onClick={onClose}>{closeButtonText}</button>
            ) : (
              <button type="button" className="icon-button compact-icon" onClick={onClose} title={closeLabel}>
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </header>
        <div className="floating-panel-body">{children}</div>
        {footer ? <footer className="floating-panel-footer">{footer}</footer> : null}
      </section>
    </div>
  );
}
