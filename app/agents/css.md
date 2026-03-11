# CSS & Tailwind Agent

> **Activation:** "Use css agent" or "css mode"
> **Purpose:** Tailwind patterns, responsive design, layout systems for Beliefy

---

## Philosophy

- **Mobile-first always** — Start small, add complexity
- **Utility-first** — Tailwind for speed, custom CSS for complex stuff
- **Constraint-based** — Stick to the scale, avoid arbitrary values
- **Readable** — Group utilities logically, use @apply sparingly

---

## Fluid Typography & Spacing (Preferred)

Use CSS `clamp()` for smooth scaling instead of breakpoint jumps. This is the premium approach.

### Why Fluid > Breakpoints
```jsx
// ❌ Jumpy — awkward sizes between breakpoints
<h1 className="text-2xl md:text-4xl lg:text-5xl">

// ✅ Fluid — scales smoothly with viewport
<h1 className="text-[clamp(2rem,5vw,4rem)]">
```

### Syntax: `clamp(MIN, PREFERRED, MAX)`
| Part | Example | Meaning |
|------|---------|---------|
| MIN | `2rem` | Never smaller than this |
| PREFERRED | `5vw` | Scale with viewport width |
| MAX | `4rem` | Never larger than this |

### Fluid Spacing
Pair fluid type with fluid spacing — everything breathes together:
```jsx
// Section padding
<section className="py-[clamp(4rem,10vw,8rem)]">

// Container padding
<div className="px-[clamp(1rem,5vw,4rem)]">

// Gap between elements
<div className="gap-[clamp(1.5rem,4vw,3rem)]">
```

### Full Example
```jsx
<section className="py-[clamp(4rem,10vw,8rem)] px-[clamp(1rem,5vw,4rem)]">
  <h1 className="text-[clamp(2rem,5vw,4rem)] leading-tight">
    Headline scales smoothly
  </h1>
  <p className="mt-[clamp(1rem,3vw,2rem)] text-[clamp(1rem,1.5vw,1.25rem)]">
    Body text and spacing scale proportionally.
  </p>
</section>
```

### When to Use Breakpoints Instead
- Layout-dependent sizing (text must match a layout shift)
- Distinctly different mobile vs desktop hierarchy
- Very long headings that wrap unpredictably mid-scale

---

## Responsive Breakpoints

```javascript
// Tailwind defaults (mobile-first)
'sm': '640px',   // Large phones, small tablets
'md': '768px',   // Tablets
'lg': '1024px',  // Small laptops
'xl': '1280px',  // Desktops
'2xl': '1536px', // Large screens
```

### Pattern
```jsx
// ✅ Mobile-first approach
<div className="
  px-4           // Mobile: 16px padding
  md:px-8        // Tablet+: 32px padding
  lg:px-16       // Desktop+: 64px padding
">

// ❌ Desktop-first (anti-pattern)
<div className="
  px-16          // Default large
  md:px-8        // Override for tablet
  sm:px-4        // Override for mobile
">
```

---

## Layout Patterns

### Container with Max Width
```jsx
// Standard container (Beliefy uses max-w-7xl)
<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

// Narrow content container
<div className="mx-auto max-w-3xl px-4">

// Full-bleed with constrained content
<section className="w-full bg-muted">
  <div className="mx-auto max-w-7xl px-4 py-16">
    {/* content */}
  </div>
</section>
```

### Flexbox Patterns
```jsx
// Horizontal center
<div className="flex justify-center">

// Both centered
<div className="flex items-center justify-center">

// Space between with wrap
<div className="flex flex-wrap items-center justify-between gap-4">

// Stack on mobile, row on desktop
<div className="flex flex-col md:flex-row gap-4">
```

### Grid Patterns
```jsx
// Services grid (Beliefy pattern)
<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">

// Stats grid
<div className="grid grid-cols-1 sm:grid-cols-3 gap-6">

// Testimonials
<div className="grid grid-cols-1 md:grid-cols-2 gap-6">

// Auto-fill responsive
<div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
```

