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
    /** "Lupa absen" may be asked for. */
    canRequest: boolean;
    request: {
        status: 'pending' | 'approved' | 'rejected';
        arrivedAt: string;
        lateMinutes: number;
        reason: string;
        note: string | null;
    } | null;
    checkin: {
        time: string;
        lateMinutes: number;
        method: 'gps' | 'wifi' | 'manual';
        note: string | null;
    } | null;
};

export const statusClass: Record<AttendanceRow['status'], string> = {
    present: 'bg-foreground/10 text-foreground',
    late: 'bg-foreground/25 text-foreground',
    absent: 'bg-foreground text-background',
    excused: 'border border-foreground/15 text-muted-foreground',
    open: 'border border-foreground text-foreground',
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
    /** Routers' MAC addresses, one per line. */
    wifi_macs: string;
};
