/**
 * Phantom Tycoon App Root
 * Traced to design.md §5 and §8 (demo hooks + capture API)
 */

import { useEffect, useRef } from 'react';
import { useTycoonStore as useStore } from './store';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { BuildBar } from './components/BuildBar';
import { RosterModal } from './components/RosterModal';
import { PnLModal } from './components/PnLModal';
import { Inspector } from './components/Inspector';
import { renderTycoon } from './render/renderer';
import type { AttractionType } from './sim/world';

export function App() {
  const store = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readyResolveRef = useRef<(() => void) | null>(null);

  // Setup demo/capture hooks
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isDemo = params.get('demo') === '1';
    const scene = params.get('scene');

    if (isDemo) {
      store.startDemo();
      if (scene) {
        // Wait for next tick to allow demo state to settle
        setTimeout(() => {
          store.loadDemoScene(scene as 'title' | 'grounds' | 'roster' | 'pnl');
        }, 50);
      }
    }

    // Register capture API (store already provides __SPECTER_CAPTURE__ but we ensure ready promise)
    const captureAPI = {
      ready: new Promise<void>((resolve) => {
        readyResolveRef.current = resolve;
      }),
      
      setScene: async (id: string) => {
        store.loadDemoScene(id as 'title' | 'grounds' | 'roster' | 'pnl');
        // Wait for two RAF frames
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        // Force canvas resize if on play screen
        if (store.screen === 'play' && canvasRef.current) {
          canvasRef.current.width = window.innerWidth;
          canvasRef.current.height = window.innerHeight;
          renderTycoon({
            canvas: canvasRef.current,
            sim: store.sim,
            fx: store.fx,
            camera: store.camera,
            hoverTile: store.hoverTile,
            selectedAttraction: store.selectedAttraction,
            selectedEntity: store.selectedEntity,
            fxTime: store.frozenFxTime ?? store.fxTime,
            alpha: 1,
          });
        }
      },
      
      advance: (ticks: number) => {
        store.tick(ticks);
        // Force render
        if (canvasRef.current) {
          renderTycoon({
            canvas: canvasRef.current,
            sim: store.sim,
            fx: store.fx,
            camera: store.camera,
            hoverTile: store.hoverTile,
            selectedAttraction: store.selectedAttraction,
            selectedEntity: store.selectedEntity,
            fxTime: store.frozenFxTime ?? store.fxTime,
            alpha: 1,
          });
        }
      },
      
      freezeFx: (t: number) => {
        store.setFrozenFxTime(t);
      },
      
      state: () => store.sim,
    };

    (window as any).__SPECTER_CAPTURE__ = captureAPI;

    // Signal ready after fonts load and first render
    if (document.fonts) {
      document.fonts.ready.then(() => {
        setTimeout(() => {
          if (readyResolveRef.current) {
            readyResolveRef.current();
          }
        }, 200);
      });
    } else {
      setTimeout(() => {
        if (readyResolveRef.current) {
          readyResolveRef.current();
        }
      }, 500);
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (store.screen === 'title') return;

      // Close modals with Esc
      if (e.key === 'Escape') {
        if (store.pnlOpen) {
          store.togglePnL(false);
        } else if (store.rosterOpen) {
          store.toggleRoster(false);
        } else if (store.selectedEntity) {
          store.selectEntity(null);
        } else if (store.selectedAttraction) {
          store.selectAttraction(null);
        }
        return;
      }

      // Pause with Space
      if (e.key === ' ') {
        e.preventDefault();
        store.setSpeed(store.speed === 0 ? 1 : 0);
        return;
      }

      // Attraction hotkeys 1-4
      if (['1', '2', '3', '4'].includes(e.key)) {
        const types: AttractionType[] = ['haunted_crypt', 'potion_parlour', 'clockwork_seance', 'ghoul_bistro'];
        const idx = parseInt(e.key) - 1;
        const arr = types;
        store.selectAttraction(arr[idx] ?? null);
        return;
      }

      // Pan with WASD / Arrow keys
      const panSpeed = 20;
      if (e.key === 'w' || e.key === 'ArrowUp') {
        store.setCamera({ y: store.camera.y - panSpeed });
      } else if (e.key === 's' || e.key === 'ArrowDown') {
        store.setCamera({ y: store.camera.y + panSpeed });
      } else if (e.key === 'a' || e.key === 'ArrowLeft') {
        store.setCamera({ x: store.camera.x - panSpeed });
      } else if (e.key === 'd' || e.key === 'ArrowRight') {
        store.setCamera({ x: store.camera.x + panSpeed });
      }

      // Toggle roster with R
      if (e.key === 'r' || e.key === 'R') {
        store.toggleRoster();
      }

      // Toggle P&L with P
      if (e.key === 'p' || e.key === 'P') {
        store.togglePnL();
      }

      // Toggle mute with M
      if (e.key === 'm' || e.key === 'M') {
        store.toggleMute();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [store.screen, store.speed, store.pnlOpen, store.rosterOpen, store.selectedEntity, store.selectedAttraction]);

  // Canvas interaction
  useEffect(() => {
    if (store.screen !== 'play' || !canvasRef.current) return;

    const canvas = canvasRef.current;

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Convert to world coordinates
      // TODO: implement proper click handling with store.handleCanvasClick
      // For now, just deselect on click
      if (store.selectedEntity) {
        store.selectEntity(null);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const newZoom = Math.max(0.75, Math.min(2.0, store.camera.zoom + delta));
      store.setCamera({ zoom: newZoom });
    };

    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('wheel', handleWheel);

    return () => {
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, [store.screen, store.selectedEntity]);

  // Canvas resize
  useEffect(() => {
    if (store.screen !== 'play' || !canvasRef.current) return;

    const canvas = canvasRef.current;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }, [store.screen]);

  // Render loop
  useEffect(() => {
    if (store.screen !== 'play' || !canvasRef.current) return;

    let rafId: number;

    const render = () => {
      if (canvasRef.current) {
        renderTycoon({
          canvas: canvasRef.current,
          sim: store.sim,
          fx: store.fx,
          camera: store.camera,
          hoverTile: store.hoverTile,
          selectedAttraction: store.selectedAttraction,
          selectedEntity: store.selectedEntity,
          fxTime: store.frozenFxTime ?? store.fxTime,
          alpha: 1,
        });
      }
      rafId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(rafId);
  }, [store.screen, store.sim, store.fx, store.camera, store.hoverTile, store.selectedAttraction, store.selectedEntity, store.fxTime, store.frozenFxTime]);

  if (store.screen === 'title') {
    return (
      <TitleScreen
        startNewGame={() => store.startNewGame()}
        continueGame={() => store.continueGame()}
        startDemo={() => store.startDemo()}
      />
    );
  }

  const gold = store.sim.ledger.balances.gold || 0;

  return (
    <div className="fixed inset-0 bg-[#0a0d14] overflow-hidden">
      {/* Full-bleed canvas */}
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-full h-full"
        style={{ imageRendering: 'crisp-edges' }}
      />

      {/* HUD Overlay */}
      <TopBar
        sim={store.sim}
        goldDelta={store.goldDelta}
        speed={store.speed}
        muted={store.muted}
        onSpeedChange={(s) => store.setSpeed(s)}
        onToggleRoster={() => store.toggleRoster()}
        onTogglePnL={() => store.togglePnL()}
        onUpgradePath={() => {
          // TODO: implement path upgrade
          console.log('Path upgrade not implemented yet');
        }}
        onSave={() => store.save()}
        onToggleMute={() => store.toggleMute()}
      />

      {/* Build Bar - only render when roster and P&L are closed */}
      {!store.rosterOpen && !store.pnlOpen && (
        <BuildBar
          gold={gold}
          selectedAttraction={store.selectedAttraction}
          onSelectAttraction={(type) => store.selectAttraction(type)}
        />
      )}

      {store.rosterOpen && (
        <RosterModal
          sim={store.sim}
          rosterTab={store.rosterTab}
          onTabChange={(tab) => store.toggleRoster(true, tab)}
          onSelectEntity={(kind, id) => store.selectEntity({ kind, id })}
          onClose={() => store.toggleRoster(false)}
        />
      )}

      {store.pnlOpen && (
        <PnLModal
          sim={store.sim}
          pnlDay={store.pnlDay}
          onDayChange={(delta) => store.togglePnL(true, store.pnlDay + delta)}
          onClose={() => store.togglePnL(false)}
        />
      )}

      <Inspector
        sim={store.sim}
        selectedEntity={store.selectedEntity}
        onClose={() => store.selectEntity(null)}
      />
    </div>
  );
}
