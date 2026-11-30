import type { CalendarDateData, Goal, Language, Pin, PinTarget } from "@/api/types";
import { matchesPin } from "@/calendar/useAgendaPins";
import { parseDateKey } from "@/utils/date";
import { formatPinCountdown } from "../../../shared/pin-countdown";
import type { DateEditingTarget } from "./DateDetail";

type Props = {
  date: string;
  today: string;
  detail: CalendarDateData | null;
  holidayName?: string | null;
  goals: Goal[];
  language: Language;
  isLoading: boolean;
  error: string | null;
  pendingIds: ReadonlySet<string>;
  pins: Pin[];
  pinBusy: boolean;
  pinError: boolean;
  onRetry: () => void;
  onEdit: (date: string, target: DateEditingTarget) => void;
  onTogglePin: (target: PinTarget | Pin, saved?: Pin) => Promise<void>;
  onToggleGoal: (id: string, completed: boolean) => Promise<void>;
  onToggleMilestone: (id: string, completed: boolean) => Promise<void>;
};

export function TodaySidePanel({
  date, today, detail, holidayName, goals, language, isLoading, error, pendingIds,
  pins, pinBusy, pinError, onRetry, onEdit, onTogglePin, onToggleGoal, onToggleMilestone,
}: Props) {
  const en = language === "en";
  const formatDate = (key: string) => new Intl.DateTimeFormat(en ? "en-US" : "ko-KR", {
    month: "long", day: "numeric", weekday: "long",
  }).format(parseDateKey(key));
  const dateLabel = formatDate(date);
  const goalsById = new Map(goals.map(goal => [goal.id, goal]));
  const completion = detail?.milestones ?? [];
  const completedCount = completion.filter(item => item.is_completed).length;
  const unpinLabel = en ? "Unpin" : "해제";
  const renderPin = (target: PinTarget, title: string, completed = false) => {
    const saved = pins.find(pin => matchesPin(pin, target));
    if (completed || (!saved && date <= today)) return null;
    const label = saved ? unpinLabel : (en ? "Pin" : "핀");
    return <button type="button" className="agenda-action" aria-label={`${title} ${label}`}
      aria-pressed={Boolean(saved)} disabled={pinBusy}
      onClick={() => { void onTogglePin(target, saved); }}>{label}</button>;
  };
  const editLabel = en ? "Edit" : "수정";
  const renderSchedule = (kind: "goal" | "milestone", id: string, title: string, category: string, color: string, completed: boolean) => (
    <li className="agenda-item" key={`${kind}:${id}`}>
      <label className="agenda-check">
        <input type="checkbox" checked={completed} aria-label={title} disabled={pendingIds.has(id)}
          onChange={() => { void (kind === "goal" ? onToggleGoal : onToggleMilestone)(id, !completed).catch(() => undefined); }} />
        <span><strong>{title}</strong><small><span className="agenda-swatch" style={{ background: color }} />{category}</small></span>
      </label>
      <div className="agenda-actions">
        <button type="button" className="agenda-action" aria-label={`${title} ${editLabel}`} onClick={() => onEdit(date, { type: kind, id })}>{editLabel}</button>
        {renderPin({ kind, target_id: id, date }, title, completed)}
      </div>
    </li>
  );
  return (
    <aside className="today-side-panel" aria-label={date === today ? (en ? "Today's schedule" : "오늘의 일정") : dateLabel} aria-busy={isLoading}>
      <div className="today-side-panel-scroll">
        <h2 className="agenda-title"><time dateTime={date}>{dateLabel}</time></h2>
        {completion.length ? (
          <div className="agenda-progress">
            <div><span>{en ? "Completed events" : "완료한 일정"}</span><strong>{completedCount} / {completion.length}</strong></div>
            <progress value={completedCount} max={completion.length} aria-label={en ? "Completion" : "완료 진행도"} />
          </div>
        ) : null}
        {isLoading ? <p role="status" className="agenda-note">{en ? "Loading…" : "불러오는 중입니다."}</p> : null}
        {error ? <div role="alert"><p className="error-text">{error}</p><button type="button" className="agenda-action" onClick={onRetry}>{en ? "Retry" : "다시 시도"}</button></div> : null}
        {!isLoading && !error && !detail?.goals.length && !completion.length && !holidayName
          ? <p className="agenda-note">{en ? "Nothing scheduled." : "예정된 일정이 없습니다."}</p> : null}
        <ul className="agenda-items">
          {holidayName ? (
            <li className="agenda-item">
              <span className="agenda-item-title"><strong>{holidayName}</strong><small>{en ? "Public holiday" : "공휴일"}</small></span>
              <div className="agenda-actions">{renderPin({ kind: "holiday", date }, holidayName)}</div>
            </li>
          ) : null}
          {detail?.goals.map(goal =>
            renderSchedule("goal", goal.id, goal.title, en ? "Deadline" : "마감", goal.color, goal.is_completed))}
          {completion.map(milestone => renderSchedule(
            "milestone", milestone.id, milestone.title,
            goalsById.get(milestone.goal_id)?.title ?? milestone.goal_title ?? (en ? "Uncategorized" : "미분류"),
            milestone.color, milestone.is_completed,
          ))}
        </ul>
        {pins.length ? (
          <section className="agenda-pins" aria-labelledby="agenda-pins-title">
            <h3 id="agenda-pins-title">{en ? "Pins" : "핀"}</h3>
            <ul className="agenda-items">
              {pins.map(pin => (
                <li className="agenda-item" key={pin.id}>
                  <span className="agenda-item-title">
                    <strong>{pin.title}</strong>
                    <small>
                      <span>{formatDate(pin.date)}</span>
                      <span className="agenda-pin-countdown">{formatPinCountdown(pin.date, today)}</span>
                    </small>
                  </span>
                  <div className="agenda-actions">
                    {pin.kind !== "holiday" && pin.target_id ? <button type="button" className="agenda-action" aria-label={`${pin.title} ${editLabel}`} onClick={() => {
                      if (pin.kind !== "holiday" && pin.target_id) onEdit(pin.date, { type: pin.kind, id: pin.target_id });
                    }}>{editLabel}</button> : null}
                    <button type="button" className="agenda-action" aria-label={`${pin.title} ${unpinLabel}`}
                      aria-pressed="true" disabled={pinBusy} onClick={() => { void onTogglePin(pin); }}>{unpinLabel}</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {pinError ? <p role="alert" className="error-text">{en ? "The pin could not be saved." : "핀 상태를 저장하지 못했습니다."}</p> : null}
      </div>
    </aside>
  );
}
