import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { MediaSponsor } from '../../../types.ts';

export type RemotionCameraStyle = 'royal_orbit' | 'dynamic_punch';

export interface AversaPromoProps {
  headline: string;
  subheadline: string;
  badgeText: string;
  ctaText: string;
  backdropSrc: string;
  photoDataUrl?: string;
  spotlightName?: string;
  spotlightLogoUrl?: string;
  spotlightBoxed?: boolean;
  includeSponsors: boolean;
  sponsors: MediaSponsor[];
  officialMediaLogoUrl?: string;
  assetBaseUrl?: string;
  cameraStyle?: RemotionCameraStyle;
}

interface FloatingPropSpec {
  id: string;
  src: string;
  leftPct: number;
  topPct: number;
  sizeRatio: number;
  baseRotateDeg: number;
  driftAmp: number;
  phase: number;
  opacity: number;
}

const WILLY_WONKA_PROPS: FloatingPropSpec[] = [
  {
    id: 'tophat',
    src: '/assets/brandkit/item-magic-top-hat.svg',
    leftPct: 6,
    topPct: 16,
    sizeRatio: 0.085,
    baseRotateDeg: -14,
    driftAmp: 14,
    phase: 0.4,
    opacity: 0.24,
  },
  {
    id: 'ticket',
    src: '/assets/brandkit/item-golden-ticket-badge.svg',
    leftPct: 79,
    topPct: 18,
    sizeRatio: 0.09,
    baseRotateDeg: 16,
    driftAmp: 16,
    phase: 1.7,
    opacity: 0.25,
  },
  {
    id: 'lollipop',
    src: '/assets/brandkit/item-swirl-lollipop.svg',
    leftPct: 83,
    topPct: 67,
    sizeRatio: 0.088,
    baseRotateDeg: -12,
    driftAmp: 15,
    phase: 2.9,
    opacity: 0.22,
  },
  {
    id: 'bonbon',
    src: '/assets/brandkit/item-wrapped-bonbon-pink.svg',
    leftPct: 5,
    topPct: 69,
    sizeRatio: 0.075,
    baseRotateDeg: 18,
    driftAmp: 12,
    phase: 4.1,
    opacity: 0.22,
  },
  {
    id: 'stars',
    src: '/assets/brandkit/item-stardust-sparkle-stars.svg',
    leftPct: 45,
    topPct: 13,
    sizeRatio: 0.065,
    baseRotateDeg: 4,
    driftAmp: 10,
    phase: 5.2,
    opacity: 0.28,
  },
];

const GOLD_DUST_NODES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  xPct: ((i * 37 + 11) % 92) + 4,
  yPct: ((i * 53 + 17) % 86) + 7,
  sizePx: 4 + (i % 5) * 3,
  speed: 0.45 + (i % 4) * 0.22,
  phase: i * 0.85,
  alpha: 0.25 + (i % 4) * 0.14,
}));

const FOREGROUND_BOKEH = [
  { xPct: 8, yPct: 10, sizeRatio: 0.14, phase: 0.2, color: 'rgba(245, 197, 56, 0.14)' },
  { xPct: 88, yPct: 26, sizeRatio: 0.18, phase: 1.4, color: 'rgba(13, 148, 136, 0.14)' },
  { xPct: 12, yPct: 84, sizeRatio: 0.16, phase: 2.7, color: 'rgba(245, 184, 203, 0.12)' },
  { xPct: 86, yPct: 82, sizeRatio: 0.15, phase: 3.9, color: 'rgba(253, 243, 157, 0.12)' },
  { xPct: 52, yPct: 92, sizeRatio: 0.13, phase: 5.0, color: 'rgba(245, 197, 56, 0.1)' },
];

