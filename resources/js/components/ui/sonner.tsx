import { useFlashToast } from '@/hooks/use-flash-toast';
import { useAppearance } from '@/hooks/use-appearance';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

function Toaster({ ...props }: ToasterProps) {
    const { appearance } = useAppearance();

    useFlashToast();

    return (
        <Sonner
            theme={appearance}
            className="toaster group"
            position="top-right"
            duration={5000}
            offset={{ top: 88, right: 20 }}
            mobileOffset={{ top: 16, left: 16, right: 16 }}
            {...props}
        />
    );
}

export { Toaster };
