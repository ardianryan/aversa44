import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { MediaSponsor } from '../../../types.ts';

export type RemotionCameraStyle = 'royal_orbit' | 'dynamic_punch';

export interface AversaPromoProps {
  headline: string;
  subheadline: string;
  badgeText: string;
  ctaText: string;
  countdownText?: string;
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
    leftPct: 12,
    topPct: 20,
    sizeRatio: 0.085,
    baseRotateDeg: -12,
    driftAmp: 16,
    phase: 0.4,
    opacity: 0.28,
  },
  {
    id: 'ticket',
    src: '/assets/brandkit/item-golden-ticket-badge.svg',
    leftPct: 76,
    topPct: 22,
    sizeRatio: 0.09,
    baseRotateDeg: 14,
    driftAmp: 18,
    phase: 1.7,
    opacity: 0.28,
  },
  {
    id: 'lollipop',
    src: '/assets/brandkit/item-swirl-lollipop.svg',
    leftPct: 80,
    topPct: 68,
    sizeRatio: 0.088,
    baseRotateDeg: -10,
    driftAmp: 15,
    phase: 2.9,
    opacity: 0.25,
  },
  {
    id: 'bonbon',
    src: '/assets/brandkit/item-wrapped-bonbon-pink.svg',
    leftPct: 10,
    topPct: 69,
    sizeRatio: 0.075,
    baseRotateDeg: 15,
    driftAmp: 14,
    phase: 4.1,
    opacity: 0.24,
  },
];

// ReactBits-inspired deterministic animated 4-point sparkle stars
const ANIMATED_SPARKLES = Array.from({ length: 26 }, (_, i) => {
  const palette = ['#FDF39D', '#F5C538', '#A0D9CA', '#F5B8CB'];
  return {
    id: i,
    xPct: ((i * 41 + 9) % 88) + 6,
    yPct: ((i * 59 + 13) % 84) + 8,
    sizePx: 14 + (i % 4) * 8,
    cycleSec: 1.8 + (i % 5) * 0.45,
    phase: i * 0.63,
    driftSpeed: 12 + (i % 4) * 6,
    color: palette[i % palette.length]!,
  };
});

const FOREGROUND_BOKEH = [
  { xPct: 10, yPct: 14, sizeRatio: 0.14, phase: 0.2, color: 'rgba(245, 197, 56, 0.12)' },
  { xPct: 88, yPct: 28, sizeRatio: 0.17, phase: 1.4, color: 'rgba(13, 148, 136, 0.14)' },
  { xPct: 14, yPct: 82, sizeRatio: 0.15, phase: 2.7, color: 'rgba(245, 184, 203, 0.11)' },
  { xPct: 86, yPct: 80, sizeRatio: 0.15, phase: 3.9, color: 'rgba(253, 243, 157, 0.11)' },
];

