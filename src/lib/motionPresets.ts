import type { Transition } from 'motion/react';

/**
 * Critically damped spring physics (zeta >= 1): fast, crisp settle with zero overshoot.
 */
export const CRISP_SPRING_ENTER: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 38,
  mass: 0.85,
};

export const CRISP_SPRING_EXIT: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 44,
  mass: 0.75,
};

export const BACKDROP_FADE_IN: Transition = {
  duration: 0.18,
  ease: [0.16, 1, 0.3, 1],
};

export const BACKDROP_FADE_OUT: Transition = {
  duration: 0.14,
  ease: [0.4, 0, 1, 1],
};

export const REDUCED_FADE_TRANSITION: Transition = {
  duration: 0.12,
  ease: 'linear',
};

export function getBackdropMotion(prefersReducedMotion: boolean) {
  if (prefersReducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_FADE_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_FADE_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: BACKDROP_FADE_IN },
    exit: { opacity: 0, transition: BACKDROP_FADE_OUT },
  };
}

export function getModalPanelMotion(prefersReducedMotion: boolean) {
  if (prefersReducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_FADE_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_FADE_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0, y: 12, scale: 0.97 },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: CRISP_SPRING_ENTER,
    },
    exit: {
      opacity: 0,
      y: 8,
      scale: 0.98,
      transition: CRISP_SPRING_EXIT,
    },
  };
}

export function getStageOverlayMotion(prefersReducedMotion: boolean) {
  if (prefersReducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_FADE_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_FADE_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.96, y: 8 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: CRISP_SPRING_ENTER,
    },
    exit: {
      opacity: 0,
      scale: 0.97,
      y: 6,
      transition: CRISP_SPRING_EXIT,
    },
  };
}
