import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const p = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  className,
});

export const IconGrid = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
);
export const IconDashboard = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" /></svg>
);
export const IconCalendar = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
);
export const IconUpload = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>
);
export const IconDownload = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>
);
export const IconUsers = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
);
export const IconRoom = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h2M13 7h2M9 11h2M13 11h2M9 15h6" /></svg>
);
export const IconSliders = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /></svg>
);
export const IconCheckCircle = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>
);
export const IconAlert = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3ZM12 9v4M12 17h.01" /></svg>
);
export const IconXCircle = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6M9 9l6 6" /></svg>
);
export const IconInfo = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
);
export const IconShield = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></svg>
);
export const IconLock = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
);
export const IconHistory = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 3" /></svg>
);
export const IconFile = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></svg>
);
export const IconSettings = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>
);
export const IconClock = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
);
export const IconSun = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2M20 12h2m-15.66 6.36 1.41-1.41m11.32-11.32 1.41-1.41" /></svg>
);
export const IconMoon = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" /></svg>
);
export const IconLogout = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
);
export const IconPlus = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconTrash = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
);
export const IconSearch = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
);
export const IconX = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M18 6 6 18M6 6l12 12" /></svg>
);
export const IconCopy = ({ size = 15, className }: IconProps) => (
  <svg {...p(size, className)}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
);
export const IconPlay = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><polygon points="5 3 19 12 5 21 5 3" /></svg>
);
export const IconCheck = ({ size = 15, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M20 6 9 17l-5-5" /></svg>
);
export const IconClipboard = ({ size = 18, className }: IconProps) => (
  <svg {...p(size, className)}><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /></svg>
);
export const IconEye = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const IconEdit = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
);
export const IconSend = ({ size = 16, className }: IconProps) => (
  <svg {...p(size, className)}><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
);
export const IconAccessible = ({ size = 12, className }: IconProps) => (
  <svg {...p(size, className)}><circle cx="12" cy="5" r="2" /><path d="m9 11 3-1 2 5h4M10 15a4 4 0 1 0 3 6" /></svg>
);
