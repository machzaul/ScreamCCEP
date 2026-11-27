import type { EnvironmentPresetId } from '../../types/scream';

export interface EnvironmentPreset {
  id: Exclude<EnvironmentPresetId, 'CUSTOM'>;
  name: string;
  description: string;
  noiseThreshold: number;
  sensitivity: number;
  attackResponse: number;
  releaseResponse: number;
  peakHoldMs: number;
}

export const ENVIRONMENT_PRESETS: Record<
  Exclude<EnvironmentPresetId, 'CUSTOM'>,
  EnvironmentPreset
> = {
  QUIET: {
    id: 'QUIET',
    name: 'Quiet Environment',
    description: 'Controlled indoor space with low ambient noise.',
    noiseThreshold: 4,
    sensitivity: 1.15,
    attackResponse: 0.6,
    releaseResponse: 0.16,
    peakHoldMs: 1500,
  },
  NORMAL: {
    id: 'NORMAL',
    name: 'Normal Event',
    description: 'Balanced defaults for typical event venues.',
    noiseThreshold: 8,
    sensitivity: 1.0,
    attackResponse: 0.55,
    releaseResponse: 0.14,
    peakHoldMs: 1500,
  },
  NOISY: {
    id: 'NOISY',
    name: 'Noisy Event',
    description: 'Higher gate & controlled sensitivity for loud crowd/PA bleed.',
    noiseThreshold: 15,
    sensitivity: 0.9,
    attackResponse: 0.5,
    releaseResponse: 0.12,
    peakHoldMs: 1800,
  },
};

export const SENSITIVITY_PRESETS = [
  { label: 'Low', value: 0.75 },
  { label: 'Med', value: 1.0 },
  { label: 'High', value: 1.35 },
] as const;
