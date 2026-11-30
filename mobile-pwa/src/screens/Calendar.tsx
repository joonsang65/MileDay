import { useEffect, useRef, useState } from "react";
import { Settings } from "lucide-react";

import { formatPinCountdown } from "../../../shared/pin-countdown";
import { api } from "../api";
import { ScheduleEditor } from "../components/ScheduleEditor";
import { displayDate, isInMonth, monthGrid, moveMonth, parseDateKey, rollCalendarDay, toDateKey } from "../date";
import type { DayState } from "../date";
import { getMonthWithCache, readCachedMonth, refreshChangedMonth } from "../month-cache";
import type { CalendarMonthData, Pin, PinTarget } from "../types";
import { SettingsView, type CalendarTextSize } from "./SettingsView";

type AgendaItem = {
  target: PinTarget;
  title: string;
  color: string;
  meta: string;
  completed: boolean;
};

const fullDateLabel = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "long" });
const monthLabel = new Intl.DateTimeFormat("ko-KR", { month: "long", year: "numeric" });
const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];
const sizeKey = () => `mileday.mobile.text-size.${api.getUserId() ?? "anonymous"}`;

function readTextSize(): CalendarTextSize {
  try {
    const saved = localStorage.getItem(sizeKey());
    if (saved === "large" || saved === "larger") return saved;
  } catch {
    // In-memory settings are available when browser storage is disabled.
  }
  return "standard";
}

function matchesPin(pin: Pin, target: PinTarget) {
  return pin.kind === target.kind && (target.kind === "holiday" ? pin.date === target.date : pin.target_id === target.target_id);
}

