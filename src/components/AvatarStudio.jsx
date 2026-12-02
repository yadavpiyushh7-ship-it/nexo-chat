import React, { useMemo, useRef, useState } from 'react';
import { createAvatar } from '@dicebear/core';
import {
  avataaars,
  notionists,
  adventurer,
  bottts,
  funEmoji,
  botttsNeutral,
  thumbs,
} from '@dicebear/collection';
import multiavatar from '@multiavatar/multiavatar';
import { Shuffle, Upload, Trash2, Sparkles, Image as ImageIcon, Box } from 'lucide-react';

const ILLUSTRATED_STYLES = [
  { id: 'avataaars', label: 'Illustrated', style: avataaars },
  { id: 'notionists', label: 'Minimal', style: notionists },
  { id: 'adventurer', label: 'Youth', style: adventurer },
  { id: 'bottts', label: 'Tech Bots', style: bottts },
];

const BG_SWATCHES = ['#b6e3f4', '#c0aede', '#d1d4f9', '#ffd5dc', '#ffdfbf', '#00a884'];

const CURATED_SEEDS = [
  'NexoAlex', 'PiyushDev', 'ThorCode', 'AaravML', 'RiyaAI', 'KabirSys',
  'ZaraJS', 'VikramCPP', 'AnanyaUI', 'DevOpsMax', 'NehaSQL', 'RohanRust',
  'SanaCloud', 'ArjunWeb', 'MayaData', 'KaranAlgo', 'TaraCyber', 'NeilReact',
  'IshaanDB', 'DiyaAPI', 'SameerGo', 'KiaraTS', 'AdityaOS', 'MeeraNet',
];

