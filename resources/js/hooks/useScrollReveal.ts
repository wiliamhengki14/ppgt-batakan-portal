import { DependencyList, useEffect } from 'react';

const REVEAL_SELECTOR = '.reveal-on-scroll, .reveal-from-left, .reveal-from-right';

/**
 * Mengaktifkan animasi reveal saat elemen masuk viewport atau halaman di-scroll.
 */
export function useScrollReveal(deps: DependencyList = []): void {
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                    } else {
                        entry.target.classList.remove('revealed');
                    }
                });
            },
            {
                threshold: 0.1,
                rootMargin: '0px 0px -30px 0px',
            },
        );

        const elements = document.querySelectorAll(REVEAL_SELECTOR);
        elements.forEach((el) => observer.observe(el));

        const timer = setTimeout(() => {
            elements.forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.top < window.innerHeight) {
                    el.classList.add('revealed');
                }
            });
        }, 50);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, deps);
}
