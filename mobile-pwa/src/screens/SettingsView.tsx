import React from "react";

import { api } from "../api";
import { CalendarDialog } from "../components/CalendarDialog";
import { clearMonthCache } from "../month-cache";
import { disablePush, enablePush, isPushSupported } from "../push";
import type { NotificationSettings } from "../types";

export type CalendarTextSize = "standard" | "large" | "larger";

export function SettingsView({ frame, textSize, onSave, onClose, onLogout }: {
  frame: React.RefObject<HTMLElement>;
  textSize: CalendarTextSize;
  onSave: (size: CalendarTextSize) => void;
  onClose: () => void;
  onLogout: () => void;
}) {
  const [settings, setSettings] = React.useState<NotificationSettings | null>(null);
  const [message, setMessage] = React.useState("");
  const mutationId = React.useRef(0);
  const [draftSize, setDraftSize] = React.useState(textSize);
  const [draftTime, setDraftTime] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    void api.getNotificationSettings().then((data) => {
      if (!active) return;
      const normalized = normalizeNotificationSettings(data);
      setSettings(normalized);
      setDraftTime(normalized.notification_time);
    }).catch(() => {
      if (active) setMessage("알림 설정을 가져오지 못했습니다.");
    });
    return () => { active = false; };
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      if (settings && draftTime && draftTime !== settings.notification_time) {
        await api.updateNotificationSettings({ notification_time: draftTime });
      }
      onSave(draftSize);
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "알림 시간을 저장할 수 없습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function handleEnablePush() {
    if (!settings) {
      return;
    }
    const currentMutation = mutationId.current + 1;
    mutationId.current = currentMutation;
    const previous = settings;
    setMessage("");
    setSettings(normalizeNotificationSettings({ ...settings, enabled: true }));
    try {
      await enablePush();
      const next = await api.updateNotificationSettings({ enabled: true });
      if (mutationId.current === currentMutation) {
        setSettings(normalizeNotificationSettings(next));
        setMessage("알림이 설정되었습니다.");
      }
    } catch (error) {
      if (mutationId.current === currentMutation) {
        setSettings(previous);
        setMessage(error instanceof Error ? error.message : "알림을 설정할 수 없습니다.");
      }
    }
  }

  async function handleDisablePush() {
    if (!settings) {
      return;
    }
    const currentMutation = mutationId.current + 1;
    mutationId.current = currentMutation;
    const previous = settings;
    setMessage("");
    setSettings(normalizeNotificationSettings({ ...settings, enabled: false }));
    try {
      await disablePush();
      const next = await api.updateNotificationSettings({ enabled: false });
      if (mutationId.current === currentMutation) {
        setSettings(normalizeNotificationSettings(next));
        setMessage("알림이 해제되었습니다.");
      }
    } catch (error) {
      if (mutationId.current === currentMutation) {
        setSettings(previous);
        setMessage(error instanceof Error ? error.message : "알림을 해제할 수 없습니다.");
      }
    }
  }

  async function sendTestNotification() {
    setMessage("");
    try {
      const result = await api.sendTestPush();
      if (result.reason === "no_incomplete_milestones") {
        setMessage("오늘 예정된 미완료 마일스톤이 없습니다.");
      } else if (result.sent > 0) {
        setMessage("오늘 일정 알림을 푸시 서버에 전송했습니다. 휴대폰 알림 표시까지 잠시 걸릴 수 있습니다.");
      } else if (result.sent === 0) {
        setMessage("알림을 받을 기기가 없습니다. 이 기기에서 알림을 다시 설정해 주세요.");
      } else {
        setMessage("알림 전송 결과를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "테스트 알림을 보낼 수 없습니다.");
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      // Local logout still completes when the server is unreachable.
    } finally {
      clearMonthCache();
      onLogout();
    }
  }

  return (
    <CalendarDialog frame={frame} titleId="pwa-settings-title" onClose={() => { if (!saving) onClose(); }}>
      <form className="pwa-dialog-form" onSubmit={(event) => void save(event)}>
        <header className="pwa-dialog-header">
          <h2 id="pwa-settings-title">설정</h2>
          <button className="pwa-primary" type="submit" disabled={saving}>저장</button>
        </header>
        <label>글자 크기<select value={draftSize} onChange={(event) => {
          const size = event.target.value;
          if (size === "standard" || size === "large" || size === "larger") setDraftSize(size);
        }}>
          <option value="standard">기본</option>
          <option value="large">크게</option>
          <option value="larger">아주 크게</option>
        </select></label>
        <label>알림 시간<input type="time" value={draftTime} disabled={!settings} onChange={(event) => setDraftTime(event.target.value)} /></label>
        <details className="pwa-notification-options">
          <summary>알림 설정</summary>
          <label className="pwa-check-field">
            <input type="checkbox" checked={settings?.enabled ?? false} disabled={!settings || !isPushSupported()} onChange={(event) => {
              if (event.target.checked) void handleEnablePush();
              else void handleDisablePush();
            }} />
            오늘 일정 알림
          </label>
          <button className="pwa-secondary" type="button" onClick={() => void sendTestNotification()}>테스트 알림</button>
          {!isPushSupported() ? <p className="pwa-meta">이 디바이스에서는 Web Push 알림을 사용할 수 없습니다.</p> : null}
        </details>
        {message ? <p className="pwa-meta" role="status">{message}</p> : null}
        <button className="pwa-secondary pwa-logout" type="button" disabled={saving} onClick={() => void logout()}>로그아웃</button>
      </form>
    </CalendarDialog>
  );
}

function normalizeNotificationSettings(settings: NotificationSettings): NotificationSettings {
  return {
    ...settings,
    notification_time: settings.notification_time?.slice(0, 5) || "08:00",
    timezone: settings.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul",
  };
}
