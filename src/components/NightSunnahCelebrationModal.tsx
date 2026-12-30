import React, { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Flame, Moon, Sparkles } from 'lucide-react';
import { formatHasanat } from '../utils/hasanat';

interface NightSunnahCelebrationModalProps {
  open: boolean;
  sessionHasanat: number;
  todayHasanat: number;
  nightStreak: number;
  completedCount: number;
  totalRequired: number;
  autoReturnToDashboard: boolean;
  onReturnToDashboard: () => void;
  onStay: () => void;
  /** Optional overrides so Weekly Jumu'ah & Daily Sunnah routines can reuse this confetti celebration */
  title?: string;
  subtitle?: string;
  duaQuote?: string;
  duaMeaning?: string;
  streakLabel?: string;
  streakUnitSingular?: string;
  streakUnitPlural?: string;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tiltAngle: number;
  tiltSpeed: number;
  opacity: number;
  shape: 'rect' | 'circle' | 'diamond';
}

const CONFETTI_COLORS = [
  '#2b7a57', // emerald
  '#34d399', // mint emerald
  '#c28f3a', // rich gold
  '#f5c84c', // warm gold
  '#fbbf24', // amber gold
  '#2dd4bf', // soft teal
  '#fef3c7', // parchment glow
  '#6366f1', // twilight indigo
];

const AUTO_REDIRECT_SECONDS = 6;

