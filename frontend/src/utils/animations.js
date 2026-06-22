// ClaimX Motion System
// Every animation has a purpose. Motion communicates state, hierarchy, and feedback.

const ease = {
  spring:     [0.34, 1.56, 0.64, 1],
  smoothOut:  [0.25, 0.46, 0.45, 0.94],
  smoothIn:   [0.55, 0.055, 0.675, 0.19],
  inOut:      [0.45, 0, 0.55, 1],
  decelerate: [0, 0, 0.2, 1],
  accelerate: [0.4, 0, 1, 1],
}

// ─── Page Transitions ──────────────────────────────────────────
export const pageTransition = {
  initial:    { opacity: 0, y: 10 },
  animate:    { opacity: 1, y: 0 },
  exit:       { opacity: 0, y: -6 },
  transition: { duration: 0.28, ease: ease.smoothOut },
}

// ─── Fade In Up ───────────────────────────────────────────────
export const fadeInUp = {
  initial:    { opacity: 0, y: 10 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.3, ease: ease.smoothOut },
}

// ─── Fade In ──────────────────────────────────────────────────
export const fadeIn = {
  initial:    { opacity: 0 },
  animate:    { opacity: 1 },
  transition: { duration: 0.25 },
}

// ─── Scale In ─────────────────────────────────────────────────
export const scaleIn = {
  initial:    { opacity: 0, scale: 0.94 },
  animate:    { opacity: 1, scale: 1 },
  transition: { duration: 0.22, ease: ease.smoothOut },
}

// ─── Slide variants for step transitions ──────────────────────
export const slideLeft = {
  initial:    { opacity: 0, x: 20 },
  animate:    { opacity: 1, x: 0 },
  exit:       { opacity: 0, x: -20 },
  transition: { duration: 0.22, ease: ease.smoothOut },
}

export const slideRight = {
  initial:    { opacity: 0, x: -20 },
  animate:    { opacity: 1, x: 0 },
  exit:       { opacity: 0, x: 20 },
  transition: { duration: 0.22, ease: ease.smoothOut },
}

// ─── Stagger Container ────────────────────────────────────────
export const staggerContainer = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.055,
      delayChildren:   0.05,
    },
  },
}

export const staggerContainerFast = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.04,
      delayChildren:   0.0,
    },
  },
}

// ─── Stagger Item ─────────────────────────────────────────────
export const staggerItem = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: ease.smoothOut },
  },
}

export const staggerItemFade = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.2 },
  },
}

// ─── Card Hover ───────────────────────────────────────────────
export const cardHover = {
  rest: {
    y: 0,
    boxShadow: '0 0 0 1px rgba(0,0,0,0.05), 0 2px 4px rgba(0,0,0,0.04)',
  },
  hover: {
    y: -2,
    boxShadow: '0 0 0 1px rgba(0,0,0,0.08), 0 8px 24px rgba(0,0,0,0.07)',
    transition: { duration: 0.2, ease: ease.smoothOut },
  },
}

// ─── Button Tap ───────────────────────────────────────────────
export const buttonTap = { scale: 0.97 }
export const buttonHover = { scale: 1.01, y: -1 }

// ─── Modal / Overlay ──────────────────────────────────────────
export const overlayVariants = {
  initial:    { opacity: 0 },
  animate:    { opacity: 1 },
  exit:       { opacity: 0 },
  transition: { duration: 0.18 },
}

export const modalVariants = {
  initial:    { opacity: 0, scale: 0.94, y: 12 },
  animate:    { opacity: 1, scale: 1, y: 0 },
  exit:       { opacity: 0, scale: 0.96, y: 8 },
  transition: { duration: 0.24, ease: ease.smoothOut },
}

// ─── Drawer (from right) ──────────────────────────────────────
export const drawerVariants = {
  closed: { x: '100%', transition: { duration: 0.25, ease: ease.smoothIn } },
  open:   { x: 0,      transition: { duration: 0.3,  ease: ease.decelerate } },
}

// ─── Sidebar (from left, mobile) ──────────────────────────────
export const sidebarVariants = {
  closed: { x: '-100%', transition: { duration: 0.22, ease: ease.smoothIn } },
  open:   { x: 0,       transition: { duration: 0.28, ease: ease.decelerate } },
}

// ─── Collapse / Expand (height) ───────────────────────────────
export const collapseVariants = {
  collapsed: { height: 0, opacity: 0, overflow: 'hidden' },
  expanded:  {
    height: 'auto',
    opacity: 1,
    overflow: 'hidden',
    transition: { height: { duration: 0.28, ease: ease.smoothOut }, opacity: { duration: 0.2 } },
  },
}

// ─── Timeline Item ────────────────────────────────────────────
export const timelineItem = {
  initial: { opacity: 0, x: -8 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: ease.smoothOut },
  },
}

// ─── Table Row ────────────────────────────────────────────────
export const tableRow = {
  initial: { opacity: 0, x: -6 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: ease.smoothOut },
  },
}

// ─── Spring Pop (for badges, indicators) ──────────────────────
export const springPop = {
  initial:    { scale: 0, opacity: 0 },
  animate:    { scale: 1, opacity: 1 },
  transition: { type: 'spring', stiffness: 400, damping: 22 },
}

// ─── Number Count Up ──────────────────────────────────────────
export const numberReveal = {
  initial:    { opacity: 0, y: 8 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.4, ease: ease.smoothOut },
}

