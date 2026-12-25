/** "Rp 75.000" */
export const rupiah = (amount: number) =>
    `Rp ${amount.toLocaleString('id-ID')}`;

/** "14 Des 2026" */
export const day = (iso: string) =>
    new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

/** "14 Des, 09.30" */
export const moment = (iso: string) =>
    new Date(iso).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });

/** "Sisa 3 hari", or "Sudah lewat" once the date has passed. */
export const remaining = (iso: string) => {
    const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

    return days > 0 ? `Sisa ${days} hari` : 'Sudah lewat';
};
