import type { ScheduleGroup } from './types';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const WEEK = 7 * 24 * 60;
/** A service still counts as this one for a while after it began. */
const RUNS = 60;

export type NextService = { name: string; when: string };

/** The next service of the weekly schedule, in the church's time (WIB). */
export function nextService(
    groups: ScheduleGroup[],
    now = new Date(),
): NextService | null {
    const wib = new Date(now.getTime() + 7 * 3600_000);
    const today = wib.getUTCDay();
    const minute = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    let best: (NextService & { wait: number }) | null = null;

    for (const item of groups.flatMap((group) => group.items)) {
        const day = DAYS.indexOf(item.day);
        const time = /^(\d{1,2})[.:](\d{2})/.exec(item.time);

        if (day < 0 || !time) continue;

        const start = Number(time[1]) * 60 + Number(time[2]);
        let wait = (day - today) * 24 * 60 + start - minute;

        if (wait < -RUNS) wait += WEEK;
        if (best && best.wait <= wait) continue;

        const days = Math.floor((minute + wait) / (24 * 60));
        const label = days === 0 ? 'Hari ini' : days === 1 ? 'Besok' : item.day;
        best = { name: item.name, when: `${label}, ${item.time}`, wait };
    }

    return best && { name: best.name, when: best.when };
}
