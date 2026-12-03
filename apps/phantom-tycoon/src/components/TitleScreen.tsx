/**
 * Phantom Tycoon Title Screen
 * Traced to design-system.md §1 (Victorian Profit / Opulence) and design.md §5.1
 */

import { useEffect, useRef } from 'react';
import { hasSavedTycoon } from '../sim/world';

interface TitleScreenProps {
  startNewGame: () => void;
  continueGame: () => void;
  startDemo: () => void;
}

export function TitleScreen({ startNewGame, continueGame, startDemo }: TitleScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasSave = hasSavedTycoon();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d')!;
    let frame = 0;
    let animationId: number;

    const render = () => {
      frame++;
      const w = canvas.width;
      const h = canvas.height;

      // Deep obsidian slate background
      ctx.fillStyle = '#0a0d14';
      ctx.fillRect(0, 0, w, h);

      // Add subtle grain
      ctx.globalAlpha = 0.03;
      for (let i = 0; i < 800; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
        ctx.fillRect(x, y, 1, 1);
      }
      ctx.globalAlpha = 1;

      // Drifting fog layers (emerald and indigo)
      const time = frame * 0.02;
      
      // Emerald fog bottom
      const fogGrad1 = ctx.createRadialGradient(
        w * 0.3 + Math.sin(time * 0.5) * 100, 
        h * 0.8, 
        0,
        w * 0.3, 
        h * 0.8, 
        400
      );
      fogGrad1.addColorStop(0, 'rgba(52, 211, 153, 0.15)');
      fogGrad1.addColorStop(1, 'transparent');
      ctx.fillStyle = fogGrad1;
      ctx.fillRect(0, 0, w, h);

      // Indigo fog top
      const fogGrad2 = ctx.createRadialGradient(
        w * 0.7 + Math.cos(time * 0.4) * 120, 
        h * 0.3, 
        0,
        w * 0.7, 
        h * 0.3, 
        450
      );
      fogGrad2.addColorStop(0, 'rgba(99, 102, 241, 0.12)');
      fogGrad2.addColorStop(1, 'transparent');
      ctx.fillStyle = fogGrad2;
      ctx.fillRect(0, 0, w, h);

      // Victorian gothic manor silhouette
      ctx.save();
      ctx.translate(w / 2, h * 0.45);
      ctx.fillStyle = '#06080f';

      // Main manor body
      ctx.fillRect(-180, -120, 360, 180);

      // Central spire
      ctx.beginPath();
      ctx.moveTo(-40, -120);
      ctx.lineTo(0, -200);
      ctx.lineTo(40, -120);
      ctx.closePath();
      ctx.fill();

      // Side towers
      ctx.fillRect(-200, -80, 35, 140);
      ctx.fillRect(165, -80, 35, 140);

      // Tower roofs (pointed)
      ctx.beginPath();
      ctx.moveTo(-200, -80);
      ctx.lineTo(-182.5, -130);
      ctx.lineTo(-165, -80);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(165, -80);
      ctx.lineTo(182.5, -130);
      ctx.lineTo(200, -80);
      ctx.closePath();
      ctx.fill();

      // Glowing amber windows (pulsing)
      const glow = 0.6 + Math.sin(time * 1.5) * 0.2;
      ctx.fillStyle = `rgba(245, 166, 35, ${glow})`;
      
      // Central windows
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 3; j++) {
          ctx.fillRect(-140 + i * 60, -100 + j * 50, 20, 30);
        }
      }

      // Spire window (Gothic arch)
      ctx.fillStyle = `rgba(245, 166, 35, ${glow * 1.2})`;
      ctx.fillRect(-15, -180, 30, 40);

      // Wrought-iron gates
      ctx.strokeStyle = '#1a1d2e';
      ctx.lineWidth = 4;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 25, 60);
        ctx.lineTo(i * 25, 120);
        ctx.stroke();
      }

      // Gate decorative spikes
      ctx.lineWidth = 2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 25, 60);
        ctx.lineTo(i * 25, 45);
        ctx.stroke();
      }

      ctx.restore();

      // Occasional lightning glint
      if (frame % 180 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(0, 0, w, h);
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-full h-full"
      />
      
      <div className="relative z-10 flex flex-col items-center gap-8">
        {/* Title Card */}
        <div className="bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl px-12 py-10 text-center">
          <div className="text-amber-200/60 text-xs tracking-widest uppercase mb-3 font-mono">
            SPECTERSIM · SKELETON CREW
          </div>
          
          <h1 className="font-display text-6xl tracking-wide text-amber-100 mb-3" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
            PHANTOM TYCOON
          </h1>
          
          <p className="text-amber-200/70 text-sm max-w-md leading-relaxed mb-8">
            Build haunted attractions, delight Victorian guests, and balance your nightly ledger.
          </p>

          {/* Buttons */}
          <div className="flex flex-col gap-3 w-80">
            <button
              onClick={startNewGame}
              className="px-6 py-3 bg-[#182033]/90 border border-amber-300/40 text-amber-100 hover:bg-[#1f2740] hover:border-amber-300/60 transition-all font-display tracking-wide"
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              New Game
            </button>
            
            <button
              onClick={continueGame}
              disabled={!hasSave}
              className={`px-6 py-3 border transition-all font-display tracking-wide ${
                hasSave
                  ? 'bg-[#182033]/90 border-amber-300/40 text-amber-100 hover:bg-[#1f2740] hover:border-amber-300/60'
                  : 'bg-[#0f1420]/50 border-white/10 text-white/30 cursor-not-allowed'
              }`}
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              Continue
            </button>
            
            <button
              onClick={startDemo}
              className="px-6 py-3 bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] text-[#0a0d14] font-bold hover:from-[#fcd34d] hover:to-[#fbbf24] transition-all font-display tracking-wide shadow-lg"
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              Quick Demo Showcase
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
