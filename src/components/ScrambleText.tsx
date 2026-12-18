import React, { useEffect, useRef, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*';

interface ScrambleTextProps {
  text: string;
  active?: boolean;
  className?: string;
}

/**
 * Tactical cyber-scramble text effect inspired by Doomsnight navigation links.
 * Triggers on hover or when `trigger` changes, resolving cleanly to the target label.
 */
export function ScrambleText({ text, className = '' }: ScrambleTextProps) {
  const [display, setDisplay] = useState(text);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    setDisplay(text);
  }, [text]);

  const runScramble = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);

    let iteration = 0;
    const step = () => {
      setDisplay(
        text
          .split('')
          .map((char, idx) => {
            if (char === ' ') return ' ';
            if (idx < iteration) return text[idx];
            return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          })
          .join(''),
      );
      iteration += 0.65;
      if (iteration <= text.length) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        setDisplay(text);
      }
    };
    frameRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <span onMouseEnter={runScramble} className={className}>
      {display}
    </span>
  );
}
