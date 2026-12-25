/** Props of Lisensi Cabang (BranchesController). */
export type License = {
    id: number;
    pc: string;
    pic: string | null;
    picId: number;
    expiresAt: string | null;
    lastSeenAt: string | null;
    canRenew: boolean;
    canChangePic: boolean;
    canRevoke: boolean;
};

export type Branch = {
    id: number;
    name: string;
    address: string | null;
    status:
        | 'license_pending'
        | 'active'
        | 'expired'
        | 'free'
        | 'branch_pending'
        | 'unregistered';
    license: License | null;
};

export type Waiting = {
    action: 'branch' | 'license' | 'level';
    id: number;
    title: string;
    detail: string;
    requester: string | null;
    own: boolean;
    waitsFor: string | null;
    canDecide: boolean;
    createdAt: string;
};

export type Level = 'approver' | 'requester';

export type StaffMember = {
    id: number;
    name: string;
    level: Level;
    levelLabel: string;
    picFor: number;
    waiting: boolean;
};

export type HistoryItem = {
    id: number;
    at: string;
    actor: string;
    action: string;
    about: string;
    reason: string | null;
};

export type Person = { id: number; name: string };

/** A step that needs a code from the approver's email. */
export type Confirmation = {
    action: Waiting['action'] | 'renew' | 'pic';
    id: number;
    title: string;
    detail: string;
    submitLabel: string;
    /** Current PIC, when another one is being chosen. */
    picId?: number;
};
