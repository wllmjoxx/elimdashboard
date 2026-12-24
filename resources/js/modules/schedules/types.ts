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
    /** Regular service (Pagi, Sore…); false = komisi or special. */
    regular: boolean;
    needs: Need[];
};

export type Week = { key: string; label: string; sunday: string };

export type PersonStats = {
    userId: number;
    name: string | null;
    /** Services per week, by the week's Monday. */
    weeks: Record<string, number>;
    /** Per regular service name; others under "Komisi & lainnya". */
    services: Record<string, number>;
    total: number;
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
    services: { date: string; label: string }[];
    leaveDeadline: string;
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
    time: string;
    /** Master posts: position id => people (0 = not at this service). */
    positions?: Record<string, number>;
};

export type Settings = {
    publish_day: number;
    leave_deadline_days: number;
    sudden_leave_hours: number;
    arrive_minutes_before_service: number;
    arrive_minutes_before_rehearsal: number;
    services: Service[];
};

export type PreviewRow = {
    line: number;
    code: string;
    event: string | null;
    position: string | null;
    needed?: number | null;
    people: {
        email: string;
        name: string | null;
        status: 'ok' | 'warning' | 'error';
        message: string | null;
    }[];
    errors: string[];
    warnings: string[];
};

export type Preview = {
    token: string;
    rows: PreviewRow[];
    errors: number;
    warnings: number;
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
