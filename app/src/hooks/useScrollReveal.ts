import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Attaches IntersectionObserver-driven GSAP animations to elements within a
 * scrollable container. Targets elements by data attributes:
 *   data-section-header  — fade + y reveal
 *   data-stagger-item    — staggered fade + y
 *   data-animate-bar     — scaleX from left
 *   data-count-up        — numeric count-up (reads data-target for end value)
 */
export function useScrollReveal(containerRef: React.RefObject<HTMLElement | null>) {
  const revealedSections = useRef(new Set<Element>());

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const sections = container.querySelectorAll('[data-reveal-section]');
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (revealedSections.current.has(entry.target)) continue;
          revealedSections.current.add(entry.target);

          const section = entry.target as HTMLElement;

          // Section headers
          const headers = section.querySelectorAll('[data-section-header]');
          if (headers.length > 0) {
            gsap.from(headers, {
              y: 20,
              opacity: 0,
              duration: 0.5,
              ease: 'power3.out',
            });
          }

          // Stagger items
          const items = section.querySelectorAll('[data-stagger-item]');
          if (items.length > 0) {
            gsap.from(items, {
              y: 16,
              opacity: 0,
              duration: 0.4,
              stagger: 0.04,
              ease: 'power3.out',
              delay: 0.15,
            });
          }

          // Animated bars
          const bars = section.querySelectorAll('[data-animate-bar]');
          if (bars.length > 0) {
            gsap.from(bars, {
              scaleX: 0,
              transformOrigin: 'left center',
              duration: 0.6,
              stagger: 0.03,
              ease: 'power3.out',
              delay: 0.2,
            });
          }

          // Count-up numbers
          const countEls = section.querySelectorAll('[data-count-up]');
          countEls.forEach((el) => {
            const target = Number((el as HTMLElement).dataset.target) || 0;
            const obj = { val: 0 };
            gsap.to(obj, {
              val: target,
              duration: 1.2,
              ease: 'power2.out',
              delay: 0.2,
              onUpdate() {
                el.textContent = Math.round(obj.val).toLocaleString();
              },
            });
          });
        }
      },
      {
        root: container,
        threshold: 0.15,
        rootMargin: '0px 0px -50px 0px',
      }
    );

    sections.forEach((s) => observer.observe(s));

    return () => {
      observer.disconnect();
      revealedSections.current.clear();
    };
  }, [containerRef]);
}
