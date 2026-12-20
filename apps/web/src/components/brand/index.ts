export { BrandLogo, type BrandLogoProps, type BrandLogoSize, type BrandLogoTone, type BrandLogoVariant } from './BrandLogo';
export {
  FEATURE_ICON_NAMES,
  FeatureIcon,
  type FeatureIconName,
  type FeatureIconProps,
} from './FeatureIcon';

export const BRAND_VISUAL_ASSETS = {
  ogBanner: {
    src: '/assets/visuals/og-banner.jpg',
    width: 1344,
    height: 756,
    alt: 'Ilustrasi editorial TemuinRekan: alur pencarian mitra B2B, dokumen kerja sama, dan stempel persetujuan manusia.',
  },
  heroWorkflow: {
    src: '/assets/visuals/hero-editorial-workflow.jpg',
    width: 1152,
    height: 864,
    alt: 'Tiga tahap kolaborasi B2B TemuinRekan: peta pencarian mitra, folio dokumen kerja sama, dan amplop penawaran bersegel verifikasi manusia.',
  },
  emptyStateWorkspace: {
    src: '/assets/visuals/empty-state-workspace.jpg',
    width: 1152,
    height: 864,
    alt: 'Ilustrasi folder dokumen mitra B2B, kaca pembesar audit, dan kartu rute lokasi siap dijalankan.',
  },
  posterKeyVisual: {
    src: '/assets/visuals/poster-key-visual.jpg',
    width: 864,
    height: 1152,
    alt: 'Visual utama poster TemuinRekan: modul pencarian rute, folio proposal, dan surat penawaran terhubung pada gerbang verifikasi manusia.',
  },
  architectureDiagram: {
    src: '/assets/diagrams/multi-agent-architecture.svg',
    width: 960,
    height: 340,
    alt: 'Diagram arsitektur 1 Mini CEO Orchestrator dan 3 Core Specialist Agent di atas Central CRM dengan Batch Human Approval Gate.',
  },
} as const;
