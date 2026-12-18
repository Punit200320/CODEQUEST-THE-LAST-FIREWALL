export type GraphicsLevel = 'low' | 'medium' | 'high';

export interface QualitySettings {
  /** Distance fog on/off. */
  fogEnabled: boolean;
  /** Exponential fog density. */
  fogDensity: number;
  /** 0 disables the glow layer; >0 is its intensity. */
  glowStrength: number;
  /** Particle emission multiplier (0..~2). */
  particleMultiplier: number;
  /** Multiplier for decorative density (lower on low). */
  decorScale: number;
}

export function getQualitySettings(level: GraphicsLevel): QualitySettings {
  switch (level) {
    case 'low':
      return {
        fogEnabled: false,
        fogDensity: 0.006,
        glowStrength: 0,
        particleMultiplier: 0.25,
        decorScale: 0.7,
      };
    case 'medium':
      return {
        fogEnabled: true,
        fogDensity: 0.012,
        glowStrength: 0.45,
        particleMultiplier: 1,
        decorScale: 1,
      };
    case 'high':
    default:
      return {
        fogEnabled: true,
        fogDensity: 0.02,
        glowStrength: 1,
        particleMultiplier: 1.8,
        decorScale: 1,
      };
  }
}
