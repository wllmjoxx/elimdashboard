// Shapes returned by /api/v1 (app/Modules/Mobile on the server).

export interface Paginated<T> {
    data: T[];
    meta: { currentPage: number; lastPage: number; total: number };
}

export interface Option {
    value: string;
    label: string;
}

export interface AppConfig {
    app: {
        minVersion: string;
        latestVersion: string;
        storeUrls: { android: string | null; ios: string | null };
    };
    webUrl: string;
    features: Record<
        | 'devotionals'
        | 'events'
        | 'announcements'
        | 'gallery'
        | 'testimonies'
        | 'prayer'
        | 'members',
        boolean
    >;
    captchaSiteKey: string | null;
    logoUrl: string | null;
    /** Mostly white: seen on dark only. */
    logoIsLight?: boolean;
    /** The same logo made to be seen on a light and on a dark page. */
    logoThemed?: { light: string | null; dark: string | null };
    /** The church set up "Masuk dengan Google". */
    googleSignIn?: boolean;
    churches: { id: number; name: string }[];
    defaultChurchId: number | null;
    prayer: { categories: Option[]; weeklyLimit: number };
    testimonies: { categories: Option[] };
}

export interface User {
    id: number;
    name: string;
    email: string;
    church: { id: number; name: string } | null;
    roles: { name: string; label: string }[];
    isStaff: boolean;
    can: {
        viewPrayers: boolean;
        markPrayers: boolean;
        approveMembers: boolean;
        manageDevotionals: boolean;
        manageEvents: boolean;
        manageAnnouncements: boolean;
        moderateTestimonies: boolean;
        manageGallery: boolean;
        manageMembers: boolean;
        managePrayers: boolean;
        manageTeams: boolean;
        manageSites: boolean;
        viewCore: boolean;
        manageLanding: boolean;
    };
}

export type LoginResult =
    | { two_factor: true; challenge: string }
    | { two_factor: false; token: string; user: User };

export interface Devotional {
    id: number;
    title: string;
    slug: string;
    reference: string;
    verse: string | null;
    excerpt: string;
    date: string;
    dateLabel: string;
    url: string;
    body?: string;
}

export interface ChurchEvent {
    id: number;
    title: string;
    slug: string;
    summary: string | null;
    location: string | null;
    /** Place and platform in one line. */
    placeLabel: string | null;
    /** "Zoom", "Google Meet"…; null when not online. */
    platform: string | null;
    /** Sends people on to the meeting; null when over or not online. */
    joinUrl: string | null;
    startsAt: string;
    endsAt: string | null;
    dateLabel: string;
    timeLabel: string;
    state: 'ongoing' | 'upcoming' | 'past';
    stateLabel: string;
    imageUrl: string | null;
    registrationUrl: string | null;
    url: string;
    body?: string | null;
}

export interface Announcement {
    id: number;
    title: string;
    slug: string;
    excerpt: string;
    isPinned: boolean;
    date: string;
    dateLabel: string;
    url: string;
    body?: string;
}

export interface Testimony {
    id: number;
    title: string;
    body: string;
    excerpt: string;
    category: string;
    name: string;
}

export interface ScheduleGroup {
    category: string;
    label: string;
    items: {
        id: number;
        name: string;
        day: string;
        time: string;
        location: string | null;
    }[];
}

export interface Home {
    /** Branch logo set by Admin; null = none uploaded. */
    logoUrl?: string | null;
    /** Picture behind the next service; missing on an older server. */
    coverUrl?: string | null;
    live: {
        is_live: boolean;
        title: string | null;
        url: string | null;
        embed_url: string | null;
        /** Width / height of the video; null when unknown (16:9). */
        aspect?: number | null;
        /** A scheduled (pre-live) broadcast, shown with a countdown. */
        upcoming?: {
            title: string | null;
            url: string;
            starts_at: string;
            thumbnail: string | null;
        } | null;
    };
    hero: {
        headline: string | null;
        subheadline: string | null;
        slides: {
            eyebrow?: string;
            title?: string;
            text?: string;
            verse?: string;
            reference?: string;
        }[];
    };
    devotional: Devotional | null;
    events: ChurchEvent[];
    announcements: Announcement[];
    schedule: ScheduleGroup[];
    testimonies: Testimony[];
    contact: {
        title?: string;
        address?: string;
        whatsapp?: string;
        hours?: string;
        maps_query?: string;
    } | null;
}