export const AversaPromoComposition: React.FC<AversaPromoProps> = ({
  headline,
  subheadline,
  badgeText,
  ctaText,
  backdropSrc,
  photoDataUrl,
  spotlightName,
  spotlightLogoUrl,
  spotlightBoxed,
  includeSponsors,
  sponsors,
  officialMediaLogoUrl,
  assetBaseUrl = '',
  cameraStyle = 'royal_orbit',
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();

  const resolveAsset = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${assetBaseUrl}${url}`;
  };

  const tSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const isPortrait = height > width;
  const isLandscape = width > height;
  const minDim = Math.min(width, height);
  const padX = Math.round(width * 0.065);
  const padY = Math.round(height * 0.052);
  const logoSize = Math.round(minDim * 0.062);

  const activeSponsors = sponsors.filter((s) => s.is_active);
  const topSponsors = activeSponsors.slice(0, 8);
  const hasSpotlight = Boolean(spotlightLogoUrl || spotlightName);

  // --- 3D Camera Rig Keyframes (4 Acts across 10s / 600f @ 60fps) ---
  // Scaled by time fraction so it works smoothly at any fps or duration.
  const f1 = Math.round(0.22 * durationInFrames); // ~2.2s end of Act 1
  const f2 = Math.round(0.52 * durationInFrames); // ~5.2s end of Act 2
  const f3 = Math.round(0.8 * durationInFrames);  // ~8.0s end of Act 3
  const f4 = durationInFrames;

  const isPunch = cameraStyle === 'dynamic_punch';
  const beatCycle = (tSec * 2) % 1; // 120 BPM (0.5s beat)
  const beatPunch = isPunch
    ? Math.pow(Math.max(0, 1 - beatCycle * 3.2), 2) * 0.028
    : 0;

  const camRotateY = interpolate(
    frame,
    [0, f1, f2, f3, f4],
    isPunch ? [-11, 8, -7, 4, 0] : [-9, 7, -4, 3, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.25, 0.9, 0.3, 1),
    }
  );
  const camRotateX = interpolate(
    frame,
    [0, f1, f2, f3, f4],
    isPunch ? [7, -4, 4, -2, 0] : [5.5, -2.5, 2.2, -1.2, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.25, 0.9, 0.3, 1),
    }
  );
  const camRotateZ = interpolate(
    frame,
    [0, f1, f2, f3, f4],
    isPunch ? [-2.2, 1.8, -1.5, 1.0, 0] : [-1.2, 0.9, -0.7, 0.4, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const camZ =
    interpolate(
      frame,
      [0, f1, f2, f3, f4],
      isPunch ? [-140, 28, 12, 34, 0] : [-110, 22, 8, 20, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      }
    ) +
    beatPunch * 900;

  // Parallax shifts derived smoothly from camera orbit
  const bgParallaxX = -camRotateY * 4.5;
  const bgParallaxY = camRotateX * 3.5;
  const midParallaxX = -camRotateY * 9;
  const midParallaxY = camRotateX * 6;
  const fgParallaxX = camRotateY * 14;
  const fgParallaxY = -camRotateX * 10;

  // --- Act Entrances ---
  // Act 1: Top Lockup & Badge
  const lockupOpacity = interpolate(frame, [0, 0.55 * fps], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const lockupScale = interpolate(frame, [0, 0.75 * fps], [0.88, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 180 }),
  });

  // Act 2: Spotlight 3D Partner Card + Specular Glass Sheen + Floor Reflection
  const cardStart = Math.round(0.14 * durationInFrames);
  const cardEnter = interpolate(frame, [cardStart, cardStart + Math.round(0.95 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 165 }),
  });
  const cardTiltY = interpolate(
    frame,
    [cardStart, f2, f3, f4],
    [18, -8, 4, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.2, 0.9, 0.25, 1) }
  );
  const cardTiltX = Math.sin(tSec * 1.4) * 2.5;
  const cardSheenPos = ((tSec * 0.42) % 1.8) - 0.4; // Diagonal glass sweep across card

  // Act 3: Kinetic Word-by-Word Headline + Subheadline + CTA Orbit
  const headlineWords = (headline || '').trim().split(/\s+/).filter(Boolean);
  const textStartFrame = Math.round(0.32 * durationInFrames);
  const subStartFrame = textStartFrame + Math.min(6, headlineWords.length) * Math.round(0.08 * fps) + Math.round(0.12 * fps);
  const ctaStartFrame = subStartFrame + Math.round(0.28 * fps);

  const subOpacity = interpolate(frame, [subStartFrame, subStartFrame + Math.round(0.55 * fps)], [0, 0.96], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const subY = interpolate(frame, [subStartFrame, subStartFrame + Math.round(0.65 * fps)], [18, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 200 }),
  });

  const ctaScale = interpolate(frame, [ctaStartFrame, ctaStartFrame + Math.round(0.75 * fps)], [0.82, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 160 }),
  });
  const ctaOpacity = interpolate(frame, [ctaStartFrame, ctaStartFrame + Math.round(0.45 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ctaSweepPct = (((tSec * 0.55) % 1.8) - 0.4) * 100;

  // Act 4: Bottom All-Sponsors Ribbon Reveal + Finale Glow
  const ribbonStart = Math.round(0.18 * durationInFrames);
  const ribbonOpacity = interpolate(frame, [ribbonStart, ribbonStart + Math.round(0.75 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const finaleGlow = interpolate(frame, [f3, f4], [0.22, 0.42], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#140117',
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        color: '#FFF5D6',
        overflow: 'hidden',
        perspective: '1450px',
      }}
    >
      {/* 3D Camera Rig Container */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transform: `translate3d(0px, 0px, ${camZ.toFixed(1)}px) rotateX(${camRotateX.toFixed(2)}deg) rotateY(${camRotateY.toFixed(2)}deg) rotateZ(${camRotateZ.toFixed(2)}deg)`,
        }}
      >
        {/* LAYER 0: Deep Velvet Stage Backdrop + Rotating Burst Rays + Volumetric Lights */}
        <div
          style={{
            position: 'absolute',
            inset: '-14%',
            transform: `translate3d(${bgParallaxX.toFixed(1)}px, ${bgParallaxY.toFixed(1)}px, -320px) scale(${(1.26 + beatPunch * 0.6).toFixed(3)})`,
          }}
        >
          <img
            src={photoDataUrl || resolveAsset(backdropSrc)}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: photoDataUrl ? 0.55 : 0.92,
            }}
          />

          {/* Willy Wonka Magic Burst Rays rotating gently */}
          <img
            src={resolveAsset('/assets/brandkit/magic-burst-rays.svg')}
            alt=""
            style={{
              position: 'absolute',
              left: '50%',
              top: '44%',
              width: `${Math.round(Math.max(width, height) * 1.15)}px`,
              height: `${Math.round(Math.max(width, height) * 1.15)}px`,
              marginLeft: `${-Math.round(Math.max(width, height) * 0.575)}px`,
              marginTop: `${-Math.round(Math.max(width, height) * 0.575)}px`,
              opacity: 0.16,
              rotate: `${(tSec * 6).toFixed(2)}deg`,
              pointerEvents: 'none',
            }}
          />

          {/* Volumetric Dual Spotlights (Royal Gold & Natamata Teal) */}
          <div
            style={{
              position: 'absolute',
              left: `${(24 + Math.sin(tSec * 0.7) * 12).toFixed(1)}%`,
              top: `${(18 + Math.cos(tSec * 0.5) * 8).toFixed(1)}%`,
              width: '62%',
              height: '46%',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(245,197,56,0.22) 0%, rgba(245,197,56,0) 72%)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: `${(10 + Math.cos(tSec * 0.6) * 10).toFixed(1)}%`,
              bottom: `${(18 + Math.sin(tSec * 0.55) * 9).toFixed(1)}%`,
              width: '56%',
              height: '42%',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(13,148,136,0.2) 0%, rgba(13,148,136,0) 72%)',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(20,1,23,0.82) 0%, rgba(26,2,29,0.44) 44%, rgba(13,1,15,0.94) 100%)',
            }}
          />
        </div>

        {/* LAYER 1: Midground Willy Wonka Confectionery Props + Floating Stardust Arcs */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate3d(${midParallaxX.toFixed(1)}px, ${midParallaxY.toFixed(1)}px, -130px)`,
            pointerEvents: 'none',
          }}
        >
          <img
            src={resolveAsset('/assets/brandkit/golden-stardust-arc-swoosh.png')}
            alt=""
            style={{
              position: 'absolute',
              left: '50%',
              top: '48%',
              width: `${Math.round(width * 1.05)}px`,
              marginLeft: `${-Math.round(width * 0.525)}px`,
              marginTop: `${-Math.round(height * 0.22)}px`,
              opacity: 0.34,
              rotate: `${(-8 + Math.sin(tSec * 0.6) * 4).toFixed(2)}deg`,
            }}
          />

          {WILLY_WONKA_PROPS.map((prop) => {
            const floatY = Math.sin(tSec * 1.15 + prop.phase) * prop.driftAmp;
            const floatRot = prop.baseRotateDeg + Math.cos(tSec * 0.9 + prop.phase) * 5;
            const sizePx = Math.round(minDim * prop.sizeRatio);
            return (
              <img
                key={prop.id}
                src={resolveAsset(prop.src)}
                alt=""
                style={{
                  position: 'absolute',
                  left: `${prop.leftPct}%`,
                  top: `${prop.topPct}%`,
                  width: sizePx,
                  height: sizePx,
                  objectFit: 'contain',
                  opacity: prop.opacity,
                  translate: `0px ${floatY.toFixed(1)}px`,
                  rotate: `${floatRot.toFixed(2)}deg`,
                  filter: 'drop-shadow(0 6px 14px rgba(245, 197, 56, 0.22))',
                }}
              />
            );
          })}

          {GOLD_DUST_NODES.map((dot) => {
            const dy = ((dot.yPct - (tSec / totalSec) * dot.speed * 28 + 100) % 92) + 4;
            const dx = dot.xPct + Math.sin(tSec * 1.4 + dot.phase) * 2.2;
            const pulseAlpha = dot.alpha * (0.65 + 0.35 * Math.sin(tSec * 2.4 + dot.phase));
            return (
              <div
                key={dot.id}
                style={{
                  position: 'absolute',
                  left: `${dx.toFixed(2)}%`,
                  top: `${dy.toFixed(2)}%`,
                  width: dot.sizePx,
                  height: dot.sizePx,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #FDF39D 0%, rgba(245,197,56,0.2) 70%, transparent 100%)',
                  opacity: pulseAlpha,
                }}
              />
            );
          })}
        </div>

        {/* LAYER 2: Crisp Foreground Hero Stage (translateZ(0)) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Subtle Top Theatrical Velvet Curtain Drape */}
          <img
            src={resolveAsset('/assets/brandkit/theater-curtain-drape.svg')}
            alt=""
            style={{
              position: 'absolute',
              top: -Math.round(height * 0.015),
              left: 0,
              width: '100%',
              height: Math.round(height * 0.07),
              objectFit: 'cover',
              opacity: 0.42,
              pointerEvents: 'none',
            }}
          />

          {/* Gold Perimeter Frame + Ornate Corners */}
          <div
            style={{
              position: 'absolute',
              inset: Math.round(minDim * 0.022),
              borderRadius: Math.round(minDim * 0.028),
              border: `2px solid rgba(245, 197, 56, ${finaleGlow.toFixed(2)})`,
              pointerEvents: 'none',
            }}
          />
          {[
            { left: Math.round(minDim * 0.026), top: Math.round(minDim * 0.026), scaleX: 1, scaleY: 1 },
            { right: Math.round(minDim * 0.026), top: Math.round(minDim * 0.026), scaleX: -1, scaleY: 1 },
            { left: Math.round(minDim * 0.026), bottom: Math.round(minDim * 0.026), scaleX: 1, scaleY: -1 },
            { right: Math.round(minDim * 0.026), bottom: Math.round(minDim * 0.026), scaleX: -1, scaleY: -1 },
          ].map((c, idx) => (
            <img
              key={idx}
              src={resolveAsset('/assets/brandkit/item-ornate-corner-filigree.svg')}
              alt=""
              style={{
                position: 'absolute',
                left: c.left,
                right: c.right,
                top: c.top,
                bottom: c.bottom,
                width: Math.round(minDim * 0.068),
                height: Math.round(minDim * 0.068),
                opacity: 0.72,
                transform: `scale(${c.scaleX}, ${c.scaleY})`,
                pointerEvents: 'none',
              }}
            />
          ))}

          {/* Main Content Layout */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              height: '100%',
              padding: `${padY}px ${padX}px`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Act 1: Top AVERSA 44 Identity Lockup & Badge */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                opacity: lockupOpacity,
                scale: `${lockupScale.toFixed(4)}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(logoSize * 0.3) }}>
                <img
                  src={resolveAsset('/assets/extracted/logo-sman1gedeg.png')}
                  alt="SMAN 1 Gedeg"
                  style={{ height: logoSize, width: 'auto', objectFit: 'contain' }}
                />
                <img
                  src={resolveAsset('/assets/png/aversa-logotype-horizontal.png')}
                  alt="AVERSA 44"
                  style={{ height: Math.round(logoSize * 0.82), width: 'auto', objectFit: 'contain' }}
                />
              </div>
              {badgeText && (
                <div
                  style={{
                    padding: `${Math.round(logoSize * 0.16)}px ${Math.round(logoSize * 0.38)}px`,
                    borderRadius: 999,
                    backgroundColor: 'rgba(49, 6, 3, 0.92)',
                    border: '1.5px solid rgba(245, 197, 56, 0.78)',
                    color: '#F5C538',
                    fontSize: Math.round(minDim * 0.02),
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
                  }}
                >
                  {badgeText}
                </div>
              )}
            </div>

            {/* Center Stage: Act 2 Spotlight 3D Card + Mirror Reflection + Act 3 Kinetic Headline & CTA */}
            <div
              style={{
                display: 'flex',
                flexDirection: isLandscape && hasSpotlight ? 'row' : 'column',
                alignItems: isLandscape && hasSpotlight ? 'center' : 'flex-start',
                justifyContent: 'center',
                gap: Math.round(minDim * 0.03),
                margin: 'auto 0',
                transformStyle: 'preserve-3d',
              }}
            >
              {hasSpotlight && (
                <div
                  style={{
                    position: 'relative',
                    transformStyle: 'preserve-3d',
                    opacity: cardEnter,
                    transform: `translate3d(0px, ${((1 - cardEnter) * 32).toFixed(1)}px, 36px) rotateY(${cardTiltY.toFixed(2)}deg) rotateX(${cardTiltX.toFixed(2)}deg) scale(${(0.88 + cardEnter * 0.12 + beatPunch * 0.4).toFixed(3)})`,
                  }}
                >
                  {/* Main 3D Spotlight Card */}
                  <div
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      backgroundColor: spotlightBoxed === false ? 'rgba(37, 4, 40, 0.94)' : '#FFF9EC',
                      border: '2.5px solid #F5C538',
                      borderRadius: Math.round(minDim * 0.026),
                      padding: `${Math.round(minDim * 0.024)}px ${Math.round(minDim * 0.038)}px`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 22px 46px rgba(0, 0, 0, 0.55), 0 0 28px rgba(245, 197, 56, 0.18)',
                    }}
                  >
                    {/* Animated Diagonal Glass Specular Sheen */}
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '-25%',
                        bottom: '-25%',
                        left: `${(cardSheenPos * 100).toFixed(1)}%`,
                        width: '32%',
                        background:
                          'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 100%)',
                        pointerEvents: 'none',
                      }}
                    />

                    {spotlightLogoUrl && (
                      <img
                        src={resolveAsset(spotlightLogoUrl)}
                        alt={spotlightName || 'Partner'}
                        style={{
                          position: 'relative',
                          height: Math.round(minDim * (isPortrait ? 0.105 : 0.115)),
                          maxWidth: Math.round(width * 0.54),
                          objectFit: 'contain',
                        }}
                      />
                    )}
                    {spotlightName && (
                      <div
                        style={{
                          position: 'relative',
                          fontSize: Math.round(minDim * 0.018),
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: spotlightBoxed === false ? '#F7D160' : '#310603',
                        }}
                      >
                        {spotlightName}
                      </div>
                    )}
                  </div>

                  {/* Floor Mirror Reflection under Spotlight Card (inspired by remotion-lyric-code) */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      marginTop: 6,
                      transform: 'scaleY(-1)',
                      transformOrigin: 'center top',
                      height: Math.round(minDim * 0.075),
                      overflow: 'hidden',
                      opacity: 0.28,
                      filter: 'blur(1.2px)',
                      WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, transparent 92%)',
                      maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, transparent 92%)',
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: spotlightBoxed === false ? 'rgba(37, 4, 40, 0.94)' : '#FFF9EC',
                        border: '2px solid #F5C538',
                        borderRadius: Math.round(minDim * 0.026),
                        padding: `${Math.round(minDim * 0.024)}px ${Math.round(minDim * 0.038)}px`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      {spotlightLogoUrl && (
                        <img
                          src={resolveAsset(spotlightLogoUrl)}
                          alt=""
                          style={{
                            height: Math.round(minDim * (isPortrait ? 0.105 : 0.115)),
                            maxWidth: Math.round(width * 0.54),
                            objectFit: 'contain',
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Act 3: Kinetic Word-by-Word Headline + Subheadline + Glowing CTA */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  marginTop: hasSpotlight && !isLandscape ? Math.round(minDim * 0.042) : 0,
                }}
              >
                <h1
                  style={{
                    margin: 0,
                    fontFamily: '"Cinzel", Georgia, serif',
                    fontWeight: 900,
                    fontSize: Math.round(minDim * (isPortrait ? 0.06 : 0.054)),
                    lineHeight: 1.12,
                    color: '#F7D160',
                    textShadow: '0 6px 24px rgba(0,0,0,0.72)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    columnGap: Math.round(minDim * 0.018),
                    rowGap: Math.round(minDim * 0.006),
                  }}
                >
                  {headlineWords.map((word, idx) => {
                    const wStart = textStartFrame + idx * Math.round(0.08 * fps);
                    const wProgress = interpolate(frame, [wStart, wStart + Math.round(0.55 * fps)], [0, 1], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                      easing: Easing.spring({ damping: 185 }),
                    });
                    return (
                      <span
                        key={`${word}-${idx}`}
                        style={{
                          display: 'inline-block',
                          opacity: wProgress,
                          translate: `0px ${((1 - wProgress) * 22).toFixed(1)}px`,
                          scale: `${(0.92 + wProgress * 0.08).toFixed(3)}`,
                        }}
                      >
                        {word}
                      </span>
                    );
                  })}
                </h1>

                {subheadline && (
                  <p
                    style={{
                      margin: `${Math.round(minDim * 0.02)}px 0 0 0`,
                      fontSize: Math.round(minDim * 0.028),
                      lineHeight: 1.42,
                      fontWeight: 600,
                      color: '#FFF5D6',
                      opacity: subOpacity,
                      translate: `0px ${subY.toFixed(1)}px`,
                    }}
                  >
                    {subheadline}
                  </p>
                )}

                {ctaText && (
                  <div
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      marginTop: Math.round(minDim * 0.028),
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: `${Math.round(minDim * 0.016)}px ${Math.round(minDim * 0.034)}px`,
                      borderRadius: 16,
                      background: 'linear-gradient(90deg, #E09D17 0%, #F5C538 55%, #F7D160 100%)',
                      color: '#310603',
                      fontSize: Math.round(minDim * 0.024),
                      fontWeight: 900,
                      boxShadow: '0 10px 28px rgba(245, 197, 56, 0.34)',
                      opacity: ctaOpacity,
                      scale: `${ctaScale.toFixed(4)}`,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${ctaSweepPct.toFixed(1)}%`,
                        width: '28%',
                        background:
                          'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)',
                        pointerEvents: 'none',
                      }}
                    />
                    <span style={{ position: 'relative' }}>{ctaText}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Act 4: Bottom Persistent All-Sponsors + Official Media Partner Ribbon */}
            {includeSponsors && (topSponsors.length > 0 || officialMediaLogoUrl) && (
              <div
                style={{
                  borderRadius: Math.round(minDim * 0.02),
                  backgroundColor: 'rgba(20, 1, 23, 0.9)',
                  border: `1.5px solid rgba(245, 197, 56, ${(0.32 + finaleGlow * 0.45).toFixed(2)})`,
                  padding: `${Math.round(minDim * 0.016)}px ${Math.round(minDim * 0.024)}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: Math.round(minDim * 0.01),
                  opacity: ribbonOpacity,
                  boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: Math.round(minDim * 0.015),
                    fontWeight: 800,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: '#F5C538',
                  }}
                >
                  <span>Didukung Oleh Sponsor &amp; Mitra Resmi</span>
                  {officialMediaLogoUrl && <span style={{ color: '#A0D9CA' }}>Official Media Partner</span>}
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: Math.round(minDim * 0.016),
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: Math.round(minDim * 0.016),
                    }}
                  >
                    {topSponsors.map((sp) => (
                      <div
                        key={sp.id}
                        style={{
                          padding: sp.boxed ? '4px 8px' : '2px 4px',
                          borderRadius: 8,
                          backgroundColor: sp.boxed ? '#FFF9EC' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <img
                          src={resolveAsset(sp.dark_logo_url || sp.logo_url)}
                          alt={sp.name}
                          style={{
                            height: Math.round(minDim * 0.042),
                            maxWidth: Math.round(width * 0.16),
                            objectFit: 'contain',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  {officialMediaLogoUrl && (
                    <img
                      src={resolveAsset(officialMediaLogoUrl)}
                      alt="Official Media Partner"
                      style={{
                        height: Math.round(minDim * 0.045),
                        maxWidth: Math.round(width * 0.2),
                        objectFit: 'contain',
                      }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* LAYER 3: Foreground Soft Depth-of-Field Bokeh Orbs (translateZ(+110px), blur(5px)) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate3d(${fgParallaxX.toFixed(1)}px, ${fgParallaxY.toFixed(1)}px, 110px)`,
            pointerEvents: 'none',
          }}
        >
          {FOREGROUND_BOKEH.map((orb, idx) => {
            const size = Math.round(minDim * orb.sizeRatio);
            const driftY = Math.sin(tSec * 0.9 + orb.phase) * 18;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${orb.xPct}%`,
                  top: `${orb.yPct}%`,
                  width: size,
                  height: size,
                  marginLeft: -Math.round(size / 2),
                  marginTop: -Math.round(size / 2),
                  borderRadius: '50%',
                  backgroundColor: orb.color,
                  filter: 'blur(6px)',
                  translate: `0px ${driftY.toFixed(1)}px`,
                }}
              />
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
