export type Deduction = { label: string; points: number };

export type KpiRow = {
    userId: number;
    name: string | null;
    email: string | null;
    level: string;
    duties: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    lateMinutes: number;
    lateLeaves: number;
    suddenLeaves: number;
    streaks: number;
    notes: Record<'warning' | 'fatal' | 'behavior', number>;
    deductions: Deduction[];
    score: number;
    attention: boolean;
};

export type KpiSummary = {
    members: number;
    average: number | null;
    attention: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
};

export type KpiWeights = {
    base: number;
    late_tiers: { from: number; points: number }[];
    absent: number;
    late_leave: number;
    sudden_leave: number;
    leave_streak: number;
    leave_streak_points: number;
    warning: number;
    fatal: number;
    behavior: number;
    attention_below: number;
};

export type MonthNav = {
    month: string;
    label: string;
    previous: string;
    next: string;
};
