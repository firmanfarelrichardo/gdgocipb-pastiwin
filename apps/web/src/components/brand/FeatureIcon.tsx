import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const FEATURE_ICON_NAMES = [
  'agent-orchestrator',
  'agent-auditor',
  'agent-document',
  'agent-outreach',
  'doc-uploaded-pdf',
  'doc-filled-docx',
  'doc-ai-pdf',
  'feature-command-center',
  'feature-dynamic-rubric',
  'feature-live-trace',
  'feature-central-crm',
  'feature-approval-gate',
  'feature-sandbox-inbox',
  'feature-byok-vault',
  'feature-judge-isolation',
  'feature-google-places',
] as const;

export type FeatureIconName = (typeof FEATURE_ICON_NAMES)[number];

export interface FeatureIconProps {
  name: FeatureIconName;
  size?: number;
  framed?: boolean;
  frameTone?: 'sage' | 'white' | 'caution' | 'info';
  label?: string;
  className?: string;
}

const FRAME_TONE_CLASSES: Record<NonNullable<FeatureIconProps['frameTone']>, string> = {
  sage: 'border-[rgba(46,125,91,0.16)] bg-brand-tint/70',
  white: 'border-[rgba(55,53,47,0.09)] bg-white shadow-surface-1',
  caution: 'border-status-cautionBorder bg-status-cautionBg/80',
  info: 'border-status-infoBorder bg-status-infoBg/75',
};

