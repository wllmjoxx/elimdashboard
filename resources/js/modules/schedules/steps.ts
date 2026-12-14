import type { Step } from '@/modules/schedules/progress';
import type { LeaveRow, SwapRow } from '@/modules/schedules/types';
import { stamp } from '@/modules/schedules/types';

/** Progress of an izin: sent, reviewed by a leader, then the outcome. */
export function leaveSteps(leave: LeaveRow): Step[] {
    const sent: Step = {
        label: 'Diajukan',
        state: 'done',
        note: stamp(leave.sentAt),
    };

    switch (leave.status) {
        case 'pending':
            return [
                sent,
                {
                    label: 'Menunggu persetujuan',
                    state: 'current',
                    note: 'Ketua / Koordinator',
                },
                { label: 'Disetujui', state: 'todo' },
            ];
        case 'approved':
            return [
                sent,
                {
                    label: 'Diperiksa',
                    state: 'done',
                    note: leave.reviewer ?? undefined,
                },
                {
                    label: 'Disetujui',
                    state: 'done',
                    note: stamp(leave.reviewedAt),
                },
            ];
        case 'rejected':
            return [
                sent,
                {
                    label: 'Diperiksa',
                    state: 'done',
                    note: leave.reviewer ?? undefined,
                },
                {
                    label: 'Ditolak',
                    state: 'failed',
                    note: stamp(leave.reviewedAt),
                },
            ];
        default:
            return [sent, { label: 'Dibatalkan', state: 'failed' }];
    }
}

/** Progress of a tukar jadwal: asked, answered by the colleague, swapped. */
export function swapSteps(swap: SwapRow, mine: boolean): Step[] {
    const who = (mine ? swap.to : 'Anda') ?? undefined;
    const asked: Step = {
        label: 'Diminta',
        state: 'done',
        note: stamp(swap.sentAt),
    };

    switch (swap.status) {
        case 'pending':
            return [
                asked,
                { label: 'Menunggu jawaban', state: 'current', note: who },
                { label: 'Jadwal ditukar', state: 'todo' },
            ];
        case 'accepted':
            return [
                asked,
                { label: 'Diterima', state: 'done', note: who },
                {
                    label: 'Jadwal ditukar',
                    state: 'done',
                    note: stamp(swap.respondedAt),
                },
            ];
        case 'declined':
            return [asked, { label: 'Ditolak', state: 'failed', note: who }];
        default:
            return [asked, { label: 'Dibatalkan', state: 'failed' }];
    }
}
