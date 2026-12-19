import type { GraphicsPresetId } from './gameConfig';

export interface GraphicsPreset {
  id: GraphicsPresetId;
  label: string;
  maxPixelRatio: number;
  enableShadows: boolean;
  shadowMapSize: number;
  enablePostProcessing: boolean;
  bloomStrength: number;
  treeDensity: number; // multiplier 0..1
  understoryDensity: number; // multiplier 0..1
  propDensity: number; // multiplier 0..1
  fogDensity: number;
  drawDistance: number;
  maxParticles: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsPresetId, GraphicsPreset> = {
  low: {
    id: 'low',
    label: 'Low',
    maxPixelRatio: 1.0,
    enableShadows: false,
    shadowMapSize: 512,
    enablePostProcessing: false,
    bloomStrength: 0,
    treeDensity: 0.44,
    understoryDensity: 0.32,
    propDensity: 0.5,
    fogDensity: 0.0072,
    drawDistance: 230,
    maxParticles: 36,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    maxPixelRatio: 1.25,
    enableShadows: true,
    shadowMapSize: 1024,
    enablePostProcessing: true,
    bloomStrength: 0.14,
    treeDensity: 0.78,
    understoryDensity: 0.72,
    propDensity: 0.85,
    fogDensity: 0.0046,
    drawDistance: 340,
    maxParticles: 72,
  },
  high: {
    id: 'high',
    label: 'High',
    maxPixelRatio: 1.75,
    enableShadows: true,
    shadowMapSize: 1024,
    enablePostProcessing: true,
    bloomStrength: 0.18,
    treeDensity: 1.0,
    understoryDensity: 1.0,
    propDensity: 1.0,
    fogDensity: 0.0036,
    drawDistance: 440,
    maxParticles: 112,
  },
};

export function getGraphicsPreset(id: GraphicsPresetId): GraphicsPreset {
  return GRAPHICS_PRESETS[id] ?? GRAPHICS_PRESETS.medium;
}
