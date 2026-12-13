import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

export function scrollToPdfxSection(sectionId: string, offsetPx = 84) {
  if (typeof window === 'undefined') return;
  if (sectionId === 'top') {
    const smoother = ScrollSmoother.get();
    if (smoother) {
      smoother.scrollTo(0, true);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }

  const el = document.getElementById(sectionId);
  if (!el) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const runScroll = () => {
    const targetEl = document.getElementById(sectionId);
    if (!targetEl) return;
    const smoother = ScrollSmoother.get();
    if (smoother && !prefersReduced) {
      ScrollTrigger.refresh();
      const targetY = Math.max(
        0,
        smoother.scrollTop() + targetEl.getBoundingClientRect().top - offsetPx,
      );
      smoother.scrollTo(targetY, true);
    } else {
      const targetY = Math.max(
        0,
        window.scrollY + targetEl.getBoundingClientRect().top - offsetPx,
      );
      window.scrollTo({
        top: targetY,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(runScroll);
  });
}

export function usePdfxSmoothScroll(
  scopeRef: RefObject<HTMLElement | null>,
  options?: {
    smooth?: number;
    effects?: boolean;
    enabled?: boolean;
    refreshKey?: string | number;
  },
) {
  const enabled = options?.enabled ?? true;
  const smooth = options?.smooth ?? 0.85;
  const effects = options?.effects ?? true;

  useEffect(() => {
    const el = scopeRef.current;
    if (!el || !enabled) return;

    ScrollTrigger.config({ ignoreMobileResize: true });
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      // Skip smooth interpolation when reduced motion is preferred
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        ScrollSmoother.create({
          wrapper: '#smooth-wrapper',
          content: '#smooth-content',
          smooth,
          effects,
          smoothTouch: 0.1,
        });
      }, el);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [scopeRef, enabled, smooth, effects]);

  useEffect(() => {
    if (!enabled) return;
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(id);
  }, [enabled, options?.refreshKey]);
}