---

## Spacing System

### Section Spacing
```jsx
// Standard section
<section className="py-28 lg:py-36">

// Tight section
<section className="py-16 lg:py-20">

// Hero section
<section className="min-h-screen pt-24 pb-16">
```

### Component Spacing
```jsx
// Card (Beliefy elevated card)
<div className="card-elevated card-elevated-hover rounded-2xl p-8">

// Button
<a className="px-7 py-3.5 rounded-full">

// Badge
<span className="text-xs px-3 py-1.5 rounded-full">
```

---

## Beliefy Design Tokens

### Colors
```
mint:         #059669  (primary accent)
mint-light:   #d1fae5  (accent backgrounds)
mint-bright:  #00ff88  (3D elements, decorative)
cyan-accent:  #0d9488  (secondary accent)
foreground:   hsl(220 15% 10%)  (near-black text)
background:   hsl(40 20% 98%)   (warm white)
muted-fg:     hsl(220 5% 46%)   (secondary text)
border:       hsl(220 10% 90%)  (subtle borders)
```

### Typography
```
font-sans:   DM Sans (body, UI)
font-serif:  Instrument Serif (editorial headings, italic accents)
font-mono:   JetBrains Mono (code, labels, terminal)
```

### Card Styles
```css
/* Elevated card — white surface with subtle shadow */
.card-elevated {
  background: hsl(0 0% 100%);
  border: 1px solid hsl(220 10% 92%);
  box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04);
}

/* Hover lift */
.card-elevated-hover:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.06), 0 12px 40px rgba(0,0,0,0.08);
  transform: translateY(-2px);
}
```

---

## Typography

### Heading Scale (Beliefy editorial style)
```jsx
// Hero headline — Instrument Serif at normal weight
<h1 className="text-5xl sm:text-6xl lg:text-7xl xl:text-[5.5rem] font-normal leading-[1.05] tracking-tight">

// Section heading — mixed sans + serif italic
<h2 className="text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight">
  Quality at <span className="font-serif italic">every layer</span>
</h2>

// Subsection
<h3 className="text-xl font-semibold">

// Mono label
<p className="text-xs font-mono font-light tracking-widest uppercase">
```

### Body Text
```jsx
// Large body (intros)
<p className="text-lg text-muted-foreground leading-relaxed">

// Standard body
<p className="text-base text-muted-foreground leading-relaxed">

// Small text (badges, captions)
<span className="text-xs text-muted-foreground">
```

---

## Animation Classes

### For GSAP Targeting
```jsx
// Beliefy uses class-based GSAP selectors:
.hero-headline    // Hero h1
.hero-label       // QA Outsourcing label
.hero-desc        // Hero description
.hero-cta         // Hero buttons
.hero-trust       // Trust line
.hero-3d          // 3D scene container
.section-heading  // All section headings
.service-card     // Service grid cards
.stat-card        // Stats cards
.testimonial-card // Testimonial cards
.cta-box          // CTA section
.marquee-strip    // Tools marquee
```

### CSS Transitions (hover states only)
```jsx
// Standard transition
<button className="transition-all duration-300">

// Scale on hover
<a className="hover:scale-105 active:scale-95">

// Color transition
<a className="transition-colors duration-200">
```

---

## Anti-Patterns

### Avoid
```jsx
// ❌ Arbitrary values when scale works
<div className="p-[13px]">
// ✅ Use the scale
<div className="p-3">

// ❌ Over-specifying defaults
<div className="flex flex-row flex-nowrap items-stretch justify-start">
// ✅ Defaults are fine
<div className="flex">

// ❌ @apply for everything
// ✅ Use @apply only for repeated complex patterns (card-elevated, glass-nav)

// ❌ Inline styles
<div style={{ marginTop: '20px' }}>
// ✅ Tailwind utilities
<div className="mt-5">

// ❌ opacity/autoAlpha in GSAP scroll animations (breaks visibility)
// ✅ Use y-translate and scale only for scroll-triggered elements
```