function wrapInGlossy3DSphere(innerSvgMarkup, bgHex, uid) {
  const cleanBg = bgHex.startsWith('#') ? bgHex : `#${bgHex}`;
  // Extract inner elements from source SVG safely
  const viewBoxMatch = innerSvgMarkup.match(/viewBox=["']([^"']+)["']/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 231 231';
  const innerBody = innerSvgMarkup
    .replace(/^[\s\S]*?<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
      <radialGradient id="sphereBg_${uid}" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="42%" stop-color="${cleanBg}" stop-opacity="1"/>
        <stop offset="100%" stop-color="#0f172a" stop-opacity="0.38"/>
      </radialGradient>
      <radialGradient id="glossSpec_${uid}" cx="32%" cy="18%" r="48%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
        <stop offset="65%" stop-color="#ffffff" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="rimShadow_${uid}" cx="50%" cy="55%" r="55%">
        <stop offset="65%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>
      </radialGradient>
      <clipPath id="clip_${uid}">
        <circle cx="128" cy="128" r="120"/>
      </clipPath>
    </defs>
    <rect width="256" height="256" rx="128" fill="${cleanBg}"/>
    <g clip-path="url(#clip_${uid})">
      <circle cx="128" cy="128" r="122" fill="url(#sphereBg_${uid})"/>
      <svg x="22" y="24" width="212" height="212" viewBox="${viewBox}">
        ${innerBody}
      </svg>
      <ellipse cx="104" cy="64" rx="76" ry="38" fill="url(#glossSpec_${uid})"/>
      <circle cx="128" cy="128" r="120" fill="url(#rimShadow_${uid})"/>
    </g>
    <circle cx="128" cy="128" r="120" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="4"/>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function resizeProfileImageToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!reader.result) return resolve(null);
      const img = new Image();
      img.onload = () => {
        const targetSize = 256;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = Math.round((img.width - minSide) / 2);
        const sy = Math.round((img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => resolve(reader.result);
      img.src = reader.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export default function AvatarStudio({ selectedAvatar, onSelectAvatar, compact = false }) {
  const [modeTab, setModeTab] = useState('3d'); // '3d' | 'illustrated' | 'upload'
  const [activeStyleId, setActiveStyleId] = useState('avataaars');
  const [activeBgHex, setActiveBgHex] = useState(BG_SWATCHES[0]);
  const [seeds, setSeeds] = useState(CURATED_SEEDS);
  const uploadInputRef = useRef(null);

  const activeStyleObj = ILLUSTRATED_STYLES.find((s) => s.id === activeStyleId)?.style || avataaars;

  const avatarOptions3D = useMemo(() => {
    if (modeTab !== '3d') return [];
    const cleanHex = activeBgHex.replace('#', '');
    return seeds.map((seed, idx) => {
      let rawSvg = '';
      if (idx % 4 === 0) {
        rawSvg = multiavatar(seed, true);
      } else if (idx % 4 === 1) {
        rawSvg = createAvatar(funEmoji, { seed, size: 200, backgroundColor: ['transparent'] }).toString();
      } else if (idx % 4 === 2) {
        rawSvg = createAvatar(botttsNeutral, { seed, size: 200, backgroundColor: ['transparent'] }).toString();
      } else {
        rawSvg = createAvatar(thumbs, { seed, size: 200, backgroundColor: ['transparent'] }).toString();
      }
      const uid = `m3d_${idx}_${cleanHex}`;
      return {
        seed,
        dataUri: wrapInGlossy3DSphere(rawSvg, activeBgHex, uid),
      };
    });
  }, [modeTab, activeBgHex, seeds]);

  const illustratedOptions = useMemo(() => {
    if (modeTab !== 'illustrated') return [];
    const cleanHex = activeBgHex.replace('#', '');
    return seeds.map((seed) => {
      const dataUri = createAvatar(activeStyleObj, {
        seed,
        size: 256,
        backgroundColor: [cleanHex],
      }).toDataUri();
      return { seed, dataUri };
    });
  }, [modeTab, activeStyleObj, activeBgHex, seeds]);

  const handleShuffle = () => {
    const stamp = Math.random().toString(36).slice(2, 7);
    setSeeds(
      Array.from({ length: 24 }, (_, idx) => `nexo3d_${stamp}_${idx}_${Math.floor(Math.random() * 999)}`)
    );
  };

  const handleFilePicked = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeProfileImageToDataUrl(file);
    if (dataUrl) onSelectAvatar(dataUrl);
    e.target.value = '';
  };

  const activeGridOptions = modeTab === '3d' ? avatarOptions3D : illustratedOptions;

  return (
    <div className="rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35] p-3 space-y-3 select-none">
      {/* 3-Tab Switcher: 3D Avatars (Default) | Illustrated Avatars | Upload Photo */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35]">
        <button
          type="button"
          onClick={() => setModeTab('3d')}
          className={`py-1.5 px-2 rounded-lg text-[11.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            modeTab === '3d'
              ? 'bg-[#00a884] text-white'
              : 'text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white'
          }`}
        >
          <Box className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">3D Avatars</span>
        </button>
        <button
          type="button"
          onClick={() => setModeTab('illustrated')}
          className={`py-1.5 px-2 rounded-lg text-[11.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            modeTab === 'illustrated'
              ? 'bg-[#00a884] text-white'
              : 'text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">Illustrated Avatars</span>
        </button>
        <button
          type="button"
          onClick={() => setModeTab('upload')}
          className={`py-1.5 px-2 rounded-lg text-[11.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            modeTab === 'upload'
              ? 'bg-[#00a884] text-white'
              : 'text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">Upload Photo</span>
        </button>
      </div>

      {modeTab !== 'upload' ? (
        <div className="space-y-2.5">
          {modeTab === 'illustrated' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {ILLUSTRATED_STYLES.map((st) => {
                const isSelected = activeStyleId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveStyleId(st.id)}
                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366]'
                        : 'bg-white dark:bg-[#111b21] text-[#54656f] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* 6 Background Swatches + Shuffle Pack Button */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {BG_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setActiveBgHex(hex)}
                  style={{ backgroundColor: hex }}
                  title={`Background ${hex}`}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    activeBgHex === hex
                      ? 'ring-2 ring-offset-2 ring-[#00a884] dark:ring-offset-[#202c33] scale-110'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleShuffle}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] text-[11.5px] font-semibold text-[#00a884] flex items-center gap-1 hover:bg-[#d9fdd3]/40 dark:hover:bg-[#005c4b]/40 cursor-pointer"
            >
              <Shuffle className="w-3 h-3" />
              <span>{modeTab === '3d' ? 'Shuffle 3D Pack' : 'Shuffle Avatars'}</span>
            </button>
          </div>

          {/* 24 Curated Avatars Scrollable Grid */}
          <div className={`${compact ? 'max-h-40' : 'max-h-52'} overflow-y-auto grid grid-cols-4 sm:grid-cols-6 gap-2 p-1`}>
            {activeGridOptions.map(({ seed, dataUri }) => {
              const isPicked = selectedAvatar === dataUri;
              return (
                <button
                  key={seed}
                  type="button"
                  onClick={() => onSelectAvatar(dataUri)}
                  className={`aspect-square rounded-full overflow-hidden p-0.5 cursor-pointer transition-transform hover:scale-105 ${
                    isPicked
                      ? 'ring-2 ring-[#00a884] bg-[#00a884]/20 scale-105 shadow-md'
                      : 'ring-1 ring-black/10 dark:ring-white/10 bg-white dark:bg-[#111b21]'
                  }`}
                  title={`Select ${modeTab === '3d' ? '3D avatar' : 'avatar'} ${seed}`}
                >
                  <img src={dataUri} alt={seed} className="w-full h-full rounded-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="py-4 flex flex-col items-center justify-center gap-2.5 text-center">
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            onChange={handleFilePicked}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Photo</span>
          </button>
          {selectedAvatar && (
            <button
              type="button"
              onClick={() => onSelectAvatar(null)}
              className="px-3.5 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[12px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Photo</span>
            </button>
          )}
          <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
            Automatically cropped & resized cleanly to 256×256.
          </p>
        </div>
      )}
    </div>
  );
}
