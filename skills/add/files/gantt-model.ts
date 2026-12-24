"use client";

/** A project's schedule in working days: what follows what, what moves with what, and what can't slip. No React, no DOM. */
import { formatDay, parseDay, weekdayOf } from "./schedule-dates";

export interface GanttLink {
  /** The task that has to finish first. */
  id: string;
  /** Working days to wait after it. */
  lag?: number;
}

export interface GanttTask {
  /** Unique among the tasks. */
  id: string;
  /** What it says beside the bar. */
  name: string;
  /** The day it starts, ISO "2027-01-04". A day off counts as the next working day. */
  start: string;
  /** Working days it takes. A milestone takes none. */
  days?: number;
  /** A point in the plan rather than work: it happens on its start day. */
  milestone?: boolean;
  /** How much is done, 0 to 1. */
  progress?: number;
  /** The id of its group. */
  group?: string;
  /** Who does it, shown under the name. */
  owner?: string;
  /** What has to finish before it can start. */
  after?: (string | GanttLink)[];
}

/* ------------------------------------------------------------ working days --------------------------------------- */

export interface WorkCalendar {
  isWorkday: (day: number) => boolean;
  /** The number of the first working day on or after a day. */
  indexOf: (day: number) => number;
  /** The day of a working-day number. */
  dayAt: (index: number) => number;
}

/** Numbers the working days around a day, so that adding one to a number skips weekends and holidays. */
export function workCalendar(around: number, workdays: number[] = [1, 2, 3, 4, 5], holidays: string[] = []): WorkCalendar {
  const off = new Set(holidays.map(parseDay));
  const week = workdays.length ? new Set(workdays) : new Set([0, 1, 2, 3, 4, 5, 6]);
  const isWorkday = (day: number) => week.has(weekdayOf(day)) && !off.has(day);
  const forward: number[] = [], back: number[] = [];
  const extend = (list: number[], step: 1 | -1) => {
    let day = list.at(-1) ?? (step === 1 ? around - 1 : around);
    do day += step;
    while (!isWorkday(day));
    list.push(day);
  };
  return {
    isWorkday,
    dayAt: (index) => {
      const list = index >= 0 ? forward : back, at = index >= 0 ? index : -index - 1;
      while (list.length <= at) extend(list, index >= 0 ? 1 : -1);
      return list[at]!;
    },
    indexOf: (day) => {
      if (day >= around) {
        while ((forward.at(-1) ?? -Infinity) < day) extend(forward, 1);
        return forward.findIndex((d) => d >= day);
      }
      while ((back.at(-1) ?? Infinity) >= day) extend(back, -1);
      // The first of the days before `around` that is still on or after `day`.
      return 0 - back.findIndex((d) => d < day);
    },
  };
}

/* ------------------------------------------------------------ the plan ------------------------------------------- */

/** A task in working-day numbers. It takes up `start` up to `end`; a milestone takes up its own day. */
export interface PlanTask {
  task: GanttTask;
  start: number;
  end: number;
  after: { id: string; lag: number }[];
}

export interface Plan {
  /** In an order where everything comes after what it depends on. */
  order: string[];
  tasks: Map<string, PlanTask>;
  /** Links left out because they would close a loop or point at nothing, as "from > to". */
  dropped: string[];
}

const lengthOf = (t: GanttTask) => (t.milestone ? 1 : Math.max(1, Math.round(t.days ?? 1)));

export function buildPlan(tasks: GanttTask[], work: WorkCalendar): Plan {
  const known = new Map(tasks.map((t) => [t.id, t]));
  const dropped: string[] = [];
  const out = new Map<string, PlanTask>();
  const order: string[] = [];
  const state = new Map<string, "open" | "done">();
  const visit = (t: GanttTask) => {
    state.set(t.id, "open");
    const links: { id: string; lag: number }[] = [];
    for (const raw of t.after ?? []) {
      const link = typeof raw === "string" ? { id: raw, lag: 0 } : { id: raw.id, lag: raw.lag ?? 0 };
      const from = known.get(link.id);
      if (!from || state.get(link.id) === "open") {
        dropped.push(`${link.id} > ${t.id}`);
        continue;
      }
      if (!state.has(link.id)) visit(from);
      links.push(link);
    }
    const day = parseDay(t.start), start = day === null ? 0 : work.indexOf(day);
    out.set(t.id, { task: t, start, end: start + lengthOf(t), after: links });
    state.set(t.id, "done");
    order.push(t.id);
  };
  for (const t of tasks) if (!state.has(t.id)) visit(t);
  return { order, tasks: out, dropped };
}

/**
 * The first working day the links allow. Work starts the day after what it waits for; a milestone may fall on that
 * task's last day, as "design approved" does.
 */
export function earliest(plan: Plan, id: string, at: Map<string, PlanTask> = plan.tasks): number {
  const t = at.get(id)!;
  return t.after.reduce((max, l) => Math.max(max, at.get(l.id)!.end + l.lag - (t.task.milestone ? 1 : 0)), -Infinity);
}

/** The working day after the project's last. */
export const planEnd = (tasks: Map<string, PlanTask>): number => Math.max(...[...tasks.values()].map((t) => t.end));

/** Everything that waits for a task, near or far. */
export function dependents(plan: Plan, id: string): Set<string> {
  const out = new Set<string>();
  for (const other of plan.order) if (plan.tasks.get(other)!.after.some((l) => l.id === id || out.has(l.id))) out.add(other);
  return out;
}

