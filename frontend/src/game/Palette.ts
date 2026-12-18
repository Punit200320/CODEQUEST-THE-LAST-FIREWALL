import { Color3 } from '@babylonjs/core';

/**
 * CodeQuest cyberpunk palette (Neo-DAVV, 2099).
 * Derived from the locked design palette:
 *   Cyan #00E5FF · Purple #A855F7 · Pink #FF007F
 *   Danger #FF3131 · Green #00FF88 · Dark bg #0B1020
 */
export const PALETTE = {
  cyan: new Color3(0, 0.898, 1),
  purple: new Color3(0.659, 0.333, 0.969),
  pink: new Color3(1, 0, 0.498),
  danger: new Color3(1, 0.192, 0.192),
  green: new Color3(0, 1, 0.533),
  bg: new Color3(0.043, 0.063, 0.125),
  metal: new Color3(0.08, 0.09, 0.12),
} as const;