const ICON_GLYPHS: Record<FeatureIconName, ReactNode> = {
  'agent-orchestrator': (
    <>
      <rect x="7" y="4" width="18" height="7" rx="2.5" fill="#E6F1EB" stroke="#37352F" strokeWidth="1.75" />
      <path d="M11 7.5H21" stroke="#2E7D5B" strokeWidth="1.75" strokeLinecap="round" />
      <path
        d="M16 11V16M16 16H7.5V20M16 16V20M16 16H24.5V20"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="4" y="20" width="7" height="7" rx="2" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="12.5" y="20" width="7" height="7" rx="2" fill="#CFE4D8" stroke="#2E7D5B" strokeWidth="1.75" />
      <rect x="21" y="20" width="7" height="7" rx="2" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <circle cx="16" cy="23.5" r="1.25" fill="#2E7D5B" />
    </>
  ),
  'agent-auditor': (
    <>
      <rect x="4" y="5" width="17" height="22" rx="3" fill="#F8FAF7" stroke="#37352F" strokeWidth="1.75" />
      <path d="M8 10.5H15.5" stroke="#37352F" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M8 14.5H13" stroke="#6B6A65" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 19.5V22.5" stroke="#2E7D5B" strokeWidth="2" strokeLinecap="round" />
      <path d="M11 21H14" stroke="#6B6A65" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="21" cy="18.5" r="6.25" fill="#E6F1EB" stroke="#2E7D5B" strokeWidth="1.85" />
      <path
        d="M18.4 18.6L20.1 20.3L23.8 16.6"
        stroke="#2E7D5B"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M25.6 23.2L28.5 26.2" stroke="#37352F" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  'agent-document': (
    <>
      <path
        d="M9.5 6.5V5.5C9.5 4.4 10.4 3.5 11.5 3.5H24.5C25.6 3.5 26.5 4.4 26.5 5.5V22.5C26.5 23.6 25.6 24.5 24.5 24.5H23.5"
        stroke="#6B6A65"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="5.5" y="6.5" width="18" height="22" rx="3" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="8.5" y="9.5" width="12" height="3.5" rx="1.2" fill="#CFE4D8" />
      <path d="M8.5 16.5H17.5" stroke="#37352F" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M8.5 20H14.5" stroke="#6B6A65" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="19" cy="23.5" r="3.2" fill="#2E7D5B" />
      <path
        d="M17.7 23.5L18.6 24.4L20.4 22.6"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'agent-outreach': (
    <>
      <rect x="4" y="6.5" width="21" height="15" rx="3" fill="#E6F1EB" stroke="#37352F" strokeWidth="1.75" />
      <path
        d="M5.5 8.5L14.5 14.5L23.5 8.5"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="21.5" r="5.5" fill="#FFFFFF" stroke="#2E7D5B" strokeWidth="1.75" />
      <path d="M25.2 20.5A2.5 2.5 0 0 0 20.8 20.2" stroke="#2E7D5B" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20.8 22.5A2.5 2.5 0 0 0 25.2 22.8" stroke="#2E7D5B" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M24.2 19.3L25.4 20.6L23.9 21.1"
        stroke="#2E7D5B"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'doc-uploaded-pdf': (
    <>
      <path
        d="M7 4.5H19L25 10.5V25.5C25 26.6 24.1 27.5 23 27.5H9C7.9 27.5 7 26.6 7 25.5V4.5Z"
        fill="#FFFFFF"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M19 4.5V10.5H25" stroke="#37352F" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10" y="14" width="12" height="4.5" rx="1.25" fill="#E6F1EB" stroke="#2E7D5B" strokeWidth="1.4" />
      <path d="M10.5 22H18.5" stroke="#6B6A65" strokeWidth="1.65" strokeLinecap="round" />
      <path
        d="M13 10.5V7.5M11.3 9L13 7.3L14.7 9"
        stroke="#2E7D5B"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'doc-filled-docx': (
    <>
      <rect x="5.5" y="4.5" width="21" height="23" rx="3" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <path d="M9.5 9.5H22.5" stroke="#37352F" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="9" y="13" width="14" height="6.5" rx="2" fill="#E6F1EB" stroke="#2E7D5B" strokeWidth="1.5" />
      <path
        d="M13.3 14.8C12.5 14.8 12.4 15.6 11.7 16.25C12.4 16.9 12.5 17.7 13.3 17.7"
        stroke="#2E7D5B"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.7 14.8C19.5 14.8 19.6 15.6 20.3 16.25C19.6 16.9 19.5 17.7 18.7 17.7"
        stroke="#2E7D5B"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16.25" r="1" fill="#2E7D5B" />
      <path d="M9.5 23H17.5" stroke="#6B6A65" strokeWidth="1.65" strokeLinecap="round" />
    </>
  ),
  'doc-ai-pdf': (
    <>
      <rect x="4.5" y="4.5" width="23" height="23" rx="3.5" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="8" y="8" width="10" height="2.8" rx="1.2" fill="#37352F" />
      <circle cx="22.5" cy="9.4" r="1.6" fill="#2E7D5B" />
      <rect x="7.5" y="14" width="4.5" height="9.5" rx="1.2" fill="#F8FAF7" stroke="#6B6A65" strokeWidth="1.35" />
      <rect x="13.75" y="12.5" width="4.5" height="11" rx="1.2" fill="#E6F1EB" stroke="#2E7D5B" strokeWidth="1.65" />
      <rect x="20" y="14" width="4.5" height="9.5" rx="1.2" fill="#F8FAF7" stroke="#6B6A65" strokeWidth="1.35" />
    </>
  ),
  'feature-command-center': (
    <>
      <rect x="3.5" y="5" width="25" height="22" rx="3.5" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <path d="M3.5 11H28.5" stroke="#37352F" strokeWidth="1.5" strokeOpacity="0.22" />
      <circle cx="7.5" cy="8" r="1" fill="#6B6A65" />
      <circle cx="11" cy="8" r="1" fill="#2E7D5B" />
      <rect x="7" y="14.25" width="18" height="4.5" rx="1.5" fill="#E6F1EB" />
      <path d="M9.5 16.5H11.5M14 16.5H22" stroke="#2E7D5B" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.5 22.75H16" stroke="#37352F" strokeWidth="1.65" strokeLinecap="round" />
      <circle cx="19" cy="22.75" r="2" fill="#2E7D5B" />
      <path d="M21 22.75H24.5" stroke="#CFE4D8" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  'feature-dynamic-rubric': (
    <>
      <rect x="4" y="5" width="24" height="22" rx="3.5" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="7.5" y="9.5" width="17" height="2.6" rx="1.3" fill="#CFE4D8" />
      <rect x="7.5" y="9.5" width="12.5" height="2.6" rx="1.3" fill="#2E7D5B" />
      <rect x="7.5" y="14.7" width="17" height="2.6" rx="1.3" fill="#CFE4D8" />
      <rect x="7.5" y="14.7" width="9.5" height="2.6" rx="1.3" fill="#2E7D5B" />
      <rect x="7.5" y="19.9" width="17" height="2.6" rx="1.3" fill="#CFE4D8" />
      <rect x="7.5" y="19.9" width="14.5" height="2.6" rx="1.3" fill="#2E7D5B" />
      <path d="M18.5 7.5V24.5" stroke="#37352F" strokeWidth="1.5" strokeDasharray="2 2" strokeLinecap="round" />
    </>
  ),
  'feature-live-trace': (
    <>
      <path d="M9.5 7V25" stroke="#CFE4D8" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9.5" cy="8.5" r="2.6" fill="#2E7D5B" />
      <rect x="15" y="6.75" width="12" height="3.5" rx="1.4" fill="#E6F1EB" stroke="#37352F" strokeWidth="1.4" />
      <circle cx="9.5" cy="16" r="4.2" fill="#E6F1EB" />
      <circle cx="9.5" cy="16" r="2.2" fill="#2E7D5B" />
      <rect x="15" y="14.25" width="13" height="3.5" rx="1.4" fill="#FFFFFF" stroke="#2E7D5B" strokeWidth="1.5" />
      <circle cx="9.5" cy="23.5" r="2.3" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.6" />
      <path d="M15.5 23.5H23.5" stroke="#6B6A65" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  'feature-central-crm': (
    <>
      <rect x="5" y="5" width="14" height="22" rx="2.5" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="19" y="11" width="8" height="16" rx="2" fill="#E6F1EB" stroke="#37352F" strokeWidth="1.75" />
      <path
        d="M9 10H11M13 10H15M9 14.5H11M13 14.5H15M9 19H11M13 19H15"
        stroke="#37352F"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="23" cy="16" r="1.75" fill="#2E7D5B" />
      <path d="M22 21.5H24" stroke="#2E7D5B" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M3.5 27H28.5" stroke="#37352F" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  'feature-approval-gate': (
    <>
      <path
        d="M16 3.5L26 7.5V15.4C26 21.6 21.75 26.6 16 28.5C10.25 26.6 6 21.6 6 15.4V7.5L16 3.5Z"
        fill="#E6F1EB"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF" stroke="#2E7D5B" strokeWidth="1.75" />
      <path
        d="M13.6 15.6L15.2 17.2L18.7 13.7"
        stroke="#2E7D5B"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'feature-sandbox-inbox': (
    <>
      <path
        d="M5 17.5L7.8 8.5C8.1 7.3 9.2 6.5 10.4 6.5H21.6C22.8 6.5 23.9 7.3 24.2 8.5L27 17.5V23.5C27 24.9 25.9 26 24.5 26H7.5C6.1 26 5 24.9 5 23.5V17.5Z"
        fill="#FFFFFF"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M5 17.5H11.5L13.2 20.5H18.8L20.5 17.5H27"
        fill="#E6F1EB"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M13.2 12.2L15.1 14.1L19.1 10.1"
        stroke="#2E7D5B"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'feature-byok-vault': (
    <>
      <circle cx="12" cy="16" r="6.5" fill="#E6F1EB" stroke="#37352F" strokeWidth="1.75" />
      <circle cx="12" cy="16" r="2.2" fill="#2E7D5B" />
      <path d="M18.5 16H28" stroke="#37352F" strokeWidth="1.85" strokeLinecap="round" />
      <path d="M23.5 16V19.8M27 16V18.8" stroke="#2E7D5B" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="24.5" cy="9.5" r="2" fill="#CFE4D8" stroke="#2E7D5B" strokeWidth="1.4" />
    </>
  ),
  'feature-judge-isolation': (
    <>
      <rect x="4" y="6" width="10.5" height="10.5" rx="2.5" fill="#E6F1EB" stroke="#2E7D5B" strokeWidth="1.75" />
      <rect x="17.5" y="6" width="10.5" height="10.5" rx="2.5" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.75" />
      <rect x="4" y="19" width="10.5" height="7.5" rx="2.2" fill="#FFFFFF" stroke="#37352F" strokeWidth="1.65" />
      <circle cx="9.25" cy="11.25" r="2" fill="#2E7D5B" />
      <path d="M20.5 23.2A3.6 3.6 0 1 0 21.8 20.1" stroke="#2E7D5B" strokeWidth="1.75" strokeLinecap="round" />
      <path
        d="M20.2 19.6L21.9 20.4L21.7 18.6"
        stroke="#2E7D5B"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'feature-google-places': (
    <>
      <path
        d="M16 4.5C11.3 4.5 7.5 8.2 7.5 12.8C7.5 18.4 16 26.5 16 26.5C16 26.5 24.5 18.4 24.5 12.8C24.5 8.2 20.7 4.5 16 4.5Z"
        fill="#E6F1EB"
        stroke="#37352F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="12.75" r="3.2" fill="#FFFFFF" stroke="#2E7D5B" strokeWidth="1.8" />
      <path d="M7 27.5H25" stroke="#2E7D5B" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.7" />
    </>
  ),
};

export function FeatureIcon({
  name,
  size = 24,
  framed = false,
  frameTone = 'sage',
  label,
  className,
}: FeatureIconProps) {
  const svg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      className={cn('shrink-0', !framed && className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {ICON_GLYPHS[name]}
    </svg>
  );

  if (!framed) {
    return svg;
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl border p-2',
        FRAME_TONE_CLASSES[frameTone],
        className,
      )}
    >
      {svg}
    </span>
  );
}
