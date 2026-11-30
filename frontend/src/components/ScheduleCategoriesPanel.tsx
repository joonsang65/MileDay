import { useRef, useState, type FormEvent } from "react";
import type { Goal, Language } from "@/api/types";
import { getUserFacingErrorMessage } from "@/utils/errorMessages";
import { FloatingPanel } from "./FloatingPanel";

const fallbackColor = "#43765f";
const uncategorizedColor = "#6b7280";
const labels = {
  ko: { title: "일정 분류", done: "완료", list: "전체 일정 분류", uncategorized: "미분류",
    default: "고정 기본값", edit: "편집", name: "분류 이름", color: "색상",
    placeholder: "새 분류 이름", add: "분류 추가", save: "변경 저장", cancel: "편집 취소" },
  en: { title: "Schedule categories", done: "Done", list: "All schedule categories", uncategorized: "Uncategorized",
    default: "Default", edit: "Edit", name: "Category name", color: "Color",
    placeholder: "New category name", add: "Add category", save: "Save changes", cancel: "Cancel editing" },
};

export function ScheduleCategoriesPanel({ goals, language, onClose, onSave }: {
  goals: Goal[];
  language: Language;
  onClose: () => void;
  onSave: (details: Pick<Goal, "title" | "color">, id?: string) => Promise<void>;
}) {
  const text = labels[language];
  const nameInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<Goal>();
  const [name, setName] = useState("");
  const [color, setColor] = useState(fallbackColor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function edit(goal?: Goal) {
    setEditing(goal);
    setName(goal?.title ?? "");
    setColor(goal?.color ?? fallbackColor);
    setError("");
    nameInput.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const title = name.trim();
    if (!title) {
      nameInput.current?.focus();
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ title, color }, editing?.id);
      edit();
    } catch (error) {
      setError(getUserFacingErrorMessage(error, language));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FloatingPanel title={text.title} placement="center" className="widget-category-panel"
      closeButtonText={text.done} onClose={() => { if (!saving) onClose(); }}>
      <ul className="widget-category-list" aria-label={text.list}>
        <li>
          <span className="widget-category-name"><span style={{ background: uncategorizedColor }} aria-hidden="true" />{text.uncategorized}</span>
          <span className="widget-category-color">{uncategorizedColor}</span>
          <span className="widget-category-color">{text.default}</span>
        </li>
        {goals.map(goal => (
          <li key={goal.id}>
            <span className="widget-category-name"><span style={{ background: goal.color }} aria-hidden="true" />{goal.title}</span>
            <span className="widget-category-color">{goal.color}</span>
            <button type="button" className="category-dialog-button" disabled={saving}
              aria-label={language === "ko" ? `${goal.title} 편집` : `Edit ${goal.title}`}
              onClick={() => edit(goal)}>{text.edit}</button>
          </li>
        ))}
      </ul>
      <form className="widget-category-form" onSubmit={event => void save(event)}>
        <label>{text.name}<input ref={nameInput} required maxLength={Math.max(24, editing?.title.length ?? 0)}
          placeholder={text.placeholder} value={name} onChange={event => setName(event.target.value)} readOnly={saving} /></label>
        <label>{text.color}<input type="color" value={color} disabled={saving} onChange={event => setColor(event.target.value)} /></label>
        <button type="submit" className="category-dialog-button category-dialog-primary" disabled={saving}>{editing ? text.save : text.add}</button>
      </form>
      {editing ? (
        <button type="button" className="category-dialog-button widget-category-cancel" disabled={saving} onClick={() => edit()}>{text.cancel}</button>
      ) : null}
      {error ? <p role="alert" className="error-text">{error}</p> : null}
    </FloatingPanel>
  );
}
