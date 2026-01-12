# Orb + Chat UI Improvements Plan

## Overview
This document outlines the implementation plan for enhancing the Orb interface and chat experience in GAIA Voice.

---

## 1. Orb + Text Interaction Improvements

### 1.1 Circular Text Mask (High Priority)
**Current:** Linear gradient mask in OrbInterfaceView.tsx:251-252
**Target:** True circular containment matching the orb shape

```tsx
// Replace linear gradient with circular clip-path
style={{
    clipPath: 'circle(22.5vmin at center)',
    WebkitClipPath: 'circle(22.5vmin at center)'
}}
```

**Files to modify:** `components/OrbInterfaceView.tsx`

### 1.2 Text Shadow Glow When Speaking (High Priority)
Add dynamic text glow that activates during GAIA's responses.

```tsx
// In the GAIA message div, add conditional glow
className={`... ${isSpeaking ? 'drop-shadow-[0_0_20px_rgba(48,159,146,0.6)]' : ''}`}
```

**Files to modify:** `components/OrbInterfaceView.tsx`

### 1.3 Responsive Text Container (Medium Priority)
Use CSS clamp() for better mobile/desktop scaling.

```tsx
// Replace fixed 45vmin with responsive sizing
className="w-[clamp(280px,45vmin,500px)] h-[clamp(280px,45vmin,500px)]"
```

**Files to modify:** `components/OrbInterfaceView.tsx`

---

## 2. Chat Bubble Enhancements

### 2.1 User Bubble Speech Tail (Medium Priority)
Add a triangular tail to user messages pointing right.

```tsx
// Add pseudo-element via Tailwind arbitrary values or separate CSS
<span className="... relative after:content-[''] after:absolute after:right-[-8px] after:top-3
    after:border-l-[8px] after:border-l-white/10
    after:border-y-[6px] after:border-y-transparent">
    {msg.text}
</span>
```

### 2.2 Timestamp Display on Hover (Low Priority)
Show relative timestamps ("2m ago") on message hover.

```tsx
// Add timestamp state and hover handler
const [hoveredMsg, setHoveredMsg] = useState<number | null>(null);

// In message render
<div onMouseEnter={() => setHoveredMsg(idx)} onMouseLeave={() => setHoveredMsg(null)}>
    {hoveredMsg === idx && (
        <span className="text-[10px] text-white/30">
            {formatRelativeTime(msg.timestamp)}
        </span>
    )}
</div>
```

**New utility needed:** `utils/formatRelativeTime.ts`

### 2.3 Message Grouping (Low Priority)
Group consecutive messages from the same role to reduce visual clutter.

```tsx
// Add logic to detect consecutive messages
const shouldShowAvatar = idx === 0 || messages[idx - 1].role !== msg.role;
```

---

## 3. Auto-Scroll Improvements

### 3.1 Scroll Lock on User Interaction (High Priority)
Pause auto-scroll when user manually scrolls up, resume when they scroll to bottom.

```tsx
// Add scroll position tracking
const [userScrolled, setUserScrolled] = useState(false);

const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setUserScrolled(!isAtBottom);
};

// Conditional auto-scroll
useEffect(() => {
    if (!userScrolled && scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
}, [messages.length, userScrolled]);
```

**Files to modify:** `components/OrbInterfaceView.tsx`

### 3.2 Smooth Per-Line Scroll During Typewriter (Medium Priority)
Scroll per new line during typewriter animation instead of per mutation.

```tsx
// In TypewriterText, emit events on newline
onNewLine?: () => void;

// Detect newline in interval
if (text.charAt(currentIndex) === '\n') {
    onNewLine?.();
}
```

**Files to modify:**
- `components/TypewriterText.tsx`
- `components/OrbInterfaceView.tsx`

---

## 4. Visual Feedback Enhancements

### 4.1 Voice Mode Pulsing Ring (Medium Priority)
Add a pulsing ring around the orb during voice input.

```tsx
// In OGLOrb.tsx or as overlay in OrbInterfaceView.tsx
{liveConnected && (
    <motion.div
        animate={{ scale: [1, 1.05, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute inset-0 border-2 border-[#309F92]/30 rounded-full"
    />
)}
```

### 4.2 Loading Skeleton (Low Priority)
Replace "Gaia is thinking" dots with a subtle orb shimmer effect.

```tsx
// Modify OGLOrb to accept a "thinking" prop
<OGLOrb thinking={isProcessing} />

// Inside OGLOrb, increase intensity/wobble when thinking
```

**Files to modify:**
- `components/OGLOrb.tsx`
- `components/OrbInterfaceView.tsx`

### 4.3 Message Fade-In Animation (Low Priority)
Add entrance animations for messages.

```tsx
<motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3 }}
>
    {/* message content */}
</motion.div>
```

---

## 5. Polish Features (Future)

### 5.1 Sound Design
- Message send: Soft "whoosh"
- Message receive: Gentle chime
- Connection established: Ambient tone

**Implementation:** Use Web Audio API or Howler.js

### 5.2 Haptic Patterns (Mobile)
```tsx
// Different patterns for send vs receive
const hapticSend = () => navigator.vibrate?.([50]);
const hapticReceive = () => navigator.vibrate?.([30, 50, 30]);
```

### 5.3 Conversation History Navigation
- Swipe gestures for mobile
- Timeline scrubber for desktop
- "Jump to bottom" button when scrolled up

---

## Implementation Priority

| Priority | Feature | Effort |
|----------|---------|--------|
| High | Circular text mask | Low |
| High | Text shadow glow | Low |
| High | Scroll lock on interaction | Medium |
| Medium | Responsive text container | Low |
| Medium | User bubble tail | Low |
| Medium | Voice mode pulsing ring | Medium |
| Medium | Per-line typewriter scroll | Medium |
| Low | Timestamp on hover | Medium |
| Low | Message grouping | Medium |
| Low | Loading skeleton | High |
| Low | Message fade-in | Low |
| Future | Sound design | High |
| Future | Haptic patterns | Low |
| Future | History navigation | High |

---

## Quick Wins (Can implement immediately)

1. **Circular clip-path** - 1 line change
2. **Text glow on speaking** - 1 line change
3. **Scroll lock detection** - ~15 lines

## Files Summary

| File | Changes |
|------|---------|
| `components/OrbInterfaceView.tsx` | Most changes |
| `components/TypewriterText.tsx` | onNewLine callback |
| `components/OGLOrb.tsx` | thinking prop |
| `utils/formatRelativeTime.ts` | New file (optional) |
