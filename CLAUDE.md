# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

WordPress Block Plugin that extends the core WordPress Separator block with animated and static sparkle/star pattern variations. Uses SVG-based animations with WordPress color/gradient support.

## Development Commands

```bash
# Development
npm install              # Install dependencies
npm start               # Development with hot reload
npm run build           # Development build

# Production
npm run build:production # Secure production build (strips debug code)
npm run restore-debug   # Restore debug code for development

# Quality Assurance
npm run lint:js         # JavaScript linting
npm run lint:css        # CSS linting
npm run format          # Code formatting

# Testing
npm run test:unit       # Unit tests
npm run test:e2e        # End-to-end tests

# Packaging
npm run plugin-zip      # Create WordPress plugin ZIP
```

## Architecture

### WordPress Block Extension Pattern
- Extends `core/separator` block using `addFilter()` hooks
- Registers 2 block styles: Animated Sparkle and Static Sparkle
- Uses Higher-Order Component pattern to inject custom controls
- Frontend rendering handled via `render_block` filter

### Key Directories
- `/src/` - Source code (index.js, style.css, frontend.js, block.json)
- `/build/` - Compiled assets (auto-generated)
- `/scripts/` - Build utilities (strip-debug.js)

### Core Files
- `awesome-sparkles.php` - Main plugin file with WordPress hooks
- `src/index.js` - Block extension logic (~800 lines)
- `src/style.css` - CSS animations and styling
- `src/frontend.js` - Dynamic sparkle regeneration
- `webpack.config.js` - Custom build configuration

## Technical Architecture

### Block Enhancement System
- Custom attributes injected into separator block schema
- `setSecureAttributes()` function handles input validation
- Unique ID generation prevents CSS/animation conflicts

### Color Integration
- WordPress color palette integration
- Gradient support (presets + custom)
- Multi-source color resolution: background, text, custom, CSS variables
- Priority-based color selection logic

### Animation System
- CSS custom properties for dynamic configuration
- Hardware-accelerated CSS transforms
- `prefers-reduced-motion` accessibility support
- SVG polygon-based 4-pointed stars for sparkle shapes
- Individual sparkle timing for natural twinkling effect

### Frontend JavaScript
- Dynamic sparkle regeneration based on container width
- ResizeObserver integration for responsive updates
- Debounced window resize handling

## Development Patterns

### Security Requirements
- All user inputs validated with bounds checking
- Production builds strip console.log statements via `strip-debug.js`
- Pattern validation for IDs and strings using regex
- WordPress nonce verification for admin actions

### Version Management
- Version numbers maintained in: `package.json`, `block.json`, `awesome-sparkles.php`
- Use `npm run build:production` for deployment builds
- Comprehensive changelog tracking in `changelog.txt`

### Block Configuration
- Block styles registered in `src/index.js` via `wp.domReady()`
- Animation speeds: 1-10 scale (converts to 0.5-5s CSS duration)
- Sparkle size: 8-35px, vertical amplitude: 0-30px
- Container height: 50-200px
- Twinkle randomness: 0-200%
- Custom controls added via `createHigherOrderComponent()` pattern

## WordPress Integration Notes
- Uses `@wordpress/scripts` build toolchain
- Block supports gradient through `block.json` configuration
- Compatible with Group, Row, and Stack layout blocks
- Frontend CSS loaded via `wp_enqueue_block_style()`
- Frontend JS conditionally loaded only when sparkle blocks present

## Related Plugin

This plugin was extracted from Awesome Squiggle. If users have existing sparkle separators from Awesome Squiggle v1.3.x, they will continue to work with this plugin installed.
