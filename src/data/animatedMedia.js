// Built-in Animated SVG Reaction GIFs & Searchable Nexo Stickers (zero broken external links)

function makeAnimatedReactionGif(title, emoji, bg1, bg2, accent, animType = 'bounce') {
  const animMarkup =
    animType === 'pulse'
      ? `<animateTransform attributeName="transform" type="scale" values="1;1.18;1" dur="1.1s" repeatCount="indefinite" additive="sum"/>`
      : animType === 'spin'
      ? `<animateTransform attributeName="transform" type="rotate" from="-10" to="10" values="-10;10;-10" dur="1.2s" repeatCount="indefinite"/>`
      : `<animateTransform attributeName="transform" type="translate" values="0 4;0 -8;0 4" dur="0.9s" repeatCount="indefinite"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" rx="18" fill="url(#g)"/>
    <circle cx="52" cy="40" r="22" fill="${accent}" opacity="0.22">
      <animate attributeName="r" values="18;28;18" dur="2.1s" repeatCount="indefinite"/>
    </circle>
    <circle cx="272" cy="140" r="26" fill="${accent}" opacity="0.18">
      <animate attributeName="r" values="22;32;22" dur="1.8s" repeatCount="indefinite"/>
    </circle>
    <g transform="translate(160 76)">
      <text x="0" y="14" font-size="52" text-anchor="middle">${emoji}${animMarkup}</text>
    </g>
    <rect x="64" y="128" width="192" height="30" rx="15" fill="rgba(0,0,0,0.35)"/>
    <text x="160" y="148" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${title}</text>
    <rect x="14" y="12" width="34" height="18" rx="6" fill="rgba(255,255,255,0.2)"/>
    <text x="31" y="25" font-family="Arial, sans-serif" font-size="10" font-weight="800" fill="#ffffff" text-anchor="middle">GIF</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const BUILTIN_GIFS = [
  { id: 'gif_1', title: 'Happy Dance', tags: 'happy dance celebrate party joy', url: makeAnimatedReactionGif('HAPPY DANCE!', '💃', '#6D28D9', '#EC4899', '#FDE047', 'bounce') },
  { id: 'gif_2', title: 'Thumbs Up', tags: 'thumbs up ok yes agree nice cool', url: makeAnimatedReactionGif('THUMBS UP', '👍', '#059669', '#0D9488', '#A7F3D0', 'pulse') },
  { id: 'gif_3', title: 'Mind Blown', tags: 'mind blown wow shocked genius', url: makeAnimatedReactionGif('MIND BLOWN', '🤯', '#7C3AED', '#2563EB', '#38BDF8', 'pulse') },
  { id: 'gif_4', title: 'Cheers', tags: 'cheers celebrate congrats toast', url: makeAnimatedReactionGif('CHEERS!', '🥂', '#D97706', '#EA580C', '#FEF08A', 'spin') },
  { id: 'gif_5', title: 'Laughing', tags: 'laugh lol haha lmao funny rofl', url: makeAnimatedReactionGif('HAHAHA!', '😂', '#0284C7', '#4F46E5', '#FDE047', 'bounce') },
  { id: 'gif_6', title: 'Applause', tags: 'clap applause bravo congrats', url: makeAnimatedReactionGif('APPLAUSE!', '👏', '#0D9488', '#0284C7', '#FFFFFF', 'pulse') },
  { id: 'gif_7', title: 'Coding Mode', tags: 'coding programming dev laptop dsa', url: makeAnimatedReactionGif('CODING...', '💻', '#0F172A', '#1E3A8A', '#38BDF8', 'bounce') },
  { id: 'gif_8', title: 'GG Well Played', tags: 'gg win game victory pro', url: makeAnimatedReactionGif('GG! EZ WIN', '🏆', '#B45309', '#DC2626', '#FCD34D', 'pulse') },
  { id: 'gif_9', title: 'Pure Fire', tags: 'fire lit hot awesome lit', url: makeAnimatedReactionGif('PURE FIRE!', '🔥', '#DC2626', '#F97316', '#FDE047', 'bounce') },
  { id: 'gif_10', title: 'Salute Respect', tags: 'salute respect sir o7', url: makeAnimatedReactionGif('SALUTE o7', '🫡', '#047857', '#1D4ED8', '#6EE7B7', 'spin') },
  { id: 'gif_11', title: 'Big Brain', tags: 'smart brain thinking genius iq', url: makeAnimatedReactionGif('BIG BRAIN', '🧠', '#7E22CE', '#DB2777', '#FBCFE8', 'pulse') },
  { id: 'gif_12', title: 'Bug Fixed', tags: 'bug fixed solved workingship', url: makeAnimatedReactionGif('BUG FIXED!', '🐛', '#15803D', '#0F766E', '#86EFAC', 'bounce') },
  { id: 'gif_13', title: 'Shipped Live', tags: 'rocket ship launch deploy production', url: makeAnimatedReactionGif('SHIPPED!', '🚀', '#1D4ED8', '#7C3AED', '#93C5FD', 'bounce') },
  { id: 'gif_14', title: 'Coffee Time', tags: 'coffee chai break morning caffeine', url: makeAnimatedReactionGif('COFFEE TIME', '☕', '#78350F', '#B45309', '#FDE68A', 'spin') },
  { id: 'gif_15', title: 'Night Owl', tags: 'night sleep tired grind late', url: makeAnimatedReactionGif('LATE GRIND', '🦉', '#1E1B4B', '#312E81', '#A5B4FC', 'bounce') },
  { id: 'gif_16', title: '100 Percent', tags: '100 perfect facts true real', url: makeAnimatedReactionGif('100% FACTS', '💯', '#BE123C', '#E11D48', '#FDA4AF', 'pulse') },
  { id: 'gif_17', title: 'Focus Mode', tags: 'study focus exam prep books', url: makeAnimatedReactionGif('FOCUS MODE', '🎯', '#0F766E', '#0369A1', '#5EEAD4', 'pulse') },
  { id: 'gif_18', title: 'Mic Drop', tags: 'mic drop done boss win', url: makeAnimatedReactionGif('MIC DROP!', '🎤', '#4C1D95', '#831843', '#F472B6', 'bounce') },
  { id: 'gif_19', title: 'Confetti Party', tags: 'party confetti birthday placed', url: makeAnimatedReactionGif('PLACED!!', '🎉', '#059669', '#2563EB', '#FDE047', 'spin') },
  { id: 'gif_20', title: 'Thinking Hard', tags: 'hmm thinking question doubt', url: makeAnimatedReactionGif('HMMM...', '🤔', '#334155', '#475569', '#CBD5E1', 'spin') },
  { id: 'gif_21', title: 'Hell Yeah', tags: 'yes yeah hyped excited', url: makeAnimatedReactionGif('LET\'S GO!', '⚡', '#EAB308', '#EA580C', '#FFFFFF', 'pulse') },
  { id: 'gif_22', title: 'Heart Love', tags: 'love heart cute sweet thank', url: makeAnimatedReactionGif('SO SWEET!', '❤️', '#E11D48', '#EC4899', '#FDE047', 'pulse') },
  { id: 'gif_23', title: 'Need Sleep', tags: 'sleepy tired nap zzz exhausted', url: makeAnimatedReactionGif('NEED SLEEP', '😴', '#1E293B', '#334155', '#93C5FD', 'bounce') },
  { id: 'gif_24', title: 'Deal Done', tags: 'handshake deal team partner', url: makeAnimatedReactionGif('DEAL DONE!', '🤝', '#047857', '#0284C7', '#A7F3D0', 'spin') },
];

export const BUILTIN_STICKERS = [
  { id: 'stk_1', label: 'Celebrate Party', emoji: '🎉', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%2325d366" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🎉</text></svg>' },
  { id: 'stk_2', label: 'Heart Eyes Love', emoji: '😍', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23ff3b30" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">😍</text></svg>' },
  { id: 'stk_3', label: 'Fire Lit', emoji: '🔥', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23ff9500" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🔥</text></svg>' },
  { id: 'stk_4', label: 'Cool Sunglasses', emoji: '😎', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23007aff" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">😎</text></svg>' },
  { id: 'stk_5', label: 'Rocket Launch', emoji: '🚀', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23af52de" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🚀</text></svg>' },
  { id: 'stk_6', label: 'Super Star', emoji: '⭐', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23ffcc00" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">⭐</text></svg>' },
  { id: 'stk_7', label: 'Genius Owl', emoji: '🦉', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%236366f1" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🦉</text></svg>' },
  { id: 'stk_8', label: 'Code Laptop', emoji: '👨‍💻', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%230ea5e9" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">👨‍💻</text></svg>' },
  { id: 'stk_9', label: 'Coffee Boost', emoji: '☕', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23b45309" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">☕</text></svg>' },
  { id: 'stk_10', label: 'Trophy Winner', emoji: '🏆', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23eab308" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🏆</text></svg>' },
  { id: 'stk_11', label: 'High Five Clap', emoji: '🙌', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%2310b981" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🙌</text></svg>' },
  { id: 'stk_12', label: 'Mind Blown', emoji: '🤯', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%23ec4899" opacity="0.18"/><text x="50" y="66" font-size="52" text-anchor="middle">🤯</text></svg>' },
];

export const SEARCHABLE_EMOJIS = [
  { emoji: '😀', keywords: 'smile happy grin face' },
  { emoji: '😂', keywords: 'laugh cry lol haha funny' },
  { emoji: '😍', keywords: 'love heart eyes crush' },
  { emoji: '🥳', keywords: 'party celebrate birthday hat' },
  { emoji: '😎', keywords: 'cool sunglasses chill' },
  { emoji: '🤔', keywords: 'think hmm wonder question' },
  { emoji: '🔥', keywords: 'fire lit hot flame' },
  { emoji: '❤️', keywords: 'love heart red' },
  { emoji: '👍', keywords: 'thumbs up yes ok like' },
  { emoji: '👏', keywords: 'clap applause bravo' },
  { emoji: '🎉', keywords: 'party confetti celebrate congrats' },
  { emoji: '🚀', keywords: 'rocket launch ship deploy' },
  { emoji: '💻', keywords: 'laptop code coding dev' },
  { emoji: '☕', keywords: 'coffee tea chai break' },
  { emoji: '🏆', keywords: 'trophy win champion prize' },
  { emoji: '✅', keywords: 'check done pass yes' },
  { emoji: '⚡', keywords: 'lightning fast zap energy' },
  { emoji: '🤯', keywords: 'mind blown shocked wow' },
  { emoji: '🙌', keywords: 'hands celebrate praise' },
  { emoji: '👀', keywords: 'eyes look watch see' },
  { emoji: '💯', keywords: '100 percent real facts' },
  { emoji: '📚', keywords: 'books study learn exam' },
  { emoji: '🫡', keywords: 'salute respect yes sir' },
  { emoji: '😴', keywords: 'sleep tired night zzz' },
];