export interface Album {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    eventDateLabel: string | null;
    coverUrl: string | null;
    photoCount: number | null;
}

export interface Photo {
    id: number | string;
    url: string;
    thumbnailUrl: string;
    caption: string | null;
    width: number | null;
    height: number | null;
}

export interface Profile {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    church: string | null;
    nickname: string | null;
    photoUrl: string | null;
    birthDate: string | null;
    gender: string | null;
    address: string | null;
    membershipLabel: string;
    baptized: boolean;
    privacy: { show_birthday: boolean; show_phone: boolean };
    deletionRequestedAt: string | null;
}

export interface PrayerHistoryItem {
    id: number;
    body: string;
    category: string;
    status: string;
    statusLabel: string;
    sentAt: string;
}

// Tim Pelayan (Pelayanan portal)

export interface Portal {
    key: 'jemaat' | 'pelayanan' | 'staf';
    title: string;
    description: string;
}

export interface TeamSummary {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    division: string | null;
    position: string | null;
    memberCount: number;
    abilities: string[];
    pendingRoles: number;
}

export interface ServiceHome {
    portals: Portal[];
    teams: TeamSummary[];
    pendingRoles: number;
    invited: number;
}

export interface TeamMemberRow {
    id: number;
    userId: number | null;
    name: string | null;
    email: string;
    phone: string | null;
    level: string;
    levelLabel: string;
    role: { id: number; name: string; approved: boolean } | null;
    status: 'invited' | 'active' | 'left';
    statusLabel: string;
    joinedAt: string | null;
    tenure: string | null;
    canManage: boolean;
    canResend: boolean;
    resendIn: number;
}

export interface TeamRoleRow {
    id: number;
    name: string;
    description: string | null;
    abilities: string[];
    abilityLabels: string[];
    status: 'pending' | 'approved' | 'rejected';
    statusLabel: string;
    createdBy: string | null;
    reviewNote: string | null;
    holders: number;
    canReview: boolean;
    canEdit: boolean;
}

export interface TeamDetail extends TeamSummary {
    head: string | null;
    members: TeamMemberRow[];
    roles: TeamRoleRow[];
    officerAbilities: string[];
    can: {
        members: boolean;
        roles: boolean;
        approveRoles: boolean;
        officerAccess: boolean;
    };
    levels: Option[];
    abilityOptions: Option[];
    allAbilities: Option[];
}

export interface EmailCheckResult {
    email: string;
    status:
        | 'ready'
        | 'pending'
        | 'unregistered'
        | 'already'
        | 'blocked'
        | 'invalid';
    name: string | null;
    message: string;
    canAdd: boolean;
    warning: boolean;
}

export interface Servant {
    name: string;
    email: string;
    phone: string | null;
    church: string | null;
    nickname: string | null;
    birthDate: string | null;
    gender: string | null;
    address: string | null;
    membership: string | null;
    baptized: boolean;
    servingSince: string | null;
    teams: {
        id: number;
        name: string;
        division: string | null;
        level: string;
        role: string | null;
        joinedAt: string | null;
        tenure: string | null;
    }[];
    headOf: string[];
}

export interface InboxItem {
    id: string;
    title: string;
    body: string;
    screen: string | null;
    read: boolean;
    createdAt: string | null;
}

// Jadwal Pelayanan

export interface Duty {
    assignmentId: number;
    teamId: number;
    team: string;
    event: string;
    dateLabel: string;
    startsAt: string;
    arriveBy: string;
    rehearsalAt: string | null;
    position: string;
    /** Details of special services (Natal…); null for regular ones. */
    venue?: string | null;
    rehearsalNotes?: string | null;
    songs?: string | null;
    notes?: string | null;
    status: 'assigned' | 'excused';
    statusLabel: string;
    viaSwap: boolean;
    canSwap: boolean;
    /** Teammates who are free that day. */
    candidates?: { userId: number; name: string }[];
    /** "2027-01-01" */
    date?: string;
}

