import type { CalendarMilestoneSummary, Goal as CalendarGoal } from "../../shared/calendar-month.generated";

export type { CalendarMonthData } from "../../shared/calendar-month.generated";

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  token_type: "bearer";
  user: {
    id: string;
    email: string;
  };
};

export type Goal = CalendarGoal;

export type Milestone = CalendarMilestoneSummary;

export type CalendarDateData = {
  date: string;
  is_today: boolean;
  goal_count: number;
  milestone_count: number;
  completed_milestone_count: number;
  goals: Goal[];
  milestones: Milestone[];
};

export type PinTarget =
  | { kind: "goal" | "milestone"; target_id: string; date: string }
  | { kind: "holiday"; date: string };

export type Pin = {
  id: string;
  kind: PinTarget["kind"];
  target_id: string | null;
  date: string;
  title: string;
};

export type ScheduleGoalInput = Pick<Goal, "title" | "deadline" | "color">;
export type ScheduleMilestoneInput = Pick<Milestone, "title" | "scheduled_date" | "color">;

export type ScheduleDraft = {
  goal: Pick<Goal, "title" | "deadline">;
  milestones: {
    client_id: string;
    title: string;
    scheduled_date: string;
    selected: boolean;
  }[];
  validation: { is_valid: boolean; failure_codes: string[]; warnings: string[] };
};

export type NotificationSettings = {
  user_id: string;
  enabled: boolean;
  notification_time: string;
  timezone: string;
};

export type PushConfig = {
  vapid_public_key: string | null;
  configured: boolean;
};
