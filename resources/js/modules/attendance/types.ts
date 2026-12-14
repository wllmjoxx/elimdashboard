export type AttendanceRow = {
    assignmentId: number;
    eventId: number;
    name: string | null;
    team: string | null;
    event: string;
    dateLabel: string;
    startsAt: string;
    arriveBy: string;
    opensAt: string;
    position: string;
    status: 'excused' | 'present' | 'late' | 'absent' | 'open' | 'upcoming';
    statusLabel: string;
    confirmed: boolean;
    canConfirm: boolean;
    canCheckIn: boolean;
    checkin: {
        time: string;
        lateMinutes: number;
        method: 'gps' | 'wifi' | 'manual';
        note: string | null;
    } | null;
};

export const statusClass: Record<AttendanceRow['status'], string> = {
    present: 'bg-green-600/15 text-green-700 dark:text-green-400',
    late: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    absent: 'bg-destructive/15 text-destructive',
    excused: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
    open: 'bg-flame/15 text-flame-strong',
    upcoming: 'bg-muted text-muted-foreground',
};

export type Site = {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    radius_m: number;
    max_accuracy_m: number;
    wifi_ips: string;
};
