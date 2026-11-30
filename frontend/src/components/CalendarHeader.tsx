import type { PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";

import type { Language } from "@/api/types";
import type { CalendarMode } from "@/store/calendarStore";

type CalendarHeaderProps = {
  label: string;
  monthTitle?: { year: string; month: string; shortMonth: string };
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onOpenSettings: () => void;
  onOpenCreate?: () => void;
  onOpenSchedules?: () => void;
  onWindowMoveStart?: (event: ReactPointerEvent<HTMLElement>) => void;
  language: Language;
};

export function CalendarHeader({
  label,
  monthTitle,
  mode,
  onModeChange,
  onPrevious,
  onNext,
  onToday,
  onOpenSettings,
  onOpenCreate,
  onOpenSchedules,
  onWindowMoveStart,
  language,
}: CalendarHeaderProps) {
  const text = language === "en"
    ? {
        modeLabel: "Calendar view",
        month: "Month",
        shortMonth: "Mo",
        week: "Week",
        shortWeek: "Wk",
        today: "Today",
        previous: "Previous",
        next: "Next",
        settings: "Settings",
        add: "Add schedule",
        schedules: "Schedules",
        shortSchedules: "Items",
      }
    : {
        modeLabel: "캘린더 표시 방식",
        month: "월",
        shortMonth: "월",
        week: "주",
        shortWeek: "주",
        today: "오늘",
        previous: "이전",
        next: "다음",
        settings: "설정",
        add: "일정 만들기",
        schedules: "일정",
        shortSchedules: "일정",
      };

  return (
    <header className="app-header widget-header" onPointerDown={onWindowMoveStart}>
      <div className="widget-title-group">
        <h1 aria-label={label}>{monthTitle ? <>
          <span className="widget-title-year" aria-hidden="true">{monthTitle.year}</span>
          <span className="widget-title-month" aria-hidden="true">{monthTitle.month}</span>
          <span className="widget-title-month-short" aria-hidden="true">{monthTitle.shortMonth}</span>
        </> : label}</h1>
        <div className="widget-month-tools">
          <div className="widget-segmented" role="group" aria-label={text.modeLabel}>
          <button
            type="button"
            aria-pressed={mode === "month"}
            aria-label={text.month}
            onClick={() => onModeChange("month")}
          >
            <span className="widget-full-label">{text.month}</span><span className="widget-short-label">{text.shortMonth}</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "week"}
            aria-label={text.week}
            onClick={() => onModeChange("week")}
          >
            <span className="widget-full-label">{text.week}</span><span className="widget-short-label">{text.shortWeek}</span>
          </button>
          </div>
          <button type="button" className="widget-tool" onClick={onPrevious} title={text.previous}><ChevronLeft size={14} aria-hidden="true" /></button>
          <button type="button" className="widget-tool" onClick={onToday}>{text.today}</button>
          <button type="button" className="widget-tool" onClick={onNext} title={text.next}><ChevronRight size={14} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="widget-app-actions">
        {onOpenSchedules ? <button type="button" className="widget-tool" onClick={onOpenSchedules} aria-label={text.schedules}>
          <span className="widget-full-label">{text.schedules}</span><span className="widget-short-label">{text.shortSchedules}</span>
        </button> : null}
        {onOpenCreate ? <button type="button" className="widget-add" onClick={onOpenCreate} aria-label={text.add} title={text.add}>＋</button> : null}
        <button type="button" className="widget-tool widget-gear" data-testid="settings-button" onClick={onOpenSettings} title={text.settings}>
          <Settings size={17} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
