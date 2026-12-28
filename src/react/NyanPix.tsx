'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { FILL, describe, mountCat, type CatView } from '../dom/mount.ts';

export type NyanPixProps = CatView & {
  className?: string;
  style?: CSSProperties;
  /** accessible name; pass "" when the cat is decoration */
  label?: string;
};

export function NyanPix({ className, style, label, ...view }: NyanPixProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cat = useRef<ReturnType<typeof mountCat> | null>(null);
  const latest = useRef(view);
  useEffect(() => {
    latest.current = view;
    cat.current?.update(view);
  });
  useEffect(() => {
    if (!canvas.current) return;
    cat.current = mountCat(canvas.current, latest.current);
    return () => { cat.current?.destroy(); cat.current = null; };
  }, []);

  const { width, height, label: fallback } = describe(view), name = label ?? fallback, scale = view.scale ?? 4;
  return (
    <canvas
      ref={canvas} width={width} height={height} className={className}
      {...(name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true })}
      style={{ width: width * scale, height: height * scale, imageRendering: 'pixelated', ...(view.roam === 'fill' ? FILL : {}), ...style }}
    />
  );
}
