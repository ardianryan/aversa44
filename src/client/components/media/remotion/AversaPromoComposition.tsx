import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { MediaSponsor } from '../../../types.ts';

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
}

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
}) => {
  const resolveAsset = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${assetBaseUrl}${url}`;
  };
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const isLandscape = width > height;

  const activeSponsors = sponsors.filter((s) => s.is_active);
  const topSponsors = activeSponsors.slice(0, 8);
  const padX = Math.round(width * 0.065);
  const padY = Math.round(height * 0.055);

  const logoSize = Math.round(Math.min(width, height) * 0.065);
  const hasSpotlight = Boolean(spotlightLogoUrl || spotlightName);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#1A021D',
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        color: '#FFF5D6',
        overflow: 'hidden',
      }}
    >
      {/* Backdrop Image */}
      <img
        src={photoDataUrl || resolveAsset(backdropSrc)}
        alt=""
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: photoDataUrl ? 0.55 : 0.88,
          scale: `${interpolate(frame, [0, 6 * fps], [1, 1.045], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })}`,
        }}
      />

      {/* Royal Plum Atmospheric Overlay */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(26,2,29,0.84) 0%, rgba(26,2,29,0.52) 45%, rgba(20,1,23,0.94) 100%)',
        }}
      />

      {/* Gold Perimeter Frame */}
      <div
        style={{
          position: 'absolute',
          inset: Math.round(Math.min(width, height) * 0.022),
          borderRadius: Math.round(Math.min(width, height) * 0.03),
          border: '2px solid rgba(245, 197, 56, 0.45)',
          pointerEvents: 'none',
        }}
      />

      {/* Main Layout Container */}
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
        {/* Top AVERSA 44 Identity Lockup */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            opacity: interpolate(frame, [0, 0.5 * fps], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(logoSize * 0.32) }}>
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
                padding: `${Math.round(logoSize * 0.16)}px ${Math.round(logoSize * 0.42)}px`,
                borderRadius: 999,
                backgroundColor: '#310603',
                border: '1.5px solid rgba(245, 197, 56, 0.7)',
                color: '#F5C538',
                fontSize: Math.round(Math.min(width, height) * 0.021),
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              {badgeText}
            </div>
          )}
        </div>

        {/* Center Hero + Spotlight Sponsor Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: isLandscape && hasSpotlight ? 'row' : 'column',
            alignItems: isLandscape && hasSpotlight ? 'center' : 'flex-start',
            justifyContent: 'center',
            gap: Math.round(Math.min(width, height) * 0.032),
            margin: 'auto 0',
          }}
        >
          {hasSpotlight && (
            <div
              style={{
                backgroundColor: spotlightBoxed === false ? 'rgba(37, 4, 40, 0.92)' : '#FFF9EC',
                border: '2.5px solid #F5C538',
                borderRadius: Math.round(Math.min(width, height) * 0.026),
                padding: `${Math.round(Math.min(width, height) * 0.026)}px ${Math.round(Math.min(width, height) * 0.04)}px`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 16px 36px rgba(0, 0, 0, 0.45)',
                scale: `${interpolate(frame, [0.15 * fps, 0.85 * fps], [0.9, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.spring({ damping: 200 }),
                  output: 'perceptual-scale',
                })}`,
                opacity: interpolate(frame, [0.1 * fps, 0.6 * fps], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
              }}
            >
              {spotlightLogoUrl && (
                <img
                  src={resolveAsset(spotlightLogoUrl)}
                  alt={spotlightName || 'Partner'}
                  style={{
                    height: Math.round(Math.min(width, height) * (isPortrait ? 0.11 : 0.12)),
                    maxWidth: Math.round(width * 0.56),
                    objectFit: 'contain',
                  }}
                />
              )}
              {spotlightName && (
                <div
                  style={{
                    fontSize: Math.round(Math.min(width, height) * 0.019),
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
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                fontFamily: '"Cinzel", Georgia, serif',
                fontWeight: 900,
                fontSize: Math.round(Math.min(width, height) * (isPortrait ? 0.062 : 0.056)),
                lineHeight: 1.12,
                color: '#F7D160',
                textShadow: '0 4px 18px rgba(0,0,0,0.65)',
                opacity: interpolate(frame, [0.2 * fps, 0.75 * fps], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.16, 1, 0.3, 1),
                }),
                translate: interpolate(frame, [0.2 * fps, 0.75 * fps], ['0px 18px', '0px 0px'], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.spring({ damping: 200 }),
                }),
              }}
            >
              {headline}
            </h1>

            {subheadline && (
              <p
                style={{
                  margin: `${Math.round(Math.min(width, height) * 0.02)}px 0 0 0`,
                  fontSize: Math.round(Math.min(width, height) * 0.029),
                  lineHeight: 1.4,
                  fontWeight: 600,
                  color: '#FFF5D6',
                  opacity: interpolate(frame, [0.35 * fps, 0.9 * fps], [0, 0.95], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  }),
                }}
              >
                {subheadline}
              </p>
            )}

            {ctaText && (
              <div
                style={{
                  marginTop: Math.round(Math.min(width, height) * 0.028),
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: `${Math.round(Math.min(width, height) * 0.015)}px ${Math.round(Math.min(width, height) * 0.032)}px`,
                  borderRadius: 14,
                  background: 'linear-gradient(90deg, #E09D17 0%, #F5C538 55%, #F7D160 100%)',
                  color: '#310603',
                  fontSize: Math.round(Math.min(width, height) * 0.024),
                  fontWeight: 900,
                  boxShadow: '0 8px 24px rgba(245, 197, 56, 0.3)',
                  opacity: interpolate(frame, [0.5 * fps, 1.0 * fps], [0, 1], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  }),
                }}
              >
                {ctaText}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Persistent All-Sponsors + Official Media Partner Ribbon */}
        {includeSponsors && (topSponsors.length > 0 || officialMediaLogoUrl) && (
          <div
            style={{
              borderRadius: Math.round(Math.min(width, height) * 0.02),
              backgroundColor: 'rgba(20, 1, 23, 0.88)',
              border: '1.5px solid rgba(245, 197, 56, 0.35)',
              padding: `${Math.round(Math.min(width, height) * 0.016)}px ${Math.round(Math.min(width, height) * 0.024)}px`,
              display: 'flex',
              flexDirection: 'column',
              gap: Math.round(Math.min(width, height) * 0.01),
              opacity: interpolate(frame, [0.45 * fps, 1.0 * fps], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: Math.round(Math.min(width, height) * 0.015),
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
                gap: Math.round(Math.min(width, height) * 0.018),
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: Math.round(Math.min(width, height) * 0.018) }}>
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
                        height: Math.round(Math.min(width, height) * 0.042),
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
                    height: Math.round(Math.min(width, height) * 0.045),
                    maxWidth: Math.round(width * 0.2),
                    objectFit: 'contain',
                  }}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
