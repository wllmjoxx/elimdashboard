export type Person = {
    assignmentId: number;
    userId: number;
    name: string | null;
    status: 'assigned' | 'swapped' | 'excused';
    statusLabel: string;
    viaSwap: boolean;
};

export type Need = {
    positionId: number;
    position: string;
    needed: number;
    people: Person[];
};

export type EventRow = {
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
    /** Monday of the event's week, e.g. "2026-08-03". */
    week: string;
    weekday: string;
    /** Ibadah Raya; false = komisi or special. */
    regular: boolean;
    needs: Need[];
};

export type Week = { key: string; label: string; sunday: string };

export type PersonStats = {
    userId: number;
    name: string | null;
    /** Services per week, by the week's Monday. */
    weeks: Record<string, number>;
    total: number;
    raya: { total: number; weeks: Record<string, number> };
    komisi: { total: number; weeks: Record<string, number> };
    topPositions: { position: string; count: number }[];
};

export type LeaveRow = {
    id: number;
    name: string | null;
    team?: string | null;
    range: string;
    startsOn: string;
    endsOn: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    statusLabel: string;
    isLate: boolean;
    isSudden: boolean;
    reviewNote: string | null;
    reviewer?: string | null;
    reviewedAt?: string | null;
    sentAt: string | null;
};

export type SwapRow = {
    id: number;
    from: string | null;
    to: string | null;
    duty: string | null;
    exchange: string | null;
    message: string | null;
    status: 'pending' | 'accepted' | 'declined' | 'cancelled';
    statusLabel: string;
    warnings: string[];
    sentAt: string | null;
    respondedAt?: string | null;
};

export type TeamOption = {
    id: number;
    name: string;
    members: { userId: number; name: string }[];
    duties: { assignmentId: number; userId: number; label: string }[];
    /** "2027-01": izin there only on one's own duties. */
    publishedMonths: string[];
    myDuties: { date: string; label: string }[];
    /** By month, for the coming half year. */
    leaveDeadlines: Record<string, string>;
};

export type RosterData = {
    id: number;
    month: string;
    label: string;
    previous: string;
    next: string;
    status: 'draft' | 'submitted' | 'published' | 'rejected';
    statusLabel: string;
    publishOn: string;
    leaveDeadline: string;
    approvals: {
        leader: { name: string | null; at: string } | null;
        coordinator: { name: string | null; at: string } | null;
    };
    rejectionNote: string | null;
    can: {
        manage: boolean;
        submit: boolean;
        submitPublishes: boolean;
        approve: boolean;
        reject: boolean;
        withdraw: boolean;
    };
    events: EventRow[];
    weeks: Week[];
    people: PersonStats[];
    leaves: LeaveRow[];
};

export type PositionRow = {
    id: number;
    name: string;
    defaultSlots: number;
    sort: number;
};

export type Service = {
    name: string;
    weekday: number;
    /** 0 every week, 1-4 only that week of the month, 5 the last one, 6 one date. */
    week?: number;
    date?: string | null;
    time: string;
    kind?: 'raya' | 'komisi';
    /** Master posts: position id => people (0 = not at this service). */
    positions?: Record<string, number>;
};

export type Settings = {
    publish_when: 'first' | 'first_week' | 'previous';
    publish_day: number;
    leave_deadline_days: number;
    sudden_leave_hours: number;
    arrive_minutes_before_service: number;
    arrive_minutes_before_rehearsal: number;
    services: Service[];
};

export type DraftRow = {
    code: string;
    eventId: number;
    position: string;
    needed: number;
    people: {
        /** Email, or what stood in the sheet when nobody matches. */
        key: string;
        userId: number | null;
        name: string;
        status: 'ok' | 'warning' | 'clash' | 'error';
        message: string | null;
    }[];
    error: string | null;
};

export type Draft = {
    /** Counters of the draft as it is now. */
    people: PersonStats[];
    events: {
        id: number;
        name: string;
        date: string;
        dateLabel: string;
        startsAt: string;
        regular: boolean;
    }[];
    rows: DraftRow[];
    errors: number;
    /** People on two posts the same day. */
    clashes: number;
    empty: number;
    savedAt: string | null;
    savedBy: string | null;
};

export const weekdays = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
];

/** Paths of a team's schedule pages, with the month as ?bulan=. */
export const teamUrl = (team: number, path = '', month?: string) =>
    `/pelayanan/tim/${team}/jadwal${path}${month ? `?bulan=${month}` : ''}`;

export const dateLabel = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

/** Short date and time, e.g. "12 Des, 09.30". */
export const stamp = (value?: string | null) =>
    value
        ? new Date(value).toLocaleString('id-ID', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
          })
        : undefined;
