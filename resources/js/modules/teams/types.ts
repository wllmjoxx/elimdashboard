export type Option = { value: string; label: string };

export type Portal = { key: string; title: string; description: string };

export type TeamSummary = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    division: string | null;
    position: string | null;
    memberCount: number;
    abilities: string[];
    pendingRoles: number;
};

export type TeamMemberRow = {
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
    /** Invited without an account yet: the invitation can be sent again. */
    canResend: boolean;
    /** Minutes until "Kirim ulang" is allowed again (0: now). */
    resendIn: number;
};

export type TeamRoleRow = {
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
};

export type TeamDetail = TeamSummary & {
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
};

export type EmailCheckResult = {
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
};

export const selectClass =
    'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

export const formatDate = (value: string | null) =>
    value
        ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          })
        : '-';
