create table public.calendar_pins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references public.goals(id) on delete cascade,
  milestone_id uuid references public.milestones(id) on delete cascade,
  holiday_date date,
  holiday_title text,
  constraint calendar_pins_one_target
    check (num_nonnulls(goal_id, milestone_id, holiday_date) = 1),
  constraint calendar_pins_holiday_title
    check ((holiday_date is null) = (holiday_title is null)),
  unique (user_id, goal_id),
  unique (user_id, milestone_id),
  unique (user_id, holiday_date)
);

create index calendar_pins_goal_idx on public.calendar_pins(goal_id) where goal_id is not null;
create index calendar_pins_milestone_idx
  on public.calendar_pins(milestone_id) where milestone_id is not null;

create view public.calendar_pin_targets
with (security_invoker = true)
as
select
  pin.id,
  pin.user_id,
  case
    when pin.goal_id is not null then 'goal'
    when pin.milestone_id is not null then 'milestone'
    else 'holiday'
  end as kind,
  coalesce(goal.id, milestone.id) as target_id,
  coalesce(goal.deadline, milestone.scheduled_date, pin.holiday_date) as date,
  coalesce(goal.title, milestone.title, pin.holiday_title) as title,
  coalesce(goal.is_completed, milestone.is_completed, false) as is_completed
from public.calendar_pins as pin
left join public.goals as goal on goal.id = pin.goal_id and goal.user_id = pin.user_id
left join public.milestones as milestone
  on milestone.id = pin.milestone_id and milestone.user_id = pin.user_id
where goal.id is not null or milestone.id is not null or pin.holiday_date is not null;

alter table public.calendar_pins enable row level security;
revoke all on public.calendar_pins from public, anon, authenticated;
revoke all on public.calendar_pin_targets from public, anon, authenticated;
grant select, insert, update, delete on public.calendar_pins to service_role;
grant select on public.calendar_pin_targets to service_role;
