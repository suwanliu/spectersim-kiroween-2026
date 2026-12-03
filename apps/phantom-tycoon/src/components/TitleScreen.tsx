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

      // Deep obsidian slate background with midnight gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#0a0d14');
      skyGrad.addColorStop(0.5, '#12151f');
      skyGrad.addColorStop(1, '#0a0d14');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Moonlight glow (top center)
      const moonGrad = ctx.createRadialGradient(w * 0.75, h * 0.15, 0, w * 0.75, h * 0.15, 300);
      moonGrad.addColorStop(0, 'rgba(200, 210, 230, 0.3)');
      moonGrad.addColorStop(0.5, 'rgba(200, 210, 230, 0.1)');
      moonGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = moonGrad;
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

      // Drifting fog layers (emerald and slate)
      const time = frame * 0.02;
      
      // Emerald fog bottom
      const fogGrad1 = ctx.createRadialGradient(
        w * 0.3 + Math.sin(time * 0.5) * 100, 
        h * 0.85, 
        0,
        w * 0.3, 
        h * 0.85, 
        450
      );
      fogGrad1.addColorStop(0, 'rgba(52, 211, 153, 0.18)');
      fogGrad1.addColorStop(1, 'transparent');
      ctx.fillStyle = fogGrad1;
      ctx.fillRect(0, 0, w, h);

      // Slate fog mid
      const fogGrad2 = ctx.createRadialGradient(
        w * 0.7 + Math.cos(time * 0.4) * 120, 
        h * 0.6, 
        0,
        w * 0.7, 
        h * 0.6, 
        400
      );
      fogGrad2.addColorStop(0, 'rgba(100, 116, 139, 0.15)');
      fogGrad2.addColorStop(1, 'transparent');
      ctx.fillStyle = fogGrad2;
      ctx.fillRect(0, 0, w, h);

      // Victorian gothic manor silhouette (larger, more dramatic)
      ctx.save();
      ctx.translate(w / 2, h * 0.5);
      ctx.scale(1.3, 1.3);
      ctx.fillStyle = '#06080f';

      // Main manor body
      ctx.fillRect(-180, -120, 360, 180);

      // Central spire (taller, more dramatic)
      ctx.beginPath();
      ctx.moveTo(-45, -120);
      ctx.lineTo(0, -240);
      ctx.lineTo(45, -120);
      ctx.closePath();
      ctx.fill();

      // Spire cross-beams
      ctx.fillRect(-8, -220, 16, 40);

      // Side towers
      ctx.fillRect(-220, -90, 40, 160);
      ctx.fillRect(180, -90, 40, 160);

      // Tower roofs (pointed Gothic spires)
      ctx.beginPath();
      ctx.moveTo(-220, -90);
      ctx.lineTo(-200, -150);
      ctx.lineTo(-180, -90);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(180, -90);
      ctx.lineTo(200, -150);
      ctx.lineTo(220, -90);
      ctx.closePath();
      ctx.fill();

      // Glowing amber windows (pulsing warmth)
      const glow = 0.65 + Math.sin(time * 1.5) * 0.25;
      ctx.fillStyle = `rgba(245, 166, 35, ${glow})`;
      ctx.shadowColor = `rgba(245, 166, 35, ${glow * 0.8})`;
      ctx.shadowBlur = 15;
      
      // Central manor windows (5×3 grid)
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 3; j++) {
          ctx.fillRect(-140 + i * 60, -100 + j * 50, 22, 35);
        }
      }

      // Spire window (Gothic arch)
      ctx.fillStyle = `rgba(245, 166, 35, ${glow * 1.3})`;
      ctx.shadowBlur = 20;
      ctx.fillRect(-18, -210, 36, 50);

      ctx.shadowBlur = 0;

      // Wrought-iron gates (more elaborate)
      ctx.strokeStyle = '#1a1d2e';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Gate posts
      ctx.fillStyle = '#1a1d2e';
      ctx.fillRect(-250, 70, 15, 80);
      ctx.fillRect(235, 70, 15, 80);

      // Gate bars
      ctx.lineWidth = 4;
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 25, 70);
        ctx.lineTo(i * 25, 140);
        ctx.stroke();
      }

      // Gate decorative spear tips
      ctx.lineWidth = 3;
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 25, 70);
        ctx.lineTo(i * 25 - 4, 55);
        ctx.lineTo(i * 25, 48);
        ctx.lineTo(i * 25 + 4, 55);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();

      // Occasional lightning glint
      if (frame % 220 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(0, 0, w, h);
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#0a0d14]">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-screen h-screen"
      />
      
      <div className="relative z-10 flex flex-col items-center">
        {/* Title Card */}
        <div className="max-w-md w-full p-8 bg-[#0f1420]/88 backdrop-blur-md border border-amber-300/30 rounded-xl shadow-2xl text-center">
          <div className="text-amber-200/60 text-xs tracking-widest uppercase mb-3 font-mono">
            SPECTERSIM · SKELETON CREW
          </div>
          
          <h1 className="font-display text-5xl tracking-wide text-amber-100 mb-3" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
            PHANTOM TYCOON
          </h1>
          
          <p className="text-amber-200/70 text-sm leading-relaxed mb-8">
            Build haunted attractions, delight Victorian guests, and balance your nightly ledger.
          </p>

          {/* Buttons */}
          <div className="flex flex-col gap-3">
            <button
              onClick={startNewGame}
              className="px-6 py-3 bg-[#182033]/90 border-2 border-amber-300/50 text-amber-100 hover:bg-[#1f2740] hover:border-amber-300/70 transition-all font-display tracking-wide text-lg rounded-lg shadow-lg"
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              New Game
            </button>
            
            <button
              onClick={continueGame}
              disabled={!hasSave}
              className={`px-6 py-3 border-2 transition-all font-display tracking-wide text-lg rounded-lg ${
                hasSave
                  ? 'bg-[#182033]/90 border-amber-300/50 text-amber-100 hover:bg-[#1f2740] hover:border-amber-300/70 shadow-lg'
                  : 'bg-[#0f1420]/50 border-white/10 text-white/30 cursor-not-allowed'
              }`}
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              Continue
            </button>
            
            <button
              onClick={startDemo}
              className="px-6 py-3 bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] text-[#0a0d14] font-bold hover:from-[#fcd34d] hover:to-[#fbbf24] transition-all font-display tracking-wide text-lg rounded-lg shadow-xl"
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
