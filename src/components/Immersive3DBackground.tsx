import React, { useEffect, useRef, useState } from 'react';
import { getThemeById } from '../data/themes';
import { ThemeCustomization } from '../types/study';

interface Immersive3DBackgroundProps {
  customization: ThemeCustomization;
  mode?: 'fullscreen' | 'preview';
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  depth: number;
  phase: number;
  hue: 'warm' | 'cool' | 'white';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export const Immersive3DBackground: React.FC<Immersive3DBackgroundProps> = ({
  customization,
  mode = 'fullscreen',
  className = '',
}) => {
  const theme = getThemeById(customization.themeId);
  const prefersReducedMotion = usePrefersReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const backdropLayerRef = useRef<HTMLDivElement | null>(null);
  const lightingLayerRef = useRef<HTMLDivElement | null>(null);
  const foregroundLayerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [imageFailed, setImageFailed] = useState(false);

  const resolvedImageSrc =
    customization.themeId === 'custom' && customization.customImageDataUrl
      ? customization.customImageDataUrl
      : theme.imagePath;

  // Reset image error state whenever resolved image changes
  useEffect(() => {
    setImageFailed(false);
  }, [resolvedImageSrc]);

  const effectiveAnimation = prefersReducedMotion
    ? 0
    : customization.animationIntensity;

  const enableParallax =
    !prefersReducedMotion &&
    !customization.performanceMode &&
    effectiveAnimation > 0.02;

  // Smooth mouse, touch, and mobile orientation 3D parallax controller
  useEffect(() => {
    const backdropEl = backdropLayerRef.current;
    const lightEl = lightingLayerRef.current;
    const fgEl = foregroundLayerRef.current;

    const resetTransforms = () => {
      if (backdropEl) {
        backdropEl.style.transform = 'translate3d(0px, 0px, 0px) scale(1.06)';
      }
      if (lightEl) {
        lightEl.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      if (fgEl) {
        fgEl.style.transform = 'translate3d(0px, 0px, 0px)';
      }
    };

    if (!enableParallax) {
      resetTransforms();
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;

    const scaleFactor = mode === 'preview' ? 1.15 : 0.9 + effectiveAnimation * 0.35;

    const updateFromClient = (clientX: number, clientY: number) => {
      if (mode === 'preview' && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
        targetX = Math.max(-1, Math.min(1, nx));
        targetY = Math.max(-1, Math.min(1, ny));
      } else {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        targetX = Math.max(-1, Math.min(1, (clientX / w) * 2 - 1));
        targetY = Math.max(-1, Math.min(1, (clientY / h) * 2 - 1));
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        targetX = Math.max(-1, Math.min(1, e.gamma / 30));
        targetY = Math.max(-1, Math.min(1, (e.beta - 35) / 30));
      }
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.07;
      currentY += (targetY - currentY) * 0.07;

      const xShift = currentX * 16 * scaleFactor;
      const yShift = currentY * 11 * scaleFactor;
      const rotY = -currentX * 2.6 * scaleFactor;
      const rotX = currentY * 2.1 * scaleFactor;

      if (backdropEl) {
        backdropEl.style.transform = `perspective(1200px) translate3d(${-xShift}px, ${-yShift}px, -24px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.09)`;
      }
      if (lightEl) {
        backdropEl &&
          (lightEl.style.transform = `translate3d(${xShift * 0.55}px, ${
            yShift * 0.55
          }px, 0px)`);
      }
      if (fgEl) {
        fgEl.style.transform = `translate3d(${xShift * 1.15}px, ${
          yShift * 1.15
        }px, 0px)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const listenTarget: HTMLElement | Window =
      mode === 'preview' && containerRef.current ? containerRef.current : window;

    listenTarget.addEventListener('mousemove', onMouseMove as EventListener, {
      passive: true,
    });
    listenTarget.addEventListener('touchmove', onTouchMove as EventListener, {
      passive: true,
    });
    if (mode === 'preview' && containerRef.current) {
      containerRef.current.addEventListener('mouseleave', onPointerLeave);
    }
    if (mode === 'fullscreen' && typeof window.DeviceOrientationEvent !== 'undefined') {
      window.addEventListener('deviceorientation', onOrientation, { passive: true });
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      listenTarget.removeEventListener('mousemove', onMouseMove as EventListener);
      listenTarget.removeEventListener('touchmove', onTouchMove as EventListener);
      if (mode === 'preview' && containerRef.current) {
        containerRef.current.removeEventListener('mouseleave', onPointerLeave);
      }
      if (mode === 'fullscreen') {
        window.removeEventListener('deviceorientation', onOrientation);
      }
    };
  }, [enableParallax, mode, effectiveAnimation]);

  // Environmental 3D particle canvas engine (Rain / Dust Motes / Fireflies / City Bokeh)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (effectiveAnimation <= 0.02) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let width = 0;
    let height = 0;
    const dpr = customization.performanceMode
      ? 1
      : Math.min(window.devicePixelRatio || 1, 1.75);

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      width = Math.max(1, w);
      height = Math.max(1, h);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const baseDensity =
      theme.effectType === 'rain'
        ? mode === 'preview'
          ? 70
          : 120
        : theme.effectType === 'bokeh'
        ? 26
        : 48;

    const densityScale =
      (customization.performanceMode ? 0.45 : 1) *
      (0.35 + effectiveAnimation * 0.85);
    const count = Math.max(8, Math.round(baseDensity * densityScale));

    const particles: Particle[] = Array.from({ length: count }, () => {
      const depth = 0.3 + Math.random() * 0.7;
      if (theme.effectType === 'rain') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: -1.4 * depth,
          vy: (9 + Math.random() * 8) * depth,
          size: 12 + Math.random() * 20 * depth,
          alpha: (0.14 + Math.random() * 0.28) * depth,
          depth,
          phase: Math.random() * Math.PI * 2,
          hue: 'cool',
        };
      }
      if (theme.effectType === 'bokeh') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -0.15 - Math.random() * 0.25,
          size: (8 + Math.random() * 22) * (mode === 'preview' ? 0.55 : 1),
          alpha: 0.05 + Math.random() * 0.14,
          depth,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() > 0.45 ? 'cool' : 'warm',
        };
      }
      if (theme.effectType === 'fireflies') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: -0.25 - Math.random() * 0.45,
          size: (1.5 + Math.random() * 3.2) * depth,
          alpha: 0.25 + Math.random() * 0.55,
          depth,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() > 0.25 ? 'warm' : 'cool',
        };
      }
      // Floating dust motes
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: -0.12 - Math.random() * 0.28,
        size: (1 + Math.random() * 2.2) * depth,
        alpha: 0.14 + Math.random() * 0.32,
        depth,
        phase: Math.random() * Math.PI * 2,
        hue: Math.random() > 0.2 ? 'warm' : 'white',
      };
    });

    let rafId = 0;
    let lastFrameTime = 0;
    const minFrameInterval = customization.performanceMode ? 33 : 16;

    const renderFrame = (time: number) => {
      if (document.visibilityState === 'hidden') {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      if (time - lastFrameTime < minFrameInterval) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      lastFrameTime = time;

      ctx.clearRect(0, 0, width, height);

      const intensity = 0.45 + effectiveAnimation * 0.65;

      for (const p of particles) {
        p.phase += 0.025;
        p.x += p.vx * intensity;
        p.y += p.vy * intensity;

        if (theme.effectType === 'rain') {
          if (p.y > height + 40) {
            p.y = -40;
            p.x = Math.random() * (width + 120);
          }
          if (p.x < -40) {
            p.x = width + 20;
          }

          ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha * intensity})`;
          ctx.lineWidth = 0.8 + p.depth * 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.4, p.y + p.size);
          ctx.stroke();
        } else {
          // Gentle horizontal sway for dust / fireflies / bokeh
          p.x += Math.sin(p.phase) * 0.16 * intensity;

          if (p.y < -30) {
            p.y = height + 30;
            p.x = Math.random() * width;
          }
          if (p.x < -30) p.x = width + 30;
          if (p.x > width + 30) p.x = -30;

          const pulse = 0.65 + 0.35 * Math.sin(p.phase * 1.4);
          const alpha = p.alpha * pulse * intensity;

          if (theme.effectType === 'bokeh') {
            const color =
              p.hue === 'warm'
                ? `rgba(251, 191, 36, ${alpha})`
                : `rgba(129, 140, 248, ${alpha})`;
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            grad.addColorStop(0, color);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const rgb =
              p.hue === 'warm'
                ? '253, 224, 150'
                : p.hue === 'cool'
                ? '165, 180, 252'
                : '241, 245, 249';

            // Soft outer halo for fireflies/dust
            if (theme.effectType === 'fireflies' || p.size > 1.8) {
              const haloRadius = p.size * (theme.effectType === 'fireflies' ? 3.5 : 2.2);
              const grad = ctx.createRadialGradient(
                p.x,
                p.y,
                0,
                p.x,
                p.y,
                haloRadius
              );
              grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
              grad.addColorStop(1, `rgba(${rgb}, 0)`);
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    theme.id,
    theme.effectType,
    effectiveAnimation,
    customization.performanceMode,
    mode,
  ]);

  const wrapperClass =
    mode === 'fullscreen'
      ? `fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#06070b] ${className}`
      : `relative w-full h-full overflow-hidden bg-[#06070b] ${className}`;

  const filterStyle = `brightness(${customization.brightness}) blur(${customization.blurPx}px)`;
  const glowOpacity = 0.45 + effectiveAnimation * 0.55;

  return (
    <div ref={containerRef} className={wrapperClass} aria-hidden="true">
      {/* Plane 0: 3D Depth Artwork Layer */}
      <div
        ref={backdropLayerRef}
        className="absolute inset-[-3%] will-change-transform transition-opacity duration-500"
        style={{ transform: 'translate3d(0,0,0) scale(1.06)' }}
      >
        {!imageFailed ? (
          <img
            src={resolvedImageSrc}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            style={{ filter: filterStyle }}
            className="w-full h-full object-cover object-center transition-[filter] duration-300"
          />
        ) : (
          <div
            style={{ filter: filterStyle }}
            className="w-full h-full bg-[radial-gradient(ellipse_at_top_right,_rgba(79,70,229,0.28),_transparent_58%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.16),_transparent_50%),linear-gradient(180deg,_#090c15_0%,_#05060a_100%)]"
          />
        )}
      </div>

      {/* Plane 1: Volumetric Ambient Lamp & Moonlight Cones */}
      <div
        ref={lightingLayerRef}
        className="absolute inset-[-4%] pointer-events-none will-change-transform"
        style={{ opacity: glowOpacity }}
      >
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at ${theme.lampPosition.x} ${theme.lampPosition.y}, ${theme.lampColor} 0%, transparent 44%), radial-gradient(circle at ${theme.secondaryGlowPosition.x} ${theme.secondaryGlowPosition.y}, ${theme.secondaryGlowColor} 0%, transparent 50%)`,
          }}
        />
      </div>

      {/* Plane 2: Foreground 3D Atmospheric Particle Canvas */}
      <div
        ref={foregroundLayerRef}
        className="absolute inset-[-2%] pointer-events-none will-change-transform"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Plane 3: Tunable Darkness & Contrast Scrim for Text Readability */}
      <div
        className="absolute inset-0 pointer-events-none transition-colors duration-200"
        style={{
          backgroundColor: `rgba(6, 7, 11, ${customization.darknessOverlay})`,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            mode === 'fullscreen'
              ? 'linear-gradient(90deg, rgba(6,7,11,0.72) 0%, rgba(6,7,11,0.30) 50%, rgba(6,7,11,0.45) 100%), radial-gradient(circle at 50% 45%, transparent 30%, rgba(6,7,11,0.68) 100%)'
              : 'radial-gradient(circle at 50% 45%, transparent 35%, rgba(6,7,11,0.58) 100%)',
        }}
      />
    </div>
  );
};
