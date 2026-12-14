export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    return (
        <header className={variant === 'small' ? '' : 'mb-6 space-y-1'}>
            <h2
                className={
                    variant === 'small'
                        ? 'mb-0.5 text-base font-semibold tracking-tight'
                        : 'text-[1.375rem] leading-tight font-semibold tracking-tight'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="max-w-3xl text-sm text-muted-foreground">
                    {description}
                </p>
            )}
        </header>
    );
}