export const NightSunnahCelebrationModal: React.FC<NightSunnahCelebrationModalProps> = ({
  open,
  sessionHasanat,
  todayHasanat,
  nightStreak,
  completedCount,
  totalRequired,
  autoReturnToDashboard,
  onReturnToDashboard,
  onStay,
  title = 'MashaAllah! Night Sunnah Complete',
  subtitle = 'May Allah accept your recitation, grant you peaceful rest, and protect you through the night.',
  duaQuote = '“Bismika Allahumma amootu wa ahyaa”',
  duaMeaning = 'In Your name, O Allah, I die and I live.',
  streakLabel = 'Night Streak',
  streakUnitSingular = 'night',
  streakUnitPlural = 'nights',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_REDIRECT_SECONDS);
  const onReturnRef = useRef(onReturnToDashboard);
  onReturnRef.current = onReturnToDashboard;

  // Countdown timer for smooth auto-redirect back to Dashboard
  useEffect(() => {
    if (!open || !autoReturnToDashboard) return;
    setSecondsLeft(AUTO_REDIRECT_SECONDS);

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [open, autoReturnToDashboard]);

  // Trigger redirect cleanly outside of setState updater once countdown hits 0
  useEffect(() => {
    if (open && autoReturnToDashboard && secondsLeft === 0) {
      onReturnRef.current();
    }
  }, [open, autoReturnToDashboard, secondsLeft]);

  // Lightweight zero-dependency canvas confetti burst
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const pieces: ConfettiPiece[] = [];
    const shapes: ConfettiPiece['shape'][] = ['rect', 'rect', 'diamond', 'circle'];

    const spawnBurst = (originX: number, originY: number, dirX: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.random() * 65 - 32.5) * (Math.PI / 180);
        const speed = 7 + Math.random() * 11;
        const baseAngle = dirX > 0 ? -Math.PI * 0.28 : -Math.PI * 0.72;
        pieces.push({
          x: originX + (Math.random() - 0.5) * 40,
          y: originY + (Math.random() - 0.5) * 30,
          vx: Math.cos(baseAngle + angle) * speed,
          vy: Math.sin(baseAngle + angle) * speed - Math.random() * 3,
          width: 7 + Math.random() * 7,
          height: 5 + Math.random() * 6,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.2,
          tiltAngle: Math.random() * Math.PI * 2,
          tiltSpeed: 0.06 + Math.random() * 0.09,
          opacity: 1,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
        });
      }
    };

    // Dual celebratory side cannons + top shimmer shower
    spawnBurst(width * 0.14, height * 0.62, 1, 55);
    spawnBurst(width * 0.86, height * 0.62, -1, 55);

    for (let i = 0; i < 45; i++) {
      pieces.push({
        x: Math.random() * width,
        y: -20 - Math.random() * height * 0.35,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 2.2 + Math.random() * 3.4,
        width: 6 + Math.random() * 7,
        height: 4 + Math.random() * 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.14,
        tiltAngle: Math.random() * Math.PI * 2,
        tiltSpeed: 0.05 + Math.random() * 0.08,
        opacity: 1,
        shape: shapes[Math.floor(Math.random() * shapes.length)],
      });
    }

    let rafId = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startMs;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      for (const p of pieces) {
        p.vx *= 0.992;
        p.vy += 0.22; // gentle gravity
        p.x += p.vx + Math.sin(p.tiltAngle) * 0.7;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tiltAngle += p.tiltSpeed;

        if (elapsed > 3600) {
          p.opacity = Math.max(0, p.opacity - 0.015);
        }

        if (p.y < height + 40 && p.opacity > 0.02) {
          alive += 1;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const scaleY = Math.max(0.25, Math.abs(Math.cos(p.tiltAngle)));
          ctx.scale(1, scaleY);
          ctx.fillStyle = p.color;

          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.width * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.shape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(0, -p.height);
            ctx.lineTo(p.width * 0.65, 0);
            ctx.lineTo(0, p.height);
            ctx.lineTo(-p.width * 0.65, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
          }
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < 6500) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  if (!open) return null;

  const displayHasanat = sessionHasanat > 0 ? sessionHasanat : todayHasanat;

  return (
    <div
      className="modal-backdrop celebration-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
    >
      <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />

      <div className="celebration-card">
        <div className="celebration-crest" aria-hidden="true">
          <Moon size={30} />
          <Sparkles size={16} className="celebration-crest-sparkle" />
        </div>

        <p className="celebration-arabic" dir="rtl" lang="ar">
          مَا شَاءَ اللَّهُ · تَقَبَّلَ اللَّهُ مِنْكَ
        </p>

        <h2 id="celebration-title" className="celebration-title">
          {title}
        </h2>

        <p className="celebration-subtitle">{subtitle}</p>

        <div className="celebration-stats-row">
          <div className="celebration-stat">
            <span className="celebration-stat-label">
              <CheckCircle2 size={13} /> Completed
            </span>
            <strong className="celebration-stat-value">
              {completedCount}/{totalRequired}
            </strong>
          </div>

          <div className="celebration-stat">
            <span className="celebration-stat-label">
              <Sparkles size={13} /> {sessionHasanat > 0 ? 'Earned Session' : "Today's Hasanat"}
            </span>
            <strong className="celebration-stat-value">
              {sessionHasanat > 0 ? `+${formatHasanat(displayHasanat)}` : formatHasanat(displayHasanat)}
            </strong>
          </div>

          <div className="celebration-stat">
            <span className="celebration-stat-label">
              <Flame size={13} /> {streakLabel}
            </span>
            <strong className="celebration-stat-value">
              {Math.max(1, nightStreak)}{' '}
              {Math.max(1, nightStreak) === 1 ? streakUnitSingular : streakUnitPlural}
            </strong>
          </div>
        </div>

        <div className="celebration-dua-box">
          <Award size={15} className="shrink-0" />
          <span>
            <em>{duaQuote}</em> — {duaMeaning}
          </span>
        </div>

        <div className="celebration-actions">
          <button
            type="button"
            className="btn-continue"
            onClick={onReturnToDashboard}
          >
            <span>
              {autoReturnToDashboard
                ? `Return to Dashboard (${secondsLeft}s)`
                : 'Alhamdulillah · Back to Dashboard'}
            </span>
          </button>

          {autoReturnToDashboard && (
            <button type="button" className="btn-ghost btn-sm" onClick={onStay}>
              Stay on Reader
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
