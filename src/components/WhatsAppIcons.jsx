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

export const NexoAiAvatarIcon = ({ className = "w-10 h-10" }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-label="Nexo AI">
    <defs>
      <linearGradient id="nexoAiOuterBubble" x1="4" y1="6" x2="44" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="52%" stopColor="#7C3AED" />
        <stop offset="100%" stopColor="#EC4899" />
      </linearGradient>
      <linearGradient id="nexoAiInnerBubble" x1="12" y1="12" x2="38" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
        <stop offset="100%" stopColor="#A855F7" stopOpacity="0.9" />
      </linearGradient>
      <filter id="nexoAiGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.6" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    {/* Back glowing bubble */}
    <path
      d="M14 7.5H34C38.69 7.5 42.5 11.31 42.5 16V29.5C42.5 34.19 38.69 38 34 38H20.5L13 43.2C11.9 43.95 10.4 43.16 10.4 41.82V37.4C7.55 36.12 5.5 33.05 5.5 29.5V16C5.5 11.31 9.31 7.5 14 7.5Z"
      fill="url(#nexoAiOuterBubble)"
    />
    {/* Front overlapping inner bubble */}
    <path
      d="M15.5 11.5H32.5C35.81 11.5 38.5 14.19 38.5 17.5V27.5C38.5 30.81 35.81 33.5 32.5 33.5H20.2L15.4 36.8C14.7 37.28 13.75 36.78 13.75 35.93V33.1C11.3 32.25 9.5 30.08 9.5 27.5V17.5C9.5 14.19 12.19 11.5 15.5 11.5Z"
      fill="url(#nexoAiInnerBubble)"
      fillOpacity="0.45"
      stroke="#FFFFFF"
      strokeOpacity="0.35"
      strokeWidth="1.2"
    />
    {/* Neural N + Glowing Nodes */}
    <g filter="url(#nexoAiGlow)">
      <path
        d="M17.5 29.5V16.5L30.5 29.5V16.5"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="16.5" r="2.2" fill="#E0F2FE" />
      <circle cx="17.5" cy="29.5" r="2.2" fill="#FFFFFF" />
      <circle cx="30.5" cy="16.5" r="2.2" fill="#FFFFFF" />
      <circle cx="30.5" cy="29.5" r="2.2" fill="#FDE68A" />
    </g>
  </svg>
);
