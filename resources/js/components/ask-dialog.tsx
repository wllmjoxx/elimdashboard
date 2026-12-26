import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { reply, useQuestion } from '@/lib/ask';

/** Shows what ask() asks; once for the whole site (app.tsx). */
export function AskDialog() {
    const question = useQuestion();
    // Kept while the dialog fades out.
    const [shown, setShown] = useState(question);

    if (question && question !== shown) {
        setShown(question);
    }

    // "Hapus bidang A? Timnya tetap ada.": the question, then what it does.
    const end = (shown?.text.indexOf('? ') ?? -1) + 1;
    const title = end > 0 ? shown?.text.slice(0, end) : shown?.text;
    const detail = end > 0 ? shown?.text.slice(end + 1) : null;

    return (
        <Dialog
            open={!!question}
            onOpenChange={(open) => !open && reply(false)}
        >
            <DialogContent role="alertdialog" className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="pr-8 text-left leading-snug text-pretty">
                        {title}
                    </DialogTitle>
                    <DialogDescription
                        className={detail ? 'text-left' : 'sr-only'}
                    >
                        {detail ?? 'Pilih lanjut atau batal.'}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="outline" onClick={() => reply(false)}>
                        Batal
                    </Button>
                    <Button
                        variant={shown?.danger ? 'destructive' : 'default'}
                        onClick={() => reply(true)}
                    >
                        {shown?.label}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
