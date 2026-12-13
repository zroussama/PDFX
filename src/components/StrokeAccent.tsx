import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

interface StrokeAccentProps {
  active?: boolean;
  className?: string;
  duration?: number;
  strokeColor?: string;
  strokeWidth?: number;
  variant?: 'underline' | 'ring';
  triggerKey?: string | number;
}

export function StrokeAccent({
  active = true,
  className = '',
  duration = 0.55,
  strokeColor = '#8B5CF6',
  strokeWidth = 2,
  variant = 'underline',
  triggerKey,
}: StrokeAccentProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(el.querySelectorAll('.pdfx-draw-stroke'), {
        drawSVG: active ? '100%' : '0%',
      });
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const targets = el.querySelectorAll('.pdfx-draw-stroke');
        if (active) {
          gsap.fromTo(
            targets,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            },
          );
        } else {
          gsap.set(targets, { drawSVG: '0%' });
        }
      }, el);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [active, duration, triggerKey, variant]);

  if (variant === 'ring') {
    return (
      <svg
        ref={svgRef}
        viewBox="0 0 44 44"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          className="pdfx-draw-stroke"
          d="M 22 3 A 19 19 0 1 1 21.99 3"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 120 8"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        className="pdfx-draw-stroke"
        d="M2 6C42 2 78 2 118 6"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </svg>
  );
}