export interface SwapRow {
    id: number;
    from: string | null;
    to: string | null;
    duty: string | null;
    exchange: string | null;
    message: string | null;
    status: string;
    statusLabel: string;
    warnings: string[];
}

export interface LeaveRow {
    id: number;
    name: string | null;
    team?: string | null;
    range: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    statusLabel: string;
    isLate: boolean;
    isSudden: boolean;
    reviewNote: string | null;
}

export interface MySchedule {
    duties: Duty[];
    incoming: SwapRow[];
    outgoing: SwapRow[];
    leaves: LeaveRow[];
    teams: {
        id: number;
        name: string;
        members: { userId: number; name: string }[];
        duties: { assignmentId: number; userId: number; label: string }[];
        /** "2027-01": izin there only on one's own duties. */
        publishedMonths?: string[];
        myDuties?: { date: string; label: string }[];
        /** By month, for the coming half year. */
        leaveDeadlines?: Record<string, string>;
    }[];
}

export interface RosterView {
    team: { id: number; name: string };
    roster: {
        month: string;
        label: string;
        previous: string;
        next: string;
        status: 'draft' | 'submitted' | 'published' | 'rejected';
        statusLabel: string;
        approvals: {
            leader: { name: string | null } | null;
            coordinator: { name: string | null } | null;
        };
        rejectionNote: string | null;
        can: { approve: boolean; reject: boolean };
        events: {
            id: number;
            name: string;
            dateLabel: string;
            startsAt: string;
            arriveBy: string;
            needs: {
                positionId: number;
                position: string;
                needed: number;
                people: {
                    assignmentId: number;
                    name: string | null;
                    status: string;
                    statusLabel: string;
                }[];
            }[];
        }[];
    };
}

type Check = { ok: boolean; message: string };

/** What the server thinks of a check-in before it is sent. */
export interface CheckInCheck {
    canCheckIn: boolean;
    schedule: Check;
    location: Check;
    wifi: Check;
}

export interface AttendanceDuty {
    assignmentId: number;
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
    canRequest?: boolean;
    request?: {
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
    } | null;
}

export interface KpiDeduction {
    label: string;
    points: number;
}

export interface KpiSummary {
    members: number;
    average: number | null;
    attention: number;
    late: number;
    absent: number;
}

export interface LeaderDashboardData {
    month: string;
    label: string;
    previous: string;
    next: string;
    teams: {
        id: number;
        name: string;
        summary: KpiSummary;
        attention: {
            name: string | null;
            score: number;
            deductions: KpiDeduction[];
        }[];
        swaps: {
            id: number;
            from: string | null;
            to: string | null;
            duty: string | null;
            when: string | null;
        }[];
        pendingLeaves: number;
    }[];
}

export interface TeamKpiData {
    team: { id: number; name: string };
    month: string;
    label: string;
    previous: string;
    next: string;
    weights: { base: number; attention_below: number };
    summary: KpiSummary;
    rows: {
        userId: number;
        name: string | null;
        email?: string | null;
        level: string;
        duties: number;
        present: number;
        late: number;
        absent: number;
        excused: number;
        deductions: KpiDeduction[];
        score: number;
        attention: boolean;
    }[];
}

/** One post in the draft of a team's month. */
export interface DraftRow {
    code: string;
    eventId: number;
    position: string;
    needed: number;
    people: {
        /** Email, or what stood in the sheet when nobody matches. */
        key: string;
        name: string;
        status: 'ok' | 'warning' | 'clash' | 'error';
        message: string | null;
    }[];
    error: string | null;
}

export interface RosterDraft {
    people: {
        userId: number;
        name: string | null;
        total: number;
        raya: { total: number; weeks: Record<string, number> };
        komisi: { total: number; weeks: Record<string, number> };
        topPositions: { position: string; count: number }[];
    }[];
    events: {
        id: number;
        name: string;
        dateLabel: string;
        startsAt: string;
    }[];
    rows: DraftRow[];
    errors: number;
    clashes: number;
    empty: number;
    savedAt: string | null;
    savedBy: string | null;
}