// ─── Notification / Toast slide ───────────────────────────────
export const notificationSlide = {
  initial:    { opacity: 0, y: -12, x: 12 },
  animate:    { opacity: 1, y: 0, x: 0 },
  exit:       { opacity: 0, y: -8, scale: 0.96 },
  transition: { duration: 0.22, ease: ease.smoothOut },
}

// ─── Progress Bar ─────────────────────────────────────────────
export const progressBarVariants = {
  initial: { scaleX: 0, originX: 0 },
  animate: (width) => ({
    scaleX: width / 100,
    transition: { duration: 0.6, ease: ease.decelerate, delay: 0.2 },
  }),
}

// ─── Section Reveal (scroll-triggered) ───────────────────────
export const sectionReveal = {
  initial: { opacity: 0, y: 24 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: ease.smoothOut },
  },
}

// ─── Hero entrance (large, dramatic) ─────────────────────────
export const heroEnter = {
  initial:    { opacity: 0, y: 32 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: ease.smoothOut },
}

// ─── Icon spin (for loading states) ──────────────────────────
export const spinVariants = {
  animate: {
    rotate: 360,
    transition: { duration: 1, repeat: Infinity, ease: 'linear' },
  },
}

// ─── Success checkmark ────────────────────────────────────────
export const checkmarkVariants = {
  initial: { pathLength: 0, opacity: 0 },
  animate: {
    pathLength: 1,
    opacity: 1,
    transition: { duration: 0.4, ease: ease.decelerate },
  },
}

// ─── Floating card animation (landing) ───────────────────────
export const floatingCard = {
  animate: {
    y: [0, -8, 0],
    transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
  },
}

export const floatingCardDelayed = {
  animate: {
    y: [0, -6, 0],
    transition: { duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1.5 },
  },
}

// ─── NEW PREMIUM VARIANTS ─────────────────────────────────────

// Subtle background shimmer on hover
export const shimmerGlow = {
  rest: { backgroundPosition: '200% center' },
  hover: {
    backgroundPosition: '-200% center',
    transition: { duration: 1.2, ease: 'linear' },
  },
}

// Spring bounce for stat numbers
export const counterSpring = {
  initial: { scale: 0.8, opacity: 0 },
  animate: {
    scale: 1,
    opacity: 1,
    transition: { type: 'spring', stiffness: 300, damping: 20 },
  },
}

// Table row hover with subtle elevation
export const tableRowHover = {
  rest: { y: 0, boxShadow: 'none' },
  hover: {
    y: -0.5,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    transition: { duration: 0.15, ease: [0.25, 0.46, 0.45, 0.94] },
  },
}

// Gentle float loop for hero/featured cards
export const cardFloat = {
  animate: {
    y: [0, -3, 0],
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
  },
}

// Pulsing glow for active indicators
export const pulseGlow = {
  animate: {
    boxShadow: [
      '0 0 0 0 rgba(34,197,94,0.4)',
      '0 0 0 6px rgba(34,197,94,0)',
      '0 0 0 0 rgba(34,197,94,0)',
    ],
    transition: { duration: 2, repeat: Infinity },
  },
}

// Slide in from left with spring for sidebar items
export const slideInFromLeft = {
  initial: { opacity: 0, x: -14 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 340, damping: 28 },
  },
}

// Slide in from right for detail panels
export const slideInFromRight = {
  initial: { opacity: 0, x: 14 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 340, damping: 28 },
  },
}

// Bouncy scale for badges and status indicators
export const elasticPop = {
  initial: { scale: 0, opacity: 0 },
  animate: {
    scale: [0, 1.1, 0.95, 1],
    opacity: 1,
    transition: { duration: 0.45, ease: [0.34, 1.56, 0.64, 1] },
  },
}

// Background gradient shift
export const gradientShift = {
  animate: {
    backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
    transition: { duration: 6, repeat: Infinity, ease: 'linear' },
  },
}

// Stagger container with slower children delay (settings)
export const staggerContainerSlow = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.08,
      delayChildren:   0.1,
    },
  },
}

// Shape-morphing transition for tab content
export const morphTransition = {
  initial: { opacity: 0, scale: 0.97, filter: 'blur(4px)' },
  animate: {
    opacity: 1,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    filter: 'blur(4px)',
    transition: { duration: 0.18 },
  },
}

// Icon float for empty states
export const iconFloat = {
  animate: {
    y: [0, -6, 0],
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
  },
}

// Particle orbit for empty state decorations
export const particleOrbit = (delay = 0) => ({
  animate: {
    y: [0, -4, 0, 4, 0],
    x: [0, 3, 0, -3, 0],
    transition: { duration: 4 + delay, repeat: Infinity, ease: 'easeInOut', delay },
  },
})

// Gradient line reveal (width 0 → 100%)
export const lineReveal = {
  initial: { scaleX: 0, originX: 0 },
  animate: {
    scaleX: 1,
    transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.2 },
  },
}

// Title slide in from left with spring
export const titleSlideIn = {
  initial: { opacity: 0, x: -12 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 320, damping: 26 },
  },
}

// Action button scale from right
export const actionReveal = {
  initial: { opacity: 0, x: 12, scale: 0.95 },
  animate: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 320, damping: 26, delay: 0.1 },
  },
}