export interface PlanChange {
  tasks: Map<string, PlanTask>;
  /** Tasks other than the one in hand that end up on other days. */
  moved: string[];
  /** Working days the project's end moves: later is positive. */
  slip: number;
  /** The task that keeps the one in hand from starting any earlier. */
  heldBy: string | null;
}

/**
 * The plan with one task on other days. What follows directly on it moves with it, both ways; a gap in the plan is
 * slack, so it is used up before anything behind it has to move. Nothing starts before what it waits for is done.
 */
export function changeTask(plan: Plan, id: string, to: { start?: number; days?: number }): PlanChange {
  const next = new Map(plan.tasks);
  const own = plan.tasks.get(id)!;
  const floor = earliest(plan, id);
  const wanted = to.start ?? own.start;
  // A plan that already breaks its own links is not made to jump: it may stay where it is.
  const start = Math.max(wanted, Math.min(floor, own.start));
  const length = own.task.milestone ? 1 : Math.max(1, to.days ?? own.end - own.start);
  next.set(id, { ...own, start, end: start + length });
  const behind = dependents(plan, id);
  const moved: string[] = [];
  for (const other of plan.order) {
    if (!behind.has(other)) continue;
    const t = plan.tasks.get(other)!;
    const was = earliest(plan, other), now = earliest(plan, other, next);
    const at = t.start <= was ? t.start + now - was : Math.max(t.start, now);
    if (at !== t.start) {
      next.set(other, { ...t, start: at, end: at + t.end - t.start });
      moved.push(other);
    }
  }
  const heldBy = wanted < start ? (own.after.find((l) => plan.tasks.get(l.id)!.end + l.lag - (own.task.milestone ? 1 : 0) === floor)?.id ?? null) : null;
  return { tasks: next, moved, slip: planEnd(next) - planEnd(plan.tasks), heldBy };
}

/** Working days each task can slip before the project ends later. The ones with none are the critical path. */
export function slack(plan: Plan, tasks: Map<string, PlanTask> = plan.tasks): Map<string, number> {
  const end = planEnd(tasks);
  const out = new Map<string, number>();
  for (const id of [...plan.order].reverse()) {
    const t = tasks.get(id)!;
    let room = end - t.end;
    for (const other of tasks.values()) {
      for (const l of other.after) {
        if (l.id !== id) continue;
        const gap = other.start - (t.end + l.lag - (other.task.milestone ? 1 : 0));
        room = Math.min(room, Math.max(0, gap) + out.get(other.task.id)!);
      }
    }
    out.set(id, room);
  }
  return out;
}

/** The tasks as the app keeps them, with the plan's dates written back. Tasks that did not change stay the same objects. */
export function writePlan(tasks: GanttTask[], plan: Map<string, PlanTask>, work: WorkCalendar): GanttTask[] {
  return tasks.map((t) => {
    const p = plan.get(t.id);
    if (!p) return t;
    const day = parseDay(t.start), start = formatDay(work.dayAt(p.start)), days = p.end - p.start;
    const same = day !== null && work.indexOf(day) === p.start && days === lengthOf(t);
    return same ? t : { ...t, start, ...(t.milestone ? {} : { days }) };
  });
}

/* ------------------------------------------------------------ dependency lines ----------------------------------- */

export interface LinkEnds {
  /** Where the first task's bar ends and the waiting one's starts, along the reading direction, and their rows' middles. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * A line from the end of one bar to the start of another in right angles with rounded corners: straight down where
 * there is room between them, and around through the gap between rows (`rowHalf` from a row's middle) where there is not.
 */
export function linkPath({ x1, y1, x2, y2 }: LinkEnds, rowHalf: number, radius: number, stub = 8): string {
  const down = y2 >= y1 ? 1 : -1;
  const points: [number, number][] =
    x2 - x1 >= stub * 2
      ? [[x1, y1], [x2 - stub, y1], [x2 - stub, y2], [x2, y2]]
      : [[x1, y1], [x1 + stub, y1], [x1 + stub, y1 + down * rowHalf], [x2 - stub, y1 + down * rowHalf], [x2 - stub, y2], [x2, y2]];
  return rounded(points, radius);
}

/** The usual line, from a finished bar's end across and down onto the waiting one: `x` is where it lands and `y2` that bar's edge. */
export const dropPath = (x1: number, y1: number, x: number, y2: number, radius: number): string => rounded(x - x1 < 0.5 ? [[x, y1], [x, y2]] : [[x1, y1], [x, y1], [x, y2]], radius);

function rounded(points: [number, number][], radius: number): string {
  let d = `M${points[0]![0]} ${points[0]![1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1]!, [x, y] = points[i]!, [nx, ny] = points[i + 1]!;
    const a = Math.hypot(x - px, y - py), b = Math.hypot(nx - x, ny - y), r = Math.min(radius, a / 2, b / 2);
    if (r < 0.5) d += `L${x} ${y}`;
    else d += `L${x - ((x - px) / a) * r} ${y - ((y - py) / a) * r}Q${x} ${y} ${x + ((nx - x) / b) * r} ${y + ((ny - y) / b) * r}`;
  }
  const [ex, ey] = points.at(-1)!;
  return `${d}L${ex} ${ey}`;
}
