# PixelStack & Aidea — AI Context Document

## Purpose of This Document

This document provides persistent context for AI systems interacting with the PixelStack ecosystem and the Aidea platform.  

Its goal is to ensure that AI agents:

- Understand the product vision
- Maintain architectural and design consistency
- Follow the defined visual system
- Avoid random design decisions
- Generate UI and code aligned with the product philosophy

This document acts as a **long‑term product memory for AI systems**.

---

# 1. Product Overview

## PixelStack

PixelStack is a modular software ecosystem designed to host multiple digital platforms within a unified infrastructure.

It provides:

- scalable application architecture
- shared design systems
- modular feature domains
- extensible AI integration
- marketplace capabilities
- developer‑friendly infrastructure

PixelStack functions as the **foundation platform** where multiple products and services can coexist.

---

## Aidea

Aidea is an **AI‑powered idea architecture platform** designed to help people capture, structure, analyze, and evolve ideas.

It focuses on transforming raw thoughts into structured knowledge systems.

Core philosophy:

> Ideas should not remain unstructured text.  
> They should become visual, structured, and evolvable systems.

Aidea acts as a **thinking environment** rather than just a note‑taking tool.

---

# 2. Core Concept of Aidea

Aidea revolves around three primary stages of idea development.

### 1. Idea Capture

Users can write raw thoughts or concepts without structure.

Example:

"I want to build an AI startup for education."

The system captures the idea in its raw form.

---

### 2. Idea Structuring

AI transforms raw ideas into structured components such as:

- market
- product
- monetization
- risks
- roadmap
- competitors

This process converts a simple idea into an **organized conceptual framework**.

---

### 3. Visual Thinking

Ideas are represented visually using:

- graphs
- mind maps
- structured diagrams
- conceptual networks

This enables users to explore relationships between concepts and expand ideas visually.

---

# 3. Platform Capabilities

Aidea supports several integrated domains.

### Workspace System

Users operate inside workspaces where they can:

- create ideas
- collaborate
- manage knowledge
- build structured thinking systems

---

### Idea Graph Engine

Ideas can be represented as graph structures.

Nodes may represent:

- concepts
- features
- risks
- market elements
- strategic decisions

Edges represent relationships between these elements.

---

### Knowledge Hub

Aidea can store structured knowledge related to ideas, research, and insights.

---

### Community Layer

Users may share ideas, discussions, and knowledge with the community.

Features include:

- idea sharing
- discussions
- feedback
- idea remixing or forking

---

### Marketplace

A marketplace may exist for:

- idea templates
- AI tools
- plugins
- knowledge assets

---

# 4. AI Integration Philosophy

AI within Aidea acts as a **thinking assistant**, not just a chatbot.

Its roles include:

- structuring ideas
- suggesting idea branches
- analyzing opportunities
- mapping relationships
- generating visual structures

AI should enhance **cognitive workflows** rather than replace human thinking.

---

# 5. Design Philosophy

The interface should communicate the feeling of:

- clarity
- intelligence
- focus
- cognitive exploration

Design inspiration sources include:

- Linear
- Vercel
- Raycast
- Arc Browser
- modern developer tools

The visual style should feel:

- minimal
- modern
- futuristic
- calm
- structured

The interface must prioritize **readability and mental clarity**.

---

# 6. Visual System Rules

All UI must follow a consistent visual system.

Random spacing, radius values, or typography sizes must never be used.

Every visual element must follow the defined scales below.

---

# 7. Spacing System

All spacing must follow an **8‑point grid system**.

Allowed spacing values:

```
4px
8px
12px
16px
24px
32px
48px
64px
96px
128px
```

Spacing should be used for:

- padding
- margins
- layout gaps
- section spacing

Values outside this scale should not be introduced.

---

# 8. Border Radius System

Rounded corners must follow a predefined scale.

Allowed radius values:

```
4px
6px
8px
12px
16px
20px
24px
999px (fully rounded)
```

Usage examples:

Small UI elements (inputs, buttons)

```
8px
```

Cards and containers

```
16px
```

Large surfaces or modals

```
20px – 24px
```

Circular elements

```
999px
```

Random radius values must not be used.

---

# 9. Typography Scale

Typography must follow a fixed scale.

Allowed font sizes:

```
12px
14px
16px
18px
20px
24px
30px
36px
48px
60px
```

Typical usage:

Body text

```
16px
```

Secondary text

```
14px
```

Section headings

```
24px
```

Hero titles

```
48px – 60px
```

---

# 10. Color System

The interface uses a dark‑first design system.

Primary colors:

Primary

```
#7C5CFF
```

Accent

```
#00E5A8
```

Background

```
#0B0F19
```

Surface

```
#111827
```

Border

```
#1F2937
```

The interface should follow the **60 / 30 / 10 color rule**:

- 60% background
- 30% surfaces
- 10% accent colors

---

# 11. Gradient Usage

Gradients must remain subtle and minimal.

Example gradient:

```
#7C5CFF → #5B8CFF
```

Example CSS:

```
linear-gradient(135deg, #7C5CFF 0%, #5B8CFF 100%)
```

Gradients should primarily be used for:

- highlights
- hero sections
- accent elements
- focus states

They should not dominate the interface.

---

# 12. Shadow System

Shadow values should remain consistent.

Small shadow

```
0 2px 8px rgba(0,0,0,0.1)
```

Medium shadow

```
0 8px 24px rgba(0,0,0,0.15)
```

Large shadow

```
0 16px 40px rgba(0,0,0,0.2)
```

Shadows should be subtle and used primarily for elevation.

---

# 13. Interface Principles

The interface must follow these core principles.

### Consistency

All UI elements must follow the defined visual scales.

---

### Clarity

Information hierarchy must be immediately understandable.

---

### Breathing Space

Layouts must avoid clutter and allow visual breathing room.

---

### Cognitive Focus

The interface should support thinking and idea exploration.

Distractions should be minimized.

---

# 14. AI Design Guidelines

When AI generates UI or design decisions it must:

- follow the defined visual scales
- avoid introducing random spacing values
- maintain design consistency
- prioritize readability and cognitive clarity
- keep the interface minimal and structured

AI should treat the visual system defined here as **strict design constraints**.

---

End of document.