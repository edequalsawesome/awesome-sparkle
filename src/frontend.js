/**
 * Frontend JavaScript for Awesome Sparkles
 * Handles dynamic sparkle generation based on container width
 */

import { getSparkleLayout } from './sparkle-layout';

( function () {
	'use strict';

	// Helper function to generate sparkle elements dynamically
	function generateSparkleElements(
		sparkleSize,
		verticalAmplitude,
		width,
		height,
		isAnimated,
		randomness
	) {
		const {
			centers,
			radius: size,
			amplitude,
		} = getSparkleLayout( width, height, sparkleSize, verticalAmplitude );
		const sparkleElements = [];
		let sparkleIndex = 0;

		for ( const x of centers ) {
			// Create Y variation based on vertical amplitude
			const waveFrequency = 0.008;
			const offsetY = Math.sin( x * waveFrequency ) * amplitude;
			const sparkleY = height / 2 + offsetY;

			// Create a 4-pointed star sparkle shape
			const innerSize = size * 0.3;
			const rotation = 0;

			// Calculate points for a 4-pointed star
			const points = [];
			for ( let i = 0; i < 8; i++ ) {
				const angle =
					( Math.PI * 2 * i ) / 8 + ( rotation * Math.PI ) / 180;
				const radius = i % 2 === 0 ? size : innerSize;
				const px = x + Math.cos( angle ) * radius;
				const py = sparkleY + Math.sin( angle ) * radius;
				points.push( `${ px },${ py }` );
			}

			// Calculate timing for twinkling animation
			const seed = ( x + sparkleIndex * 17 ) % 1600;
			const randScale =
				Math.max(
					0,
					Math.min(
						200,
						Number.isFinite( randomness ) ? randomness : 100
					)
				) / 100;
			const delayMs = Math.round( seed * randScale );
			const durationMs =
				1200 +
				Math.round( ( ( sparkleIndex * 67 ) % 800 ) * randScale );

			sparkleElements.push( {
				points: points.join( ' ' ),
				delay: delayMs,
				duration: durationMs,
				isAnimated,
			} );

			sparkleIndex++;
		}

		return sparkleElements;
	}

	// Function to update sparkles for a specific container
	function updateSparkles( svg, width, height ) {
		const container = svg.parentElement;
		const sparkleGroup = svg.querySelector( '.sparkle-group' );

		if ( ! container || ! sparkleGroup || width <= 0 || height <= 0 ) {
			return; // Not a sparkle separator
		}

		// Get attributes from data attributes or defaults
		const sparkleSize = Math.max(
			8,
			Math.min( 35, parseInt( container.dataset.sparkleSize, 10 ) || 18 )
		);
		const verticalAmplitude = parseFloat(
			container.dataset.sparkleVerticalAmplitude ?? '15'
		);
		const isAnimated = ! container.classList.contains(
			'is-style-static-sparkle'
		);
		const animationSpeedSec = Math.max(
			0.5,
			Math.min( 5, parseFloat( container.dataset.animationSpeed ) || 1.6 )
		);
		const isPaused = container.classList.contains( 'is-paused' );
		const randomness = parseFloat(
			container.dataset.sparkleRandomness ?? '100'
		);

		svg.setAttribute( 'viewBox', `0 0 ${ width } ${ height }` );
		svg.setAttribute( 'preserveAspectRatio', 'xMidYMid meet' );

		// Generate new sparkle elements
		const sparkleElements = generateSparkleElements(
			sparkleSize,
			verticalAmplitude,
			width,
			height,
			isAnimated && ! isPaused,
			randomness
		);

		// Clear existing sparkles
		sparkleGroup.innerHTML = '';

		// Add new sparkles
		sparkleElements.forEach( ( sparkle ) => {
			const polygon = document.createElementNS(
				'http://www.w3.org/2000/svg',
				'polygon'
			);
			polygon.setAttribute( 'points', sparkle.points );
			polygon.setAttribute( 'class', 'sparkle-element' );

			if ( sparkle.isAnimated ) {
				// Scale duration around the chosen animation speed from the editor
				const baseAvg = 1600;
				const scale = ( animationSpeedSec * 1000 ) / baseAvg;
				const scaledDuration = Math.max(
					300,
					Math.round( sparkle.duration * scale )
				);
				polygon.style.animationName = 'sparkle-shimmer';
				polygon.style.animationTimingFunction = 'ease-in-out';
				polygon.style.animationIterationCount = 'infinite';
				polygon.style.animationDuration = `${ scaledDuration }ms`;
				polygon.style.animationDelay = `${ sparkle.delay }ms`;
			} else {
				polygon.style.opacity = '0.8';
				polygon.style.transform = 'scale(1)';
			}

			sparkleGroup.appendChild( polygon );
		} );
	}

	const observer =
		typeof window.ResizeObserver === 'undefined'
			? null
			: new window.ResizeObserver( ( entries ) => {
					for ( const { target, contentRect } of entries ) {
						updateSparkles(
							target,
							contentRect.width,
							contentRect.height
						);
					}
			  } );

	const observed = new WeakSet();

	// Function to handle all sparkle separators
	function handleAllSparkles( force = false ) {
		const sparkleContainers = document.querySelectorAll(
			'.wp-block-separator.is-style-animated-sparkle, .wp-block-separator.is-style-static-sparkle'
		);

		sparkleContainers.forEach( ( container ) => {
			const svg = container.querySelector( ':scope > svg' );
			if ( ! svg ) {
				return;
			}
			if ( ! observer || force === true ) {
				updateSparkles( svg, svg.clientWidth, svg.clientHeight );
			}
			if ( observer && ! observed.has( svg ) ) {
				observed.add( svg );
				observer.observe( svg );
			}
		} );
	}

	// Initialize on DOM ready
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', handleAllSparkles );
	} else {
		handleAllSparkles();
	}

	// Handle window resize with debouncing
	let resizeTimeout;
	window.addEventListener( 'resize', function () {
		clearTimeout( resizeTimeout );
		resizeTimeout = setTimeout( handleAllSparkles, 250 );
	} );

	// Handle dynamic content changes (e.g., in block editor)
	if ( typeof wp !== 'undefined' && wp.domReady ) {
		wp.domReady( handleAllSparkles );
	}

	// Expose function globally for potential use by other scripts
	window.awesomeSparklesUpdateSparkles = () => handleAllSparkles( true );
} )();
