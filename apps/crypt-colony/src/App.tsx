// apps/crypt-colony/src/App.tsx

import { useEffect, useRef, useState } from 'react';
import { useColonyStore } from './store';
import { renderColony } from './render/renderer';
import { hitTestColonist, hitTestStructure } from './render/renderer';
import { TopBar } from './components/TopBar';
import { BuildMenu } from './components/BuildMenu';
import { Inspector } from './components/Inspector';
import { serialize } from '@spectersim/sim-core';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const accumulatorRef = useRef(0);
  const lastTimeRef = useRef(0);

  const sim = useColonyStore((s) => s.sim);
  const fx = useColonyStore((s) => s.fx);
  const speed = useColonyStore((s) => s.speed);
  const selectedBuild = useColonyStore((s) => s.selectedBuild);
  const selectedColonistId = useColonyStore((s) => s.selectedColonistId);
  const selectedStructureId = useColonyStore((s) => s.selectedStructureId);
  const camera = useColonyStore((s) => s.camera);
  const hoverTile = useColonyStore((s) => s.hoverTile);
  const fxTime = useColonyStore((s) => s.fxTime);
  const frozenFxTime = useColonyStore((s) => s.frozenFxTime);

  const tick = useColonyStore((s) => s.tick);
  const placeBuilding = useColonyStore((s) => s.placeBuilding);
  const setSpeed = useColonyStore((s) => s.setSpeed);
  const selectBuild = useColonyStore((s) => s.selectBuild);
  const toggleBuildMenu = useColonyStore((s) => s.toggleBuildMenu);
  const selectColonist = useColonyStore((s) => s.selectColonist);
  const selectStructure = useColonyStore((s) => s.selectStructure);
  const setCamera = useColonyStore((s) => s.setCamera);
  const setHoverTile = useColonyStore((s) => s.setHoverTile);
  const setFrozenFxTime = useColonyStore((s) => s.setFrozenFxTime);
  const toggleMute = useColonyStore((s) => s.toggleMute);
  const loadDemoScene = useColonyStore((s) => s.loadDemoScene);

  const [captureReady, setCaptureReady] = useState(false);
  const captureReadyResolveRef = useRef<(() => void) | null>(null);

  // Alert message
  const alertMessage = sim.world.alertMessage ?? null;

  // Canvas resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Tick loop (10 Hz fixed with RAF rendering)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const FIXED_DT = 100; // 10 Hz

    const loop = (time: number) => {
      rafRef.current = requestAnimationFrame(loop);

      if (lastTimeRef.current === 0) {
        lastTimeRef.current = time;
        return;
      }

      const elapsed = time - lastTimeRef.current;
      lastTimeRef.current = time;

      accumulatorRef.current += elapsed;

      // Step simulation
      if (speed > 0) {
        const stepsThisFrame = speed; // 1, 2, or 4
        while (accumulatorRef.current >= FIXED_DT) {
          for (let i = 0; i < stepsThisFrame; i++) {
            tick(1);
          }
          accumulatorRef.current -= FIXED_DT;
        }
      }

      // Render with interpolation
      const alpha = accumulatorRef.current / FIXED_DT;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const activeFxTime = frozenFxTime !== null ? frozenFxTime : fxTime;
        renderColony({
          canvas,
          sim,
          fx,
          camera,
          hoverTile,
          selectedBuild,
          selectedColonistId,
          selectedStructureId,
          fxTime: activeFxTime,
          alpha,
        });
      }

      // Mark capture ready after 2 frames
      if (!captureReady) {
        setCaptureReady(true);
        if (captureReadyResolveRef.current) {
          captureReadyResolveRef.current();
          captureReadyResolveRef.current = null;
        }
      }
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    speed,
    tick,
    sim,
    fx,
    camera,
    hoverTile,
    selectedBuild,
    fxTime,
    frozenFxTime,
    captureReady,
  ]);

  // Mouse click handler
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (selectedBuild) {
      // Place building
      const tile = screenToTile(canvas, camera, sx, sy);
      placeBuilding(tile.x, tile.y);
    } else {
      // Hit test colonist or structure
      const colonistId = hitTestColonist(sim, camera, canvas, sx, sy);
      if (colonistId !== null) {
        selectColonist(colonistId);
        selectStructure(null);
        return;
      }

      const structureId = hitTestStructure(sim, camera, canvas, sx, sy);
      if (structureId !== null) {
        selectStructure(structureId);
        selectColonist(null);
        return;
      }

      // Click on empty space - deselect
      selectColonist(null);
      selectStructure(null);
    }
  };

  // Mouse move handler
  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    const tile = screenToTile(canvas, camera, sx, sy);
    setHoverTile(tile);
  };

  // Mouse drag (pan)
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, camX: 0, camY: 0 });

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 1 && !e.shiftKey) return; // Middle button or Shift+drag
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      camX: camera.x,
      camY: camera.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    handleCanvasMove(e);

    if (dragging) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setCamera({
        x: dragStartRef.current.camX - dx / camera.zoom,
        y: dragStartRef.current.camY - dy / camera.zoom,
      });
    }
  };

  const handleMouseUp = () => {
    setDragging(false);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.75, Math.min(2.0, camera.zoom * delta));
    setCamera({ zoom: newZoom });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case ' ':
          e.preventDefault();
          setSpeed(speed === 0 ? 1 : 0);
          break;
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
          e.preventDefault();
          const index = parseInt(e.key) - 1;
          const buildTypes = [
            'timber_yard',
            'soul_hearth',
            'crypt_quarters',
            'alchemist_lab',
            'watchtower',
            'mushroom_farm',
          ];
          selectBuild(buildTypes[index] as any);
          toggleBuildMenu(true);
          break;
        case 'b':
        case 'B':
          e.preventDefault();
          toggleBuildMenu();
          break;
        case 'Escape':
          e.preventDefault();
          if (selectedBuild) {
            selectBuild(null);
          } else {
            selectColonist(null);
            selectStructure(null);
            toggleBuildMenu(false);
          }
          break;
        case 'w':
        case 'W':
        case 'ArrowUp':
          e.preventDefault();
          setCamera({ y: camera.y - 2 });
          break;
        case 's':
        case 'S':
        case 'ArrowDown':
          e.preventDefault();
          setCamera({ y: camera.y + 2 });
          break;
        case 'a':
        case 'A':
        case 'ArrowLeft':
          e.preventDefault();
          setCamera({ x: camera.x - 2 });
          break;
        case 'd':
        case 'D':
        case 'ArrowRight':
          e.preventDefault();
          setCamera({ x: camera.x + 2 });
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          toggleMute();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    speed,
    selectedBuild,
    camera,
    setSpeed,
    selectBuild,
    toggleBuildMenu,
    selectColonist,
    selectStructure,
    setCamera,
    toggleMute,
  ]);

  // Demo mode & capture hook
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get('demo');
    const scene = params.get('scene');

    if (demo === '1') {
      if (scene) {
        loadDemoScene(scene as any);
      } else {
        loadDemoScene('map');
      }
    }

    // Register capture hook
    const captureReadyPromise = new Promise<void>((resolve) => {
      if (captureReady) {
        resolve();
      } else {
        captureReadyResolveRef.current = resolve;
      }
    });

    (window as any).__SPECTER_CAPTURE__ = {
      ready: captureReadyPromise,
      setScene: async (id: string) => {
        loadDemoScene(id as any);
        setSpeed(0);
        // Wait 2 RAF frames
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      },
      advance: (ticks: number) => {
        tick(ticks);
        // Render immediately
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const activeFxTime = frozenFxTime !== null ? frozenFxTime : fxTime;
            renderColony({
              canvas,
              sim,
              fx,
              camera,
              hoverTile,
              selectedBuild,
              selectedColonistId,
              selectedStructureId,
              fxTime: activeFxTime,
              alpha: 0,
            });
          }
        }
      },
      freezeFx: (t: number) => {
        setFrozenFxTime(t);
        // Render immediately
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderColony({
              canvas,
              sim,
              fx,
              camera,
              hoverTile,
              selectedBuild,
              selectedColonistId,
              selectedStructureId,
              fxTime: t,
              alpha: 0,
            });
          }
        }
      },
      state: () => {
        return serialize(sim);
      },
    };
  }, [
    captureReady,
    loadDemoScene,
    tick,
    setSpeed,
    setFrozenFxTime,
    sim,
    fx,
    camera,
    hoverTile,
    selectedBuild,
    fxTime,
    frozenFxTime,
  ]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0d14]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 cursor-crosshair"
        onClick={handleCanvasClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />

      <TopBar />
      <BuildMenu />
      <Inspector />

      {/* Alert Toast */}
      {alertMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-lg bg-[#f43f5e]/90 backdrop-blur-md border border-[#f43f5e] shadow-2xl">
          <div className="flex items-center gap-2">
            <span className="text-lg">⚠️</span>
            <span className="font-display text-sm text-white tracking-wide">
              {alertMessage}
            </span>
          </div>
        </div>
      )}

      {/* Hint Bar */}
      <div className="fixed bottom-3 right-3 z-10 px-3 py-1.5 rounded bg-[#0a0d14]/60 backdrop-blur-sm border border-white/10 pointer-events-none">
        <div className="text-[10px] font-mono text-amber-100/50 whitespace-nowrap">
          WASD Pan · Scroll Zoom · 1-6 Build · Space Pause
        </div>
      </div>
    </div>
  );
}

// Helper to convert screen coordinates to tile
function screenToTile(
  canvas: HTMLCanvasElement,
  camera: { x: number; y: number; zoom: number },
  sx: number,
  sy: number
): { x: number; y: number } {
  const TILE_SIZE = 32;
  const wx = camera.x + (sx - canvas.width / 2) / (TILE_SIZE * camera.zoom);
  const wy = camera.y + (sy - canvas.height / 2) / (TILE_SIZE * camera.zoom);
  return { x: Math.floor(wx), y: Math.floor(wy) };
}
