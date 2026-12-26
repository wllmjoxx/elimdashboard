import type { DraftRow, RosterDraft } from './types';

/** One team's month as its makers get it (/kelola/tim/…/jadwal). */
export type RosterData = {
    team: { id: number; name: string };
    roster: {
        month: string;
        label: string;
        previous: string;
        next: string;
        status: 'draft' | 'submitted' | 'published' | 'rejected';
        statusLabel: string;
        rejectionNote: string | null;
        approvals: {
            leader: { name: string | null } | null;
            coordinator: { name: string | null } | null;
        };
        can: {
            manage: boolean;
            submit: boolean;
            submitPublishes: boolean;
            approve: boolean;
            reject: boolean;
            withdraw?: boolean;
        };
        events: RosterEvent[];
        weeks: { key: string; label: string; sunday: string }[];
        people: PersonCount[];
    };
    positions: { id: number; name: string; defaultSlots: number }[];
    members: { userId: number; name: string; level: string; email?: string }[];
    settings: RosterRules & { services: Service[] };
    postsReady: boolean;
    draft: RosterDraft | null;
    warnings: string[];
};

/** How often one person serves this month. */
export type PersonCount = NonNullable<RosterDraft['people']>[number];

export type RosterEvent = {
    id: number;
    name: string;
    date: string;
    dateLabel: string;
    startsAt: string;
    rehearsalAt: string | null;
    arriveBy: string;
    notes: string | null;
    venue: string | null;
    rehearsalNotes: string | null;
    songs: string | null;
    regular: boolean;
    needs: {
        positionId: number;
        position: string;
        needed: number;
        people: { userId: number; name: string }[];
    }[];
};

export type RosterRules = {
    publish_when?: 'first' | 'first_week' | 'previous';
    publish_day: number;
    leave_deadline_days: number;
    sudden_leave_hours: number;
    arrive_minutes_before_service: number;
    arrive_minutes_before_rehearsal: number;
};

export type Service = {
    name: string;
    weekday: number;
    /** 0 every week, 1-4 only that week of the month, 5 the last one, 6 one date. */
    week?: number;
    date?: string | null;
    time: string;
    kind?: 'raya' | 'komisi';
    positions?: Record<string, number>;
};

export const postTotal = (service: Service) =>
    Object.values(service.positions ?? {}).reduce((sum, n) => sum + n, 0);

export const needsCheck = (row: DraftRow) =>
    row.error !== null || row.people.some((person) => person.status !== 'ok');

export const clock = (value: string) => value.replace(':', '.');

/** "Andrew (Raya 2, Komisi 1)": who already serves often this month. */
export function withCount(
    member: { userId: number; name: string },
    people: PersonCount[],
): string {
    const own = people.find((person) => person.userId === member.userId);

    return `${member.name} (Raya ${own?.raya.total ?? 0}, Komisi ${own?.komisi.total ?? 0})`;
}
