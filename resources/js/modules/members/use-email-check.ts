import { useEffect, useState } from 'react';

export type EmailAnswer = {
    state: 'checking' | 'exists' | 'missing' | 'unknown';
    message: string;
};

const looksWhole = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

/** Asks the server, shortly after typing stops, whether a mailbox exists. */
export function useEmailCheck(email: string): EmailAnswer | null {
    const [answer, setAnswer] = useState<EmailAnswer | null>(null);
    const address = email.trim();

    useEffect(() => {
        setAnswer(null);

        if (!looksWhole(address)) {
            return;
        }

        const request = new AbortController();
        const timer = window.setTimeout(async () => {
            setAnswer({ state: 'checking', message: 'Memeriksa email…' });

            try {
                const token = /(?:^|; )XSRF-TOKEN=([^;]+)/.exec(
                    document.cookie,
                )?.[1];
                const response = await fetch(
                    '/admin/members/undang/cek-email',
                    {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            Accept: 'application/json',
                            'Content-Type': 'application/json',
                            'X-XSRF-TOKEN': token
                                ? decodeURIComponent(token)
                                : '',
                        },
                        body: JSON.stringify({ email: address }),
                        signal: request.signal,
                    },
                );

                setAnswer(
                    response.ok
                        ? ((await response.json()) as EmailAnswer)
                        : null,
                );
            } catch {
                // Not being able to ask must not stop the invitation.
                if (!request.signal.aborted) {
                    setAnswer(null);
                }
            }
        }, 700);

        return () => {
            window.clearTimeout(timer);
            request.abort();
        };
    }, [address]);

    return answer;
}
