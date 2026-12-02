import React from 'react';

export function ChatsIcon({ className = "w-[22px] h-[22px]", active = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      {active ? (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M3.2 4.5C2.45 4.5 2.02 5.35 2.48 5.95L4.5 8.6V16.5C4.5 18.43 6.07 20 8 20H17.5C19.43 20 21 18.43 21 16.5V8C21 6.07 19.43 4.5 17.5 4.5H3.2ZM8.5 10C8.5 9.45 8.95 9 9.5 9H16C16.55 9 17 9.45 17 10C17 10.55 16.55 11 16 11H9.5C8.95 11 8.5 10.55 8.5 10ZM8.5 14.2C8.5 13.65 8.95 13.2 9.5 13.2H13.5C14.05 13.2 14.5 13.65 14.5 14.2C14.5 14.75 14.05 15.2 13.5 15.2H9.5C8.95 15.2 8.5 14.75 8.5 14.2Z"
          fill="currentColor"
        />
      ) : (
        <>
          <path
            d="M3.2 4.5H17.5C19.43 4.5 21 6.07 21 8V16.5C21 18.43 19.43 20 17.5 20H8C6.07 20 4.5 18.43 4.5 16.5V8.6L2.48 5.95C2.02 5.35 2.45 4.5 3.2 4.5Z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path d="M9 10H16.2M9 14.2H13.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export const ChatsTabIcon = ChatsIcon;

export function UpdatesIcon({ className = "w-6 h-6", active = false }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 2a10 10 0 0 1 9.8 8" />
      <path d="M12 22a10 10 0 0 1-9.8-8" />
      <path d="M21.8 14a10 10 0 0 1-7.8 7.8" strokeDasharray="3 3" />
      <path d="M2.2 10a10 10 0 0 1 7.8-7.8" strokeDasharray="3 3" />
      <circle cx="12" cy="12" r="3.5" fill="#25d366" stroke="#25d366" />
    </svg>
  );
}

export function CommunitiesTabIcon({ className = "w-[22px] h-[22px]", active = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      {/* Left person */}
      <circle cx="5.2" cy="8.5" r="2.3" fill="currentColor" />
      <path d="M1.8 16.8C1.8 14.3 3.3 12.7 5.4 12.7C6.1 12.7 6.7 12.9 7.2 13.2C6.4 14.2 6 15.5 6 16.8H1.8Z" fill="currentColor" />
      {/* Right person */}
      <circle cx="18.8" cy="8.5" r="2.3" fill="currentColor" />
      <path d="M22.2 16.8C22.2 14.3 20.7 12.7 18.6 12.7C17.9 12.7 17.3 12.9 16.8 13.2C17.6 14.2 18 15.5 18 16.8H22.2Z" fill="currentColor" />
      {/* Center person (hollow head ring + hollow arched torso) */}
      <circle cx="12" cy="7.2" r="2.6" stroke="currentColor" strokeWidth="2.1" fill={active ? "currentColor" : "none"} />
      <path
        d="M7.6 16.8C7.6 14.1 9.5 12.3 12 12.3C14.5 12.3 16.4 14.1 16.4 16.8H7.6Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
        fill={active ? "currentColor" : "none"}
      />
    </svg>
  );
}

export const CommunitiesIcon = CommunitiesTabIcon;

export function CallsIcon({ className = "w-[21px] h-[21px]", active = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path
        d="M6.62 10.79C8.06 13.62 10.38 15.93 13.21 17.38L15.41 15.18C15.68 14.91 16.08 14.82 16.43 14.94C17.55 15.31 18.76 15.51 20 15.51C20.55 15.51 21 15.96 21 16.51V20C21 20.55 20.55 21 20 21C10.61 21 3 13.39 3 4C3 3.45 3.45 3 4 3H7.5C8.05 3 8.5 3.45 8.5 4C8.5 5.25 8.7 6.45 9.07 7.57C9.18 7.92 9.1 8.31 8.82 8.59L6.62 10.79Z"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const CallsTabIcon = CallsIcon;

export function YouTubeLecturesIcon({ className = "w-[22px] h-[22px]", active = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path
        d="M22.54 6.42C22.29 5.47 21.54 4.72 20.59 4.47C18.88 4 12 4 12 4C12 4 5.12 4 3.41 4.47C2.46 4.72 1.71 5.47 1.46 6.42C1 8.14 1 12 1 12C1 12 1 15.86 1.46 17.58C1.71 18.53 2.46 19.28 3.41 19.53C5.12 20 12 20 12 20C12 20 18.88 20 20.59 19.53C21.54 19.28 22.29 18.53 22.54 17.58C23 15.86 23 12 23 12C23 12 23 8.14 22.54 6.42Z"
        fill={active ? "#FF0000" : "none"}
        stroke={active ? "#FF0000" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9.75 15.02L15.5 12L9.75 8.98V15.02Z"
        fill={active ? "#FFFFFF" : "currentColor"}
      />
    </svg>
  );
}

export const NewGmailIcon = ({ className = "w-6 h-6" }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none">
    <defs>
      <linearGradient id="nexoGmailLeft" x1="6" y1="12" x2="24" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="100%" stopColor="#1A73E8" />
      </linearGradient>
      <linearGradient id="nexoGmailTop" x1="8" y1="10" x2="40" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF5252" />
        <stop offset="52%" stopColor="#EA4335" />
        <stop offset="100%" stopColor="#FF7043" />
      </linearGradient>
      <linearGradient id="nexoGmailRight" x1="34" y1="12" x2="44" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FBBC04" />
        <stop offset="55%" stopColor="#34A853" />
        <stop offset="100%" stopColor="#0F9D58" />
      </linearGradient>
    </defs>
    <path
      d="M8.5 38H14V21.8L6 15.8V35.5C6 36.88 7.12 38 8.5 38Z"
      fill="url(#nexoGmailLeft)"
    />
    <path
      d="M34 38H39.5C40.88 38 42 36.88 42 35.5V15.8L34 21.8V38Z"
      fill="url(#nexoGmailRight)"
    />
    <path
      d="M34 21.8V13.6L37.4 11.05C39.85 9.21 43.35 10.96 43.35 14.02V16.6L34 21.8Z"
      fill="#FBBC04"
    />
    <path
      d="M14 21.8V13.6L24 21.1L34 13.6V21.8L24 29.3L14 21.8Z"
      fill="url(#nexoGmailTop)"
    />
    <path
      d="M4.65 14.02C4.65 10.96 8.15 9.21 10.6 11.05L14 13.6V21.8L4.65 16.6V14.02Z"
      fill="#C5221F"
    />
  </svg>
);

export const NewGoogleMeetIcon = ({ className = "w-6 h-6" }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none">
    <defs>
      <linearGradient id="nexoMeetBody" x1="6" y1="10" x2="34" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFD600" />
        <stop offset="72%" stopColor="#FFC107" />
        <stop offset="93%" stopColor="#FF9E80" />
        <stop offset="100%" stopColor="#FF80AB" />
      </linearGradient>
      <linearGradient id="nexoMeetHood" x1="33" y1="16" x2="44" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFA000" />
        <stop offset="100%" stopColor="#FF8F00" />
      </linearGradient>
    </defs>
    <path d="M33 19.2L41.2 13.8C42.5 12.95 44 13.88 44 15.42V32.58C44 34.12 42.5 35.05 41.2 34.2L33 28.8V19.2Z" fill="url(#nexoMeetHood)" />
    <path d="M14 10H29C31.76 10 34 12.24 34 15V33C34 35.76 31.76 38 29 38H11C8.24 38 6 35.76 6 33V18C6 13.58 9.58 10 14 10Z" fill="url(#nexoMeetBody)" />
    <circle cx="12.5" cy="31.5" r="3" fill="#FFFFFF" />
  </svg>
);

export const NexoAiAvatar = ({ className = "w-10 h-10" }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <div
      className={`relative ${className} rounded-full overflow-hidden flex-shrink-0 shadow-xs border border-black/15 dark:border-white/15 bg-[#070b1a] flex items-center justify-center`}
      title="Nexo AI (@nexo_ai)"
    >
      {/* Instant inline SVG fallback matching glowing pink-purple-blue double speech bubble, neural network & glowing N wave */}
      <svg
        viewBox="0 0 64 64"
        className="w-full h-full block"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden={!imgFailed}
      >
        <defs>
          <radialGradient id="nexoAiBg" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#161b3a" />
            <stop offset="65%" stopColor="#0b0f26" />
            <stop offset="100%" stopColor="#050816" />
          </radialGradient>
          <linearGradient id="nexoAiBubbleGrad" x1="10" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff4ecd" />
            <stop offset="50%" stopColor="#9d4edd" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient id="nexoAiBackBubble" x1="18" y1="8" x2="56" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <filter id="nexoAiGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="32" cy="32" r="32" fill="url(#nexoAiBg)" />
        {/* Subtle neural network nodes & synapses */}
        <g opacity="0.5" stroke="#60a5fa" strokeWidth="0.9">
          <line x1="12" y1="18" x2="21" y2="14" />
          <line x1="52" y1="18" x2="43" y2="13" />
          <line x1="13" y1="45" x2="20" y2="50" />
          <line x1="51" y1="46" x2="42" y2="51" />
          <circle cx="12" cy="18" r="1.5" fill="#f472b6" stroke="none" />
          <circle cx="52" cy="18" r="1.5" fill="#38bdf8" stroke="none" />
          <circle cx="13" cy="45" r="1.5" fill="#a855f7" stroke="none" />
          <circle cx="51" cy="46" r="1.5" fill="#38bdf8" stroke="none" />
        </g>
        {/* Back speech bubble outline */}
        <path
          d="M24 14.5C24 12.57 25.57 11 27.5 11H47C49.76 11 52 13.24 52 16V33C52 35.76 49.76 38 47 38H44.5V43L38.5 38H27.5"
          stroke="url(#nexoAiBackBubble)"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#nexoAiGlow)"
        />
        {/* Front glowing speech bubble */}
        <path
          d="M15 20C15 17.24 17.24 15 20 15H41C43.76 15 46 17.24 46 20V38.5C46 41.26 43.76 43.5 41 43.5H27.5L19 50.5V43.5H20C17.24 43.5 15 41.26 15 38.5V20Z"
          fill="#0b1029"
          fillOpacity="0.88"
          stroke="url(#nexoAiBubbleGrad)"
          strokeWidth="2.6"
          strokeLinejoin="round"
          filter="url(#nexoAiGlow)"
        />
        {/* Glowing white 'N' neural wave inside bubble */}
        <path
          d="M22.5 36V23.2C22.5 22.3 23.65 21.95 24.18 22.68L36.82 35.82C37.35 36.55 38.5 36.2 38.5 35.3V22.5"
          stroke="#FFFFFF"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#nexoAiGlow)"
        />
        <circle cx="22.5" cy="36" r="1.7" fill="#f472b6" />
        <circle cx="38.5" cy="22.5" r="1.7" fill="#38bdf8" />
      </svg>

      {!imgFailed && (
        <img
          src="/nexo-ai-icon.jpg"
          alt="Nexo AI"
          className="absolute inset-0 w-full h-full object-cover rounded-full"
          onError={() => setImgFailed(true)}
        />
      )}
    </div>
  );
};

export const NexoAiAvatarIcon = NexoAiAvatar;