export function Calendar({ day, onLogout }: { day: DayState; onLogout: () => void }) {
  const [calendar, setCalendar] = useState(() => ({ visibleMonth: parseDateKey(day.today), selectedDate: day.today }));
  const { visibleMonth, selectedDate } = calendar;
  const previousToday = useRef(day.today);
  const [month, setMonth] = useState<CalendarMonthData | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState("");
  const pinRevision = useRef(0);
  const frame = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<"settings" | "schedule" | null>(null);
  const [textSize, setTextSize] = useState<CalendarTextSize>(readTextSize);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const previous = previousToday.current;
    previousToday.current = day.today;
    setCalendar((current) => rollCalendarDay(current, previous, day.today));
  }, [day.today]);

  useEffect(() => {
    function followDeepLink() {
      const route = location.hash || location.pathname;
      if (route.endsWith("/settings")) setPanel("settings");
      if (route.endsWith("/today")) {
        setPanel(null);
        setCalendar({ visibleMonth: parseDateKey(day.today), selectedDate: day.today });
      }
    }
    followDeepLink();
    window.addEventListener("hashchange", followDeepLink);
    return () => window.removeEventListener("hashchange", followDeepLink);
  }, [day.today]);

  useEffect(() => {
    let alive = true;
    const year = visibleMonth.getFullYear();
    const monthNumber = visibleMonth.getMonth() + 1;
    setMonth(readCachedMonth(year, monthNumber));
    void getMonthWithCache(year, monthNumber).then((data) => { if (alive) setMonth(data); }).catch(() => undefined);
    return () => { alive = false; };
  }, [visibleMonth, day, reload]);

  useEffect(() => {
    let alive = true;
    const revision = pinRevision.current;
    void api.getPins().then((items) => {
      if (alive && revision === pinRevision.current) setPins(items);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [day, reload]);

  function selectDate(date: Date) {
    setCalendar((current) => ({
      visibleMonth: isInMonth(date, current.visibleMonth) ? current.visibleMonth : date,
      selectedDate: toDateKey(date),
    }));
  }

  function stepMonth(direction: -1 | 1) {
    setCalendar((current) => {
      const monthStart = new Date(current.visibleMonth.getFullYear(), current.visibleMonth.getMonth(), 1);
      const next = moveMonth(monthStart, direction);
      return { visibleMonth: next, selectedDate: toDateKey(next) };
    });
  }

  async function togglePin(target: PinTarget, knownPin?: Pin) {
    if (pinBusy) return;
    setPinBusy(true);
    setPinError("");
    const existing = knownPin ?? pins.find((pin) => matchesPin(pin, target));
    try {
      if (existing) {
        await api.removePin(existing.id);
        pinRevision.current += 1;
        setPins((current) => current.filter((pin) => pin.id !== existing.id));
      } else {
        const created = await api.addPin(target);
        pinRevision.current += 1;
        setPins((current) => [...current.filter((pin) => !matchesPin(pin, target)), created]);
      }
    } catch {
      setPinError("핀을 변경하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setPinBusy(false);
    }
  }

  function closeSettings() {
    setPanel(null);
    if ((location.hash || location.pathname).endsWith("/settings")) history.replaceState(null, "", "/#/calendar");
  }

  function saveTextSize(size: CalendarTextSize) {
    setTextSize(size);
    try {
      localStorage.setItem(sizeKey(), size);
    } catch {
      // The selected size remains active for this session.
    }
  }

  function refreshSchedule(dates: string[], nextDate?: string) {
    if (nextDate) selectDate(parseDateKey(nextDate));
    const months = new Set(dates.map((date) => date.slice(0, 7)));
    void Promise.allSettled([...months].map((monthKey) => {
      const [year, number] = monthKey.split("-").map(Number);
      return refreshChangedMonth(year, number);
    })).then(() => setReload((current) => current + 1));
  }

  const days = new Map(month?.days.map((item) => [item.date, item]));
  const selected = days.get(selectedDate);
  const items: AgendaItem[] = [
    ...(selected?.goals ?? []).map((goal): AgendaItem => ({
      target: { kind: "goal", target_id: goal.id, date: selectedDate },
      title: goal.title, color: goal.color, meta: "목표 마감", completed: Boolean(goal.is_completed),
    })),
    ...(selected?.milestones ?? []).map((milestone): AgendaItem => ({
      target: { kind: "milestone", target_id: milestone.id, date: selectedDate },
      title: milestone.title, color: milestone.color, meta: milestone.goal_title || "마일스톤", completed: milestone.is_completed,
    })),
  ];
  if (selected?.is_holiday) {
    items.unshift({
      target: { kind: "holiday", date: selectedDate },
      title: selected.holiday_name || "공휴일", color: "#b42328", meta: "공휴일", completed: false,
    });
  }
  const activePins = pins.filter((pin) => pin.date >= day.today).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ko"));

  return (
    <main className="pwa-frame" ref={frame} data-text-size={textSize}>
      <div className="pwa-content">
        <section className="pwa-page" aria-label="캘린더">
          <header className="pwa-header">
            <h1>{monthLabel.format(visibleMonth)}</h1>
            <div className="pwa-month-tools">
              <button type="button" onClick={() => stepMonth(-1)} aria-label="이전 달">‹</button>
              <button type="button" className="pwa-today" onClick={() => selectDate(parseDateKey(day.today))}>오늘</button>
              <button type="button" onClick={() => stepMonth(1)} aria-label="다음 달">›</button>
              <button type="button" className="pwa-add" aria-label="선택한 날짜에 일정 추가" aria-haspopup="dialog" onClick={() => setPanel("schedule")}>+</button>
              <button type="button" className="pwa-gear" aria-label="설정" aria-haspopup="dialog" onClick={() => setPanel("settings")}><Settings size={17} aria-hidden="true" /></button>
            </div>
          </header>
          <div className="pwa-weekdays" aria-hidden="true">{weekdayLabels.map((label) => <span key={label}>{label}</span>)}</div>
          <div className="pwa-dates" role="group" aria-label="날짜 선택">
            {monthGrid(visibleMonth).map((date) => {
              const key = toDateKey(date);
              const data = days.get(key);
              const count = data ? data.goal_count + data.milestone_count : 0;
              return (
                <button type="button" key={key} data-weekday={date.getDay()} className={[
                  "pwa-date",
                  key === day.today ? "today" : "",
                  !isInMonth(date, visibleMonth) ? "muted" : "",
                  count ? "has-event" : "",
                  data?.is_holiday ? "pwa-holiday" : "",
                ].filter(Boolean).join(" ")}
                aria-label={`${displayDate(key)}${data?.is_holiday ? `, ${data.holiday_name || "공휴일"}` : ""}${count ? `, 일정 ${count}개` : ""}`}
                aria-current={key === day.today ? "date" : undefined} aria-pressed={key === selectedDate}
                onClick={() => selectDate(date)}>
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <section className="pwa-agenda" aria-labelledby="pwa-selected-date">
            <div className="pwa-agenda-heading">
              <h2 id="pwa-selected-date">{fullDateLabel.format(parseDateKey(selectedDate))}</h2>
              <span>{items.length}개</span>
            </div>
            <div className="pwa-items">
              {items.length === 0 ? <p className="pwa-meta">일정이 없습니다.</p> : items.map((item) => {
                const pin = activePins.find((candidate) => matchesPin(candidate, item.target));
                return (
                  <article className="pwa-event" data-completed={item.completed} key={item.target.kind === "holiday" ? item.target.date : item.target.target_id}>
                    <span className="pwa-event-color" style={{ backgroundColor: item.color }} aria-hidden="true" />
                    <div><strong>{item.title}</strong><p className="pwa-meta">{item.meta}</p></div>
                    {!item.completed && (pin || selectedDate > day.today) ? (
                      <button type="button" className="pwa-pin-button" aria-pressed={Boolean(pin)} aria-label={`${item.title} ${pin ? "해제" : "핀"}`} disabled={pinBusy} onClick={() => void togglePin(item.target, pin)}>
                        {pin ? "해제" : "핀"}
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
          <section className="pwa-agenda" aria-labelledby="pwa-pins-title">
            <div className="pwa-agenda-heading"><h2 id="pwa-pins-title">핀</h2><span>기억할 일정</span></div>
            {pinError ? <p className="pwa-meta" role="alert">{pinError}</p> : null}
            <div className="pwa-items">
              {activePins.length === 0 ? <p className="pwa-meta">핀한 일정이 없습니다.</p> : activePins.map((pin) => (
                <article className="pwa-pin" key={pin.id}>
                  <span className="pwa-pin-mark" aria-hidden="true">⌖</span>
                  <button type="button" className="pwa-pin-link" onClick={() => selectDate(parseDateKey(pin.date))}>
                    <strong>{pin.title}</strong>
                    <p className="pwa-meta">
                      {displayDate(pin.date)} · {pin.kind === "holiday" ? "공휴일" : "일정"}{" "}
                      <span className="pwa-pin-countdown">{formatPinCountdown(pin.date, day.today)}</span>
                    </p>
                  </button>
                  <button type="button" className="pwa-pin-button" aria-label={`고정 목록에서 ${pin.title} 해제`} disabled={pinBusy}
                    onClick={() => void togglePin(pin.kind === "holiday" || !pin.target_id ? { kind: "holiday", date: pin.date } : { kind: pin.kind, date: pin.date, target_id: pin.target_id }, pin)}>해제</button>
                </article>
              ))}
            </div>
          </section>
        </section>
      </div>
      {panel === "settings" ? <SettingsView frame={frame} textSize={textSize} onSave={saveTextSize} onClose={closeSettings} onLogout={onLogout} /> : null}
      {panel === "schedule" ? <ScheduleEditor frame={frame} date={selectedDate} today={day.today} onClose={() => setPanel(null)} onSaved={refreshSchedule} /> : null}
    </main>
  );
}