export const AversaPromoComposition: React.FC<AversaPromoProps> = ({
  headline,
  subheadline,
  badgeText,
  ctaText,
  countdownText,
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
  const isPortrait = height > width;
  const isLandscape = width > height;
  const minDim = Math.min(width, height);
  const padX = Math.round(width * 0.065);
  const padY = Math.round(height * 0.052);
  const logoSize = Math.round(minDim * 0.062);

  const activeSponsors = sponsors.filter((s) => s.is_active);
  const primarySponsors = activeSponsors.slice(0, 3);
  const supportingSponsors = activeSponsors.slice(3);
  const hasSpotlight = Boolean(spotlightLogoUrl || spotlightName);
  const hasCountdown = Boolean(countdownText && countdownText.trim().length > 0 && !hasSpotlight);

  // --- Background-Only 3D Camera Parallax (zero foreground wobble, overscanned -20% so no black edges) ---
  const f1 = Math.round(0.25 * durationInFrames);
  const f2 = Math.round(0.55 * durationInFrames);
  const f3 = Math.round(0.82 * durationInFrames);
  const f4 = durationInFrames;
  const isPunch = cameraStyle === 'dynamic_punch';

  const beatCycle = (tSec * 2) % 1;
  const beatPulse = isPunch ? Math.pow(Math.max(0, 1 - beatCycle * 3.0), 2) * 0.025 : 0;

  const bgCamRotateY = interpolate(
    frame,
    [0, f1, f2, f3, f4],
    isPunch ? [-6.5, 5.5, -5.0, 3.5, 0] : [-5.0, 4.0, -3.0, 2.0, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.25, 0.9, 0.3, 1),
    }
  );
  const bgCamRotateX = interpolate(
    frame,
    [0, f1, f2, f3, f4],
    isPunch ? [4.0, -2.5, 3.0, -1.8, 0] : [3.2, -1.8, 2.0, -1.0, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.25, 0.9, 0.3, 1),
    }
  );
  const bgCamZ =
    interpolate(
      frame,
      [0, f1, f2, f3, f4],
      isPunch ? [-50, 22, -12, 26, 0] : [-36, 16, -6, 18, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      }
    ) +
    beatPulse * 480;

  const bgParallaxX = -bgCamRotateY * 5.5;
  const bgParallaxY = bgCamRotateX * 4.5;
  const midParallaxX = -bgCamRotateY * 11;
  const midParallaxY = bgCamRotateX * 8;

  // --- Foreground Crisp Entrances (100% stable, zero camera tilt/JJ shake) ---
  const lockupOpacity = interpolate(frame, [0, Math.round(0.45 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const lockupY = interpolate(frame, [0, Math.round(0.6 * fps)], [-14, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 200 }),
  });

  const cardStart = Math.round(0.12 * durationInFrames);
  const cardEnter = interpolate(frame, [cardStart, cardStart + Math.round(0.85 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 185 }),
  });
  const cardSheenPos = ((tSec * 0.44) % 1.8) - 0.4;

  const headlineWords = (headline || '').trim().split(/\s+/).filter(Boolean);
  const textStartFrame = Math.round(0.26 * durationInFrames);
  const subStartFrame =
    textStartFrame + Math.min(6, headlineWords.length) * Math.round(0.075 * fps) + Math.round(0.1 * fps);
  const ctaStartFrame = subStartFrame + Math.round(0.24 * fps);

  const subOpacity = interpolate(frame, [subStartFrame, subStartFrame + Math.round(0.5 * fps)], [0, 0.96], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const subY = interpolate(frame, [subStartFrame, subStartFrame + Math.round(0.6 * fps)], [16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 200 }),
  });

  const ctaScale = interpolate(frame, [ctaStartFrame, ctaStartFrame + Math.round(0.7 * fps)], [0.88, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.spring({ damping: 185 }),
  });
  const ctaOpacity = interpolate(frame, [ctaStartFrame, ctaStartFrame + Math.round(0.42 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ctaSweepPct = (((tSec * 0.55) % 1.8) - 0.4) * 100;

  const ribbonOpacity = interpolate(
    frame,
    [Math.round(0.16 * durationInFrames), Math.round(0.16 * durationInFrames) + Math.round(0.65 * fps)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const finaleGlow = interpolate(frame, [f3, f4], [0.28, 0.48], {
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
      }}
    >
      {/* 1) BACKGROUND-ONLY 3D PERSPECTIVE PARALLAX STAGE (Overscanned -20% so edge never clips) */}
      <div
        style={{
          position: 'absolute',
          inset: '-20%',
          perspective: '1450px',
          pointerEvents: 'none',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transformStyle: 'preserve-3d',
            transform: `translate3d(0px, 0px, ${bgCamZ.toFixed(1)}px) rotateX(${bgCamRotateX.toFixed(2)}deg) rotateY(${bgCamRotateY.toFixed(2)}deg)`,
          }}
        >
          {/* Layer 0: Velvet Stardust Backdrop + Rotating Burst Rays + Volumetric Lights */}
          <div
            style={{
              position: 'absolute',
              inset: '-6%',
              transform: `translate3d(${bgParallaxX.toFixed(1)}px, ${bgParallaxY.toFixed(1)}px, -220px) scale(${(1.22 + beatPulse * 0.5).toFixed(3)})`,
            }}
          >
            <img
              src={photoDataUrl || resolveAsset(backdropSrc)}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: photoDataUrl ? 0.55 : 0.94,
              }}
            />
            <img
              src={resolveAsset('/assets/brandkit/magic-burst-rays.svg')}
              alt=""
              style={{
                position: 'absolute',
                left: '50%',
                top: '45%',
                width: `${Math.round(Math.max(width, height) * 1.25)}px`,
                height: `${Math.round(Math.max(width, height) * 1.25)}px`,
                marginLeft: `${-Math.round(Math.max(width, height) * 0.625)}px`,
                marginTop: `${-Math.round(Math.max(width, height) * 0.625)}px`,
                opacity: 0.16,
                rotate: `${(tSec * 5.5).toFixed(2)}deg`,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: `${(24 + Math.sin(tSec * 0.65) * 10).toFixed(1)}%`,
                top: `${(22 + Math.cos(tSec * 0.5) * 7).toFixed(1)}%`,
                width: '62%',
                height: '46%',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(245,197,56,0.22) 0%, rgba(245,197,56,0) 72%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                right: `${(14 + Math.cos(tSec * 0.6) * 9).toFixed(1)}%`,
                bottom: `${(20 + Math.sin(tSec * 0.55) * 8).toFixed(1)}%`,
                width: '56%',
                height: '42%',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(13,148,136,0.2) 0%, rgba(13,148,136,0) 72%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(20,1,23,0.82) 0%, rgba(26,2,29,0.46) 44%, rgba(13,1,15,0.94) 100%)',
              }}
            />
          </div>

          {/* Layer 1: Midground Floating Willy Wonka Brandkit Props + Stardust Arc + ReactBits Sparkles */}
          <div
            style={{
              position: 'absolute',
              inset: '14%',
              transform: `translate3d(${midParallaxX.toFixed(1)}px, ${midParallaxY.toFixed(1)}px, -90px)`,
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
                rotate: `${(-8 + Math.sin(tSec * 0.55) * 3.5).toFixed(2)}deg`,
              }}
            />

            {WILLY_WONKA_PROPS.map((prop) => {
              const floatY = Math.sin(tSec * 1.1 + prop.phase) * prop.driftAmp;
              const floatRot = prop.baseRotateDeg + Math.cos(tSec * 0.85 + prop.phase) * 4.5;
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

            {/* ReactBits-style Dynamic Animated Twinkling SVG Sparkles */}
            {ANIMATED_SPARKLES.map((sp) => {
              const cyclePos = ((tSec + sp.phase) % sp.cycleSec) / sp.cycleSec;
              // Smooth bell-curve twinkle (0 -> 1 -> 0) + slow vertical float + spin
              const twinkle = Math.sin(cyclePos * Math.PI);
              const sScale = 0.25 + twinkle * 0.95;
              const driftY = Math.sin(tSec * 0.9 + sp.phase) * sp.driftSpeed;
              const driftX = Math.cos(tSec * 0.7 + sp.phase) * (sp.driftSpeed * 0.5);
              const spinDeg = (tSec * 45 + sp.phase * 40) % 360;
              return (
                <svg
                  key={sp.id}
                  viewBox="0 0 24 24"
                  width={sp.sizePx}
                  height={sp.sizePx}
                  style={{
                    position: 'absolute',
                    left: `${sp.xPct}%`,
                    top: `${sp.yPct}%`,
                    opacity: twinkle * 0.9,
                    scale: `${sScale.toFixed(3)}`,
                    translate: `${driftX.toFixed(1)}px ${driftY.toFixed(1)}px`,
                    rotate: `${spinDeg.toFixed(1)}deg`,
                    filter: `drop-shadow(0 0 8px ${sp.color})`,
                  }}
                >
                  <path
                    d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z"
                    fill={sp.color}
                  />
                </svg>
              );
            })}

            {/* Background Soft Depth Bokeh */}
            {FOREGROUND_BOKEH.map((orb, idx) => {
              const size = Math.round(minDim * orb.sizeRatio);
              const driftY = Math.sin(tSec * 0.85 + orb.phase) * 16;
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
                    filter: 'blur(8px)',
                    translate: `0px ${driftY.toFixed(1)}px`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* 2) ROCK-SOLID FOREGROUND LAYER (Logos, Gold Frame, Spotlight Card, Text, CTA, Sponsor Ribbon NEVER wobble) */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          width: '100%',
          height: '100%',
        }}
      >
        {/* Top Theatrical Velvet Curtain Drape */}
        <img
          src={resolveAsset('/assets/brandkit/theater-curtain-drape.svg')}
          alt=""
          style={{
            position: 'absolute',
            top: -Math.round(height * 0.015),
            left: 0,
            width: '100%',
            height: Math.round(height * 0.068),
            objectFit: 'cover',
            opacity: 0.42,
            pointerEvents: 'none',
          }}
        />

        {/* Crisp Static Gold Perimeter Frame + Ornate Corners */}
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
              opacity: 0.78,
              transform: `scale(${c.scaleX}, ${c.scaleY})`,
              pointerEvents: 'none',
            }}
          />
        ))}

        {/* Main Content Stack */}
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
          }}
        >
          {/* Top AVERSA 44 Identity Lockup & Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              opacity: lockupOpacity,
              translate: `0px ${lockupY.toFixed(1)}px`,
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
                  backgroundColor: 'rgba(49, 6, 3, 0.94)',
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

          {/* Center Hero Stage */}
          <div
            style={{
              display: 'flex',
              flexDirection: isLandscape && hasSpotlight ? 'row' : 'column',
              alignItems: isLandscape && hasSpotlight ? 'center' : 'flex-start',
              justifyContent: 'center',
              gap: Math.round(minDim * 0.03),
              margin: 'auto 0',
            }}
          >
            {hasCountdown && (
              <div
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  alignSelf: isLandscape ? 'flex-start' : 'center',
                  borderRadius: Math.round(minDim * 0.026),
                  backgroundColor: 'rgba(49, 6, 3, 0.94)',
                  border: '2.5px solid #F5C538',
                  padding: `${Math.round(minDim * 0.022)}px ${Math.round(minDim * 0.048)}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  opacity: cardEnter,
                  translate: `0px ${((1 - cardEnter) * 24).toFixed(1)}px`,
                  scale: `${(0.92 + cardEnter * 0.08).toFixed(4)}`,
                  boxShadow: '0 22px 46px rgba(0, 0, 0, 0.55), 0 0 28px rgba(245, 197, 56, 0.22)',
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: '-25%',
                    bottom: '-25%',
                    left: `${(cardSheenPos * 100).toFixed(1)}%`,
                    width: '30%',
                    transform: 'skewX(-22deg)',
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(253,243,157,0.22) 50%, rgba(255,255,255,0) 100%)',
                    pointerEvents: 'none',
                  }}
                />
                <span
                  style={{
                    position: 'relative',
                    fontSize: Math.round(minDim * 0.017),
                    fontWeight: 800,
                    letterSpacing: '0.16em',
                    color: '#FDF39D',
                    textTransform: 'uppercase',
                  }}
                >
                  Menuju Puncak Acara
                </span>
                <span
                  style={{
                    position: 'relative',
                    fontFamily: '"Cinzel", "Playfair Display", Georgia, serif',
                    fontSize: Math.round(minDim * 0.115),
                    lineHeight: 1.0,
                    fontWeight: 900,
                    color: '#F7D160',
                    textShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
                  }}
                >
                  {countdownText}
                </span>
              </div>
            )}

            {hasSpotlight && (
              <div
                style={{
                  position: 'relative',
                  opacity: cardEnter,
                  translate: `0px ${((1 - cardEnter) * 24).toFixed(1)}px`,
                  scale: `${(0.92 + cardEnter * 0.08).toFixed(4)}`,
                }}
              >
                {/* Rock-Solid Spotlight Partner Card with Glass Specular Sheen */}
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
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '-25%',
                      bottom: '-25%',
                      left: `${(cardSheenPos * 100).toFixed(1)}%`,
                      width: '30%',
                      background:
                        'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.46) 50%, rgba(255,255,255,0) 100%)',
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

                {/* Subtle Floor Mirror Reflection under Spotlight Card */}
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
                    height: Math.round(minDim * 0.072),
                    overflow: 'hidden',
                    opacity: 0.25,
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

            {/* Kinetic Word-by-Word Headline + Subheadline + Shimmering CTA */}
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
                  const wStart = textStartFrame + idx * Math.round(0.075 * fps);
                  const wProgress = interpolate(frame, [wStart, wStart + Math.round(0.5 * fps)], [0, 1], {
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
                        translate: `0px ${((1 - wProgress) * 18).toFixed(1)}px`,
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

          {/* Bottom Persistent All-Sponsors + Official Media Partner Ribbon (Aligned with Canvas Tier Hierarchy) */}
          {includeSponsors && (activeSponsors.length > 0 || officialMediaLogoUrl) && (
            <div
              style={{
                borderRadius: Math.round(minDim * 0.018),
                backgroundColor: 'rgba(26, 2, 29, 0.92)',
                border: `1.5px solid rgba(245, 197, 56, ${(0.42 + finaleGlow * 0.35).toFixed(2)})`,
                padding: `${Math.round(minDim * 0.016)}px ${Math.round(minDim * 0.022)}px`,
                display: 'flex',
                flexDirection: isLandscape ? 'row' : 'column',
                alignItems: 'stretch',
                gap: Math.round(minDim * 0.014),
                opacity: ribbonOpacity,
                boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
              }}
            >
              {activeSponsors.length > 0 && (
                <div
                  style={{
                    flex: isLandscape ? '1 1 68%' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: Math.round(minDim * 0.01),
                  }}
                >
                  <div
                    style={{
                      fontSize: Math.round(minDim * 0.016),
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: '#FDF39D',
                      textAlign: 'center',
                    }}
                  >
                    Didukung Oleh
                  </div>
                  {/* Primary Sponsors Row (Top 3 largest) */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-evenly',
                      gap: Math.round(minDim * 0.016),
                    }}
                  >
                    {primarySponsors.map((sp) => {
                      const useBox = Boolean(sp.boxed && !sp.dark_logo_url);
                      return (
                        <div
                          key={sp.id}
                          style={{
                            flex: 1,
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <div
                            style={{
                              padding: useBox ? `${Math.round(minDim * 0.006)}px ${Math.round(minDim * 0.012)}px` : 0,
                              borderRadius: Math.round(minDim * 0.01),
                              backgroundColor: useBox ? '#FFF5D6' : 'transparent',
                              border: useBox ? '1px solid rgba(245, 197, 56, 0.45)' : 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={resolveAsset(sp.dark_logo_url || sp.logo_url)}
                              alt={sp.name}
                              style={{
                                height: Math.round(minDim * 0.048),
                                maxWidth: Math.round(width * (isLandscape ? 0.16 : 0.23)),
                                objectFit: 'contain',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Supporting Sponsors Row (Centered smaller items) */}
                  {supportingSponsors.length > 0 && (
                    <div
                      style={{
                        width: '100%',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: `${Math.round(minDim * 0.01)}px ${Math.round(minDim * 0.018)}px`,
                      }}
                    >
                      {supportingSponsors.map((sp) => {
                        const useBox = Boolean(sp.boxed && !sp.dark_logo_url);
                        return (
                          <div
                            key={sp.id}
                            style={{
                              padding: useBox ? `${Math.round(minDim * 0.005)}px ${Math.round(minDim * 0.01)}px` : 0,
                              borderRadius: Math.round(minDim * 0.009),
                              backgroundColor: useBox ? '#FFF5D6' : 'transparent',
                              border: useBox ? '1px solid rgba(245, 197, 56, 0.4)' : 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={resolveAsset(sp.dark_logo_url || sp.logo_url)}
                              alt={sp.name}
                              style={{
                                height: Math.round(minDim * 0.036),
                                maxWidth: Math.round(width * (isLandscape ? 0.11 : 0.17)),
                                objectFit: 'contain',
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {officialMediaLogoUrl && (
                <div
                  style={{
                    flex: isLandscape ? '0 0 30%' : 'none',
                    borderTop: isLandscape ? 'none' : '1px solid rgba(245, 197, 56, 0.35)',
                    borderLeft: isLandscape ? '1px solid rgba(245, 197, 56, 0.45)' : 'none',
                    paddingTop: isLandscape ? 0 : Math.round(minDim * 0.01),
                    paddingLeft: isLandscape ? Math.round(minDim * 0.016) : 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: Math.round(minDim * 0.008),
                  }}
                >
                  <div
                    style={{
                      fontSize: Math.round(minDim * 0.015),
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: '#FDF39D',
                      textAlign: 'center',
                    }}
                  >
                    Official Media Partner
                  </div>
                  <img
                    src={resolveAsset(officialMediaLogoUrl)}
                    alt="Official Media Partner"
                    style={{
                      height: Math.round(minDim * (isLandscape ? 0.054 : 0.042)),
                      maxWidth: Math.round(width * (isLandscape ? 0.22 : 0.36)),
                      objectFit: 'contain',
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
