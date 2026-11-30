import { useEffect, useState, type FormEvent, type RefObject } from "react";
import { api } from "../api";
import type { Goal, ScheduleDraft } from "../types";
import { CalendarDialog } from "./CalendarDialog";

const defaultColor = "#43765f";
type DraftRow = ScheduleDraft["milestones"][number] & { saved?: boolean };

export function ScheduleEditor({ date, today, frame, onClose, onSaved }: {
  date: string;
  today: string;
  frame: RefObject<HTMLElement>;
  onClose: () => void;
  onSaved: (dates: string[], selectedDate?: string) => void;
}) {
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [title, setTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState(date);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalId, setGoalId] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [color, setColor] = useState(defaultColor);
  const [prompt, setPrompt] = useState("");
  const [consent, setConsent] = useState(false);
  const [timezone, setTimezone] = useState("Asia/Seoul");
  const [draft, setDraft] = useState<{ goal: ScheduleDraft["goal"]; rows: DraftRow[] } | null>(null);
  const [savedGoal, setSavedGoal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void api.getGoals().then((result) => {
      if (active) setGoals(result.filter((goal) => !goal.is_completed));
    }).catch(() => undefined);
    void api.getScheduleSettings().then((settings) => {
      if (!active) return;
      setConsent(settings.gemini_data_consent);
      setTimezone(settings.timezone);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  function chooseCategory(id: string) {
    setGoalId(id);
    setColor(goals.find((goal) => goal.id === id)?.color || defaultColor);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const writtenDates: string[] = [];
    try {
      if (mode === "manual") {
        const scheduleTitle = title.trim();
        if (!scheduleTitle) throw new Error("일정 이름을 입력해 주세요.");
        if (goalId === "") {
          await api.createGoal({ title: scheduleTitle, deadline: scheduledDate, color });
        } else {
          const group = await resolveGroup(scheduledDate, categoryName);
          if (goalId === "new") writtenDates.push(scheduledDate);
          await api.createMilestone(group, { title: scheduleTitle, scheduled_date: scheduledDate, color });
        }
        writtenDates.push(scheduledDate);
        onSaved(writtenDates, scheduledDate);
      } else if (draft) {
        const rows = draft.rows.filter((row) => row.selected && !row.saved);
        if (!rows.length) return;
        if (rows.some((row) => !row.title.trim() || !row.scheduled_date)) throw new Error("일정 이름과 날짜를 입력해 주세요.");
        const latest = rows.map((row) => row.scheduled_date).sort().at(-1) ?? date;
        const group = await resolveGroup(latest, goalId === "new" ? categoryName : draft.goal.title);
        if (goalId === "" || goalId === "new") writtenDates.push(latest);
        for (const row of rows) {
          await api.createMilestone(group, { title: row.title.trim(), scheduled_date: row.scheduled_date, color });
          writtenDates.push(row.scheduled_date);
          setDraft((current) => current && ({
            ...current,
            rows: current.rows.map((item) => item.client_id === row.client_id ? { ...item, saved: true } : item),
          }));
        }
        onSaved(writtenDates, rows[0]?.scheduled_date);
      } else {
        if (date < today) throw new Error("오늘 이후 날짜를 선택해 주세요.");
        const request = prompt.trim();
        if (!request) throw new Error("계획할 내용을 입력해 주세요.");
        if (!consent) throw new Error("Gemini 전송에 먼저 동의해 주세요.");
        const result = await api.draftSchedule({
          prompt: request,
          timezone,
          today,
          availability: [{ date, available_minutes: 120 }],
        });
        if (!result.milestones.length) throw new Error("추천 일정을 만들지 못했습니다.");
        setDraft({ goal: result.goal, rows: result.milestones });
        if (!result.validation.is_valid) setMessage("추천 일정의 내용과 날짜를 확인해 주세요.");
        return;
      }
      onClose();
    } catch (error) {
      if (writtenDates.length) onSaved(writtenDates);
      setMessage(error instanceof Error ? error.message : "일정을 처리하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function resolveGroup(deadline: string, groupTitle: string) {
    if (savedGoal) return savedGoal;
    if (goalId && goalId !== "new") return goalId;
    if (!groupTitle.trim()) throw new Error("분류 이름을 입력해 주세요.");
    const group = await api.createGoal({ title: groupTitle.trim(), deadline, color });
    setSavedGoal(group.id);
    return group.id;
  }

  async function allowGemini(allowed: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const settings = await api.setGeminiConsent(allowed);
      setConsent(settings.gemini_data_consent);
      setTimezone(settings.timezone);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "동의 설정을 저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(index: number, patch: Partial<Pick<DraftRow, "title" | "scheduled_date" | "selected">>) {
    setDraft((current) => current && ({
      ...current,
      rows: current.rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row),
    }));
  }

  const drafting = mode === "ai" && !draft;
  const remaining = draft?.rows.filter((row) => row.selected && !row.saved).length ?? 0;
  const action = mode === "manual" ? "추가" : drafting ? "일정 추천" : `${remaining}개 일정 저장`;
  return (
    <CalendarDialog frame={frame} titleId="schedule-editor-title" onClose={() => { if (!busy) onClose(); }}>
      <form className="pwa-dialog-form" onSubmit={(event) => void save(event)}>
        <header className="pwa-dialog-header">
          <h2 id="schedule-editor-title">일정 추가</h2>
          <button className="pwa-primary" type="submit" disabled={busy || (drafting && (!consent || date < today)) || (mode === "ai" && !drafting && !remaining)}>{action}</button>
        </header>
        <div className="pwa-editor-modes" role="group" aria-label="일정 추가 방식">
          <button type="button" disabled={busy || Boolean(savedGoal)} aria-pressed={mode === "manual"} onClick={() => { setMode("manual"); setMessage(""); }}>직접 입력</button>
          <button type="button" disabled={busy || Boolean(savedGoal)} aria-pressed={mode === "ai"} onClick={() => { setMode("ai"); setMessage(""); }}>AI 일정 추천</button>
        </div>
        {mode === "manual" ? (
          <>
            <label>일정 이름<input required maxLength={60} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
            <label>날짜<input type="date" required value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} /></label>
          </>
        ) : drafting ? (
          <>
            <p className="pwa-meta">추천을 위해 입력한 목표와 가능 날짜를 Gemini로 전송합니다.</p>
            <label className="pwa-check-field">
              <input type="checkbox" disabled={busy} checked={consent} onChange={(event) => void allowGemini(event.target.checked)} />
              Gemini 전송 동의
            </label>
            {date < today ? <p className="pwa-meta">오늘 이후 날짜의 일정을 추천할 수 있습니다.</p> : null}
            <label>무엇을 계획할까요?<textarea required maxLength={2000} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="예: 이번 주까지 발표 자료 완성" /></label>
          </>
        ) : (
          <fieldset className="pwa-drafts">
            <legend>저장할 일정을 고르고 제목과 날짜를 확인하세요</legend>
            {draft?.rows.map((row, index) => (
              <div className="pwa-draft-row" key={row.client_id}>
                <input type="checkbox" aria-label={`추천 일정 ${index + 1} 포함`} checked={row.selected} disabled={busy || row.saved} onChange={(event) => updateDraft(index, { selected: event.target.checked })} />
                <label>일정 이름<input required maxLength={60} value={row.title} disabled={busy || row.saved || !row.selected} onChange={(event) => updateDraft(index, { title: event.target.value })} /></label>
                <label>날짜<input type="date" required value={row.scheduled_date} disabled={busy || row.saved || !row.selected} onChange={(event) => updateDraft(index, { scheduled_date: event.target.value })} /></label>
                {row.saved ? <span className="pwa-meta">저장됨</span> : null}
              </div>
            ))}
          </fieldset>
        )}
        {!drafting ? (
          <div className="pwa-category-fields">
            <label>분류<select disabled={busy || Boolean(savedGoal)} value={goalId} onChange={(event) => chooseCategory(event.target.value)}>
              <option value="">미분류</option>
              {goals.map((goal) => <option value={goal.id} key={goal.id}>{goal.title}</option>)}
              <option value="new">새 분류 추가</option>
            </select></label>
            <label>색상<input type="color" disabled={busy || Boolean(savedGoal)} value={color} onChange={(event) => setColor(event.target.value)} /></label>
            {goalId === "new" ? <label className="pwa-category-name">분류 이름<input required maxLength={60} disabled={busy || Boolean(savedGoal)} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} /></label> : null}
          </div>
        ) : null}
        {message ? <p className="pwa-meta" role="alert">{message}</p> : null}
        <button type="button" className="pwa-secondary" disabled={busy} onClick={onClose}>취소</button>
      </form>
    </CalendarDialog>
  );
}
