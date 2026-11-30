import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import type { CSSProperties } from "react";

import type { CalendarDay, HolidayDisplay, Language, Goal } from "@/api/types";
import type { CalendarMode } from "@/store/calendarStore";
import { getWeekDays, getWeekdayLabels, parseDateKey, toDateKey } from "@/utils/date";

type CalendarBoardProps = {
  mode: CalendarMode;
  visibleDate: string;
  selectedDate: string;
  today: string;
  days: CalendarDay[];
  weekStartsOn: 0 | 1;
  holidayDisplay: HolidayDisplay;
  language?: Language;
  allGoals?: Goal[];
  maxEventLabels?: number;
  onSelectDate: (date: string) => void;
};

function getDayEvents(day: CalendarDay | undefined, allGoals?: Goal[]) {
  if (!day) return [];
  const goals = new Map([...(allGoals ?? []), ...day.goals].map((goal) => [goal.id, goal]));
  const milestoneGoalIds = new Set(day.milestones.map((m) => m.goal_id));
  return [
    ...day.milestones.map((m) => ({
      id: `milestone:${m.id}`, title: m.title,
      color: m.color || goals.get(m.goal_id)?.color,
      completed: m.is_completed, deadline: false,
    })),
    ...day.goals.filter((g) => !milestoneGoalIds.has(g.id)).map((g) => ({
      id: `goal:${g.id}`, title: g.title, color: g.color,
      completed: g.is_completed, deadline: true,
    })),
  ];
}

const holidayNamesEn: Record<string, string> = {
  "1월1일": "New Year's Day",
  "신정": "New Year's Day",
  "설날": "Lunar New Year",
  "설날연휴": "Lunar New Year Holiday",
  "삼일절": "Independence Movement Day",
  "3·1절": "Independence Movement Day",
  "어린이날": "Children's Day",
  "제헌절": "Constitution Day",
  "노동절": "Labor Day",
  "근로자의날": "Labor Day",
  "근로자의 날": "Labor Day",
  "부처님오신날": "Buddha's Birthday",
  "석가탄신일": "Buddha's Birthday",
  "현충일": "Memorial Day",
  "광복절": "Liberation Day",
  "추석": "Chuseok",
  "추석연휴": "Chuseok Holiday",
  "개천절": "National Foundation Day",
  "한글날": "Hangeul Day",
  "크리스마스": "Christmas",
  "기독탄신일": "Christmas",
  "대체공휴일": "Substitute Holiday",
  "공휴일": "Holiday",
};

export function getHolidayName(name: string | null | undefined, language: Language) {
  if (!name || language !== "en") {
    return name;
  }
  const substituteMatch = name.match(/^대체공휴일\((.+)\)$/);
  if (substituteMatch) {
    const originalName = holidayNamesEn[substituteMatch[1]] ?? substituteMatch[1];
    return `Substitute Holiday (${originalName})`;
  }
  return holidayNamesEn[name] ?? name;
}

export function CalendarBoard({
  mode,
  visibleDate,
  selectedDate,
  today,
  days,
  weekStartsOn,
  holidayDisplay,
  language = "ko",
  allGoals,
  maxEventLabels = 2,
  onSelectDate,
}: CalendarBoardProps) {
  const visible = parseDateKey(visibleDate);
  const dayMap = new Map(days.map((day) => [day.date, day]));
  const cells = mode === "month" ? eachDayOfInterval({
    start: startOfWeek(startOfMonth(visible), { weekStartsOn }),
    end: endOfWeek(endOfMonth(visible), { weekStartsOn }),
  }) : getWeekDays(visible);
  const gridStyle: CSSProperties & { "--calendar-rows": number } = { "--calendar-rows": cells.length / 7 };
  const weekdayLabels = getWeekdayLabels(weekStartsOn, language);

  return (
    <section className="calendar-surface" aria-label={language === "en" ? "Calendar" : "캘린더"}>
      <div className="weekday-row">
        {weekdayLabels.map((label, index) => {
          const weekday = (weekStartsOn + index) % 7;
          return (
            <span key={label} className={weekday === 0 ? "sunday" : weekday === 6 ? "saturday" : undefined}>
              {label}
            </span>
          );
        })}
      </div>
      <div className={mode === "month" ? "calendar-grid month" : "calendar-grid week"} style={gridStyle}>
        {cells.map((cellDate) => {
          const dateKey = toDateKey(cellDate);
          const day = dayMap.get(dateKey);
          const isSelected = selectedDate === dateKey;
          const isMuted = mode === "month" && !isSameMonth(cellDate, visible);
          const isSunday = cellDate.getDay() === 0;
          const isSaturday = cellDate.getDay() === 6;
          const shouldShowHoliday = holidayDisplay === "normal" && day?.is_holiday;
          const shouldMarkHoliday =
            shouldShowHoliday || (holidayDisplay === "weekend_like" && day?.is_holiday);
          const events = getDayEvents(day, allGoals);

          return (
            <button
              type="button"
              key={dateKey}
              data-date={dateKey}
              aria-pressed={isSelected}
              className={[
                "day-cell",
                dateKey === today ? "today" : "",
                isSelected ? "selected" : "",
                isMuted ? "muted" : "",
                isSunday ? "sunday" : "",
                isSaturday ? "saturday" : "",
                shouldMarkHoliday ? "holiday" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelectDate(dateKey)}
            >
              <span className="widget-day-heading">
                <span className="day-number">{format(cellDate, "d")}</span>
                {shouldShowHoliday ? <span className="holiday-name">{getHolidayName(day?.holiday_name, language)}</span> : null}
              </span>
              <span className="event-list" aria-hidden="true">
                {events.slice(0, maxEventLabels).map((event) => (
                  <span key={event.id} title={event.title}
                    className={`event-text ${event.completed ? "done-event" : "goal-event"}`}
                    style={{ borderInlineStartColor: event.color }}>
                    {event.deadline ? `${language === "en" ? "Due" : "마감"}: ${event.title}` : event.title}
                  </span>
                ))}
              </span>
              {events.length > maxEventLabels ? <span className="events-more" aria-hidden="true">+{events.length - maxEventLabels}</span> : null}
              <span className="dot-row" aria-hidden="true">
                {events.slice(0, 5).map((goal) => (
                  <span key={goal.id} className="dot goal-dot" style={{ background: goal.color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
