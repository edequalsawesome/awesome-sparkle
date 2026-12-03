# Changelog

All notable changes to Awesome Sparkles will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [2026.12.03.01] - 2026-12-03

### Fixed
- Preserve sparkle shape and space whole sparkles across the rendered separator in the editor and on the frontend.

## [2026.02.20] - 2026-02-20

### Fixed
- Full-width (alignfull) sparkles no longer appear stretched/distorted
- Added proper width calculation for block themes using global padding
- Added support for `.is-layout-constrained` and `.wp-block-post-content` containers
- Added base alignfull rule for classic themes and centered layouts

### Added
- Editor-specific alignfull CSS so full-width sparkles preview correctly in block editor

## [2026.01.28] - 2026-01-28

### Added
- Initial release (extracted from Awesome Squiggle v1.3.2)
- Animated Sparkle block style with twinkling 4-pointed stars
- Static Sparkle block style for non-animated display
- Sparkle Size control (8-35px)
- Sparkle Vertical Spread control (0-30px)
- Twinkle Randomness control (0-200%)
- Container Height options (50-200px)
- Animation Speed control (1-10 scale)
- Full WordPress color palette support
- Gradient support (presets and custom)
- Dynamic sparkle regeneration on container resize
- Frontend JavaScript for responsive sparkle display
- Reduced motion accessibility support
- High contrast mode support
- Flex/Grid container compatibility
- Full width (alignfull) support

### Security
- Server-side validation for all block attributes
- Input bounds checking for numeric values
- Pattern validation for ID strings
- REST API attribute validation

### Developer
- WordPress Scripts build toolchain
- Custom webpack configuration with frontend entry point
- Strip-debug script for production builds
- Comprehensive CLAUDE.md documentation
