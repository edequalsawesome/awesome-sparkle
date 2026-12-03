import { registerBlockStyle } from '@wordpress/blocks';
import { useBlockProps, InspectorControls } from '@wordpress/block-editor';
import {
	PanelBody,
	RangeControl,
	ToggleControl,
	SelectControl,
} from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { useEffect, useRef, useState } from '@wordpress/element';
import { select } from '@wordpress/data';
import { getSparkleLayout } from './sparkle-layout';
import './style.css';

// Security validation functions
const validateNumericInput = ( value, min, max, defaultValue ) => {
	if ( typeof value !== 'number' || isNaN( value ) ) {
		return defaultValue;
	}
	return Math.max( min, Math.min( max, value ) );
};

const validateStringInput = ( value, allowedPattern, maxLength = 100 ) => {
	if ( typeof value !== 'string' ) {
		return '';
	}

	// Limit length to prevent DoS
	value = value.substring( 0, maxLength );

	// Validate against pattern if provided
	if ( allowedPattern && ! allowedPattern.test( value ) ) {
		return '';
	}

	return value;
};

const validateGradientId = ( id ) => {
	const allowedPattern = /^[a-zA-Z0-9_-]+$/;
	return validateStringInput( id, allowedPattern, 50 );
};

const validateAnimationId = ( id ) => {
	const allowedPattern = /^[a-zA-Z0-9_-]+$/;
	return validateStringInput( id, allowedPattern, 50 );
};

// Secure attribute setter
const setSecureAttributes = ( setAttributes, updates ) => {
	const secureUpdates = {};

	for ( const [ key, value ] of Object.entries( updates ) ) {
		switch ( key ) {
			case 'animationSpeed':
				// Convert slider value (1-10) to duration
				const speedValue = validateNumericInput( value, 1, 10, 6 );
				const duration = ( 11 - speedValue ) * 0.5;
				secureUpdates[ key ] = duration;
				break;
			case 'sparkleSize':
				secureUpdates[ key ] = validateNumericInput( value, 8, 35, 18 );
				break;
			case 'sparkleVerticalAmplitude':
				secureUpdates[ key ] = validateNumericInput( value, 0, 30, 15 );
				break;
			case 'sparkleRandomness':
				secureUpdates[ key ] = validateNumericInput( value, 0, 200, 100 );
				break;
			case 'animationId':
				secureUpdates[ key ] = validateAnimationId( value );
				break;
			case 'gradientId':
				secureUpdates[ key ] = validateGradientId( value );
				break;
			case 'height':
				const allowedHeights = [
					'50px',
					'75px',
					'100px',
					'125px',
					'150px',
					'200px',
				];
				secureUpdates[ key ] = allowedHeights.includes( value )
					? value
					: '100px';
				break;
			case 'isAnimated':
				secureUpdates[ key ] = value === true;
				break;
			default:
				secureUpdates[ key ] = value;
		}
	}

	setAttributes( secureUpdates );
};

// Generate deterministic animation ID
const generateAnimationId = ( clientId = '', sparkleSize = 18 ) => {
	const baseId = 'sparkle-animation';
	const idString = `sparkle-${ sparkleSize }-${ clientId }`;
	let hash = 0;
	for ( let i = 0; i < idString.length; i++ ) {
		hash = ( hash << 5 ) - hash + idString.charCodeAt( i );
		hash = hash & hash;
	}
	const suffix = Math.abs( hash ).toString( 36 ).substring( 0, 6 );
	const id = `${ baseId }-${ suffix }`;
	return validateAnimationId( id );
};

// Generate deterministic gradient ID
const generateGradientId = ( gradient = '', clientId = '' ) => {
	const baseId = 'sparkle-gradient';
	let suffix = '';
	if ( gradient ) {
		let hash = 0;
		for ( let i = 0; i < gradient.length; i++ ) {
			hash = ( hash << 5 ) - hash + gradient.charCodeAt( i );
			hash = hash & hash;
		}
		suffix = Math.abs( hash ).toString( 36 ).substring( 0, 6 );
	} else {
		suffix = 'default';
	}
	const id = `${ baseId }-${ suffix }`;
	return validateGradientId( id );
};

// WordPress default gradients mapping
const wpDefaultGradients = {
	'vivid-cyan-blue-to-vivid-purple':
		'linear-gradient(135deg,rgba(6,147,227,1) 0%,rgb(155,81,224) 100%)',
	'light-green-cyan-to-vivid-green-cyan':
		'linear-gradient(135deg,rgb(122,220,180) 0%,rgb(0,208,130) 100%)',
	'luminous-vivid-amber-to-luminous-vivid-orange':
		'linear-gradient(135deg,rgba(252,185,0,1) 0%,rgba(255,105,0,1) 100%)',
	'luminous-vivid-orange-to-vivid-red':
		'linear-gradient(135deg,rgba(255,105,0,1) 0%,rgb(207,46,46) 100%)',
	'very-light-gray-to-cyan-bluish-gray':
		'linear-gradient(135deg,rgb(238,238,238) 0%,rgb(169,184,195) 100%)',
	'cool-to-warm-spectrum':
		'linear-gradient(135deg,rgb(74,234,220) 0%,rgb(238,44,130) 50%,rgb(254,248,76) 100%)',
	'blush-light-purple':
		'linear-gradient(135deg,rgb(255,206,236) 0%,rgb(152,150,240) 100%)',
	'blush-bordeaux':
		'linear-gradient(135deg,rgb(254,205,165) 0%,rgb(254,45,45) 50%,rgb(107,0,62) 100%)',
	'luminous-dusk':
		'linear-gradient(135deg,rgb(255,203,112) 0%,rgb(199,81,192) 50%,rgb(65,88,208) 100%)',
	'pale-ocean':
		'linear-gradient(135deg,rgb(255,245,203) 0%,rgb(182,227,212) 50%,rgb(51,167,181) 100%)',
	'electric-grass':
		'linear-gradient(135deg,rgb(202,248,128) 0%,rgb(113,206,126) 100%)',
	midnight: 'linear-gradient(135deg,rgb(2,3,129) 0%,rgb(40,116,252) 100%)',
};

// Resolve a gradient slug/var/custom to a concrete CSS linear-gradient string
const resolveGradientToCss = ( input ) => {
	if ( ! input ) return null;

	let value = String( input ).trim();

	const looksLikeSlug =
		! value.includes( 'gradient(' ) && ! value.startsWith( 'var(' );
	if ( looksLikeSlug ) {
		if ( wpDefaultGradients[ value ] ) return wpDefaultGradients[ value ];
	}

	if ( value.startsWith( 'var(--wp--preset--gradient--' ) ) {
		const m = value.match( /var\(--wp--preset--gradient--([^)]+)\)/ );
		if ( m && wpDefaultGradients[ m[ 1 ] ] ) {
			return wpDefaultGradients[ m[ 1 ] ];
		}
	}

	if ( value.startsWith( 'linear-gradient(' ) ) {
		return value;
	}

	return null;
};

// Simple gradient parser for basic linear gradients
const parseGradient = ( gradientInput ) => {
	if ( ! gradientInput )
		return {
			type: 'linear',
			stops: [
				{ color: '#667eea', offset: '0%' },
				{ color: '#764ba2', offset: '100%' },
			],
		};

	let gradientString =
		resolveGradientToCss( gradientInput ) || String( gradientInput );

	if ( ! gradientString ) return null;

	if ( gradientString.startsWith( 'var(--wp--preset--gradient--' ) ) {
		const m = gradientString.match(
			/var\(--wp--preset--gradient--([^)]+)\)/
		);
		if ( m && wpDefaultGradients[ m[ 1 ] ] ) {
			gradientString = wpDefaultGradients[ m[ 1 ] ];
		} else {
			return {
				type: 'linear',
				stops: [
					{ color: '#667eea', offset: '0%' },
					{ color: '#764ba2', offset: '100%' },
				],
			};
		}
	}

	const linearMatch = gradientString.match( /linear-gradient\((.*)\)$/ );
	if ( linearMatch ) {
		const content = linearMatch[ 1 ];

		const parts = [];
		let currentPart = '';
		let parenDepth = 0;

		for ( let i = 0; i < content.length; i++ ) {
			const char = content[ i ];
			if ( char === '(' ) parenDepth++;
			if ( char === ')' ) parenDepth--;

			if ( char === ',' && parenDepth === 0 ) {
				parts.push( currentPart.trim() );
				currentPart = '';
			} else {
				currentPart += char;
			}
		}
		if ( currentPart.trim() ) {
			parts.push( currentPart.trim() );
		}

		const stops = [];

		for ( const part of parts ) {
			if ( part.includes( 'deg' ) || part.includes( 'to ' ) ) continue;

			const colorMatch = part.match(
				/(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})/
			);
			const percentMatch = part.match( /(\d+%)/ );

			if ( colorMatch ) {
				const color = colorMatch[ 1 ];
				const offset = percentMatch
					? percentMatch[ 1 ]
					: stops.length === 0
					? '0%'
					: '100%';
				stops.push( { color, offset } );
			}
		}

		if ( stops.length >= 2 ) {
			let finalStops = stops;
			if ( stops.length > 3 ) {
				const firstStop = stops[ 0 ];
				const middleIndex = Math.floor( stops.length / 2 );
				const middleStop = stops[ middleIndex ];
				const lastStop = stops[ stops.length - 1 ];

				finalStops = [
					firstStop,
					{ ...middleStop, offset: '50%' },
					lastStop,
				];
			}

			return {
				type: 'linear',
				stops: finalStops,
			};
		}
	}

	return {
		type: 'linear',
		stops: [
			{ color: '#667eea', offset: '0%' },
			{ color: '#764ba2', offset: '100%' },
		],
	};
};

// Generate SVG elements for sparkles pattern
const generateSparkleElements = (
	sparkleSize = 18,
	verticalAmplitude = 15,
	containerWidth = 800,
	randomness = 100,
	viewportHeight
) => {
	sparkleSize = validateNumericInput( sparkleSize, 8, 35, 18 );
	verticalAmplitude = validateNumericInput( verticalAmplitude, 0, 30, 15 );
	if ( viewportHeight === undefined ) {
		containerWidth = validateNumericInput( containerWidth, 300, 5000, 800 );
	}
	randomness = validateNumericInput( randomness, 0, 200, 100 );

	const spacing = 50;
	const height = viewportHeight ?? 100;
	const midY = height / 2;

	const sparkleElements = [];
	let sparkleIndex = 0;

	const layout =
		viewportHeight === undefined
			? null
			: getSparkleLayout(
					containerWidth,
					height,
					sparkleSize,
					verticalAmplitude
			  );
	if ( layout ) {
		sparkleSize = layout.radius;
		verticalAmplitude = layout.amplitude;
	}
	const centers = layout?.centers ?? [];
	if ( ! layout ) {
		// Keep the legacy coordinate sequence for saved-block validation.
		const effectiveEnd = containerWidth - sparkleSize;
		for ( let x = sparkleSize; x <= effectiveEnd; x += spacing ) {
			centers.push( x );
		}
	}

	for ( const x of centers ) {
		const waveFrequency = 0.008;
		const offsetY = Math.sin( x * waveFrequency ) * verticalAmplitude;
		const sparkleY = midY + offsetY;

		const size = sparkleSize;
		const innerSize = size * 0.3;
		const rotation = 0;

		const points = [];
		for ( let i = 0; i < 8; i++ ) {
			const angle =
				( Math.PI * 2 * i ) / 8 + ( rotation * Math.PI ) / 180;
			const radius = i % 2 === 0 ? size : innerSize;
			const px = x + Math.cos( angle ) * radius;
			const py = sparkleY + Math.sin( angle ) * radius;
			points.push( `${ px },${ py }` );
		}

		const seed = ( x + sparkleIndex * 17 ) % 1600;
		const delayMs = Math.max(
			0,
			Math.round( seed * ( randomness / 100 ) )
		);
		const baseVar = ( sparkleIndex * 67 ) % 800;
		const durationMs =
			1200 + Math.max( 0, Math.round( baseVar * ( randomness / 100 ) ) );

		sparkleElements.push( {
			points: points.join( ' ' ),
			style: {
				animationDelay: `${ delayMs }ms`,
				animationDuration: `${ durationMs }ms`,
			},
		} );

		sparkleIndex++;
	}

	return sparkleElements;
};

// Helper function to check if current style is a sparkle style
const isSparkleStyle = ( className ) => {
	return (
		className &&
		( className.includes( 'is-style-animated-sparkle' ) ||
			className.includes( 'is-style-static-sparkle' ) )
	);
};

// Helper function to check if current style is animated
const isAnimatedStyle = ( className ) => {
	return className && className.includes( 'is-style-animated-sparkle' );
};

// Add sparkle-specific attributes to separator block
addFilter(
	'blocks.registerBlockType',
	'awesome-sparkles/separator-sparkle-attributes',
	( settings, name ) => {
		if ( name !== 'core/separator' ) {
			return settings;
		}

		return {
			...settings,
			supports: {
				...settings.supports,
				color: {
					...settings.supports?.color,
					gradients: true,
				},
			},
			attributes: {
				...settings.attributes,
				sparkleSize: {
					type: 'number',
					default: undefined,
				},
				sparkleVerticalAmplitude: {
					type: 'number',
					default: undefined,
				},
				sparkleRandomness: {
					type: 'number',
					default: undefined,
				},
				animationSpeed: {
					type: 'number',
					default: undefined,
				},
				height: {
					type: 'string',
					default: undefined,
				},
				animationId: {
					type: 'string',
					default: undefined,
				},
				gradientId: {
					type: 'string',
					default: undefined,
				},
			},
		};
	},
	20
);

// Enhanced separator edit component for sparkles
const withSparkleControls = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		const { attributes, setAttributes, name, clientId } = props;

		const [ viewport, setViewport ] = useState( {
			width: 800,
			height: 100,
		} );
		const containerRef = useRef( null );

		const { className = '', height = '100px', animationSpeed = 1.6 } =
			attributes || {};

		const isSparkle = isSparkleStyle( className );
		const isAnimated = isAnimatedStyle( className );

		let finalPaused = false;
		if ( className && className.includes( 'is-style-static-sparkle' ) ) {
			finalPaused = true;
		}

		const blockProps = useBlockProps( {
			className: isSparkle
				? `wp-block-separator awesome-sparkles-container ${ className }`.trim()
				: '',
			style: isSparkle
				? {
						height: height,
						backgroundColor: 'transparent',
						minHeight: '50px',
						[ '--animation-duration' ]: `${ animationSpeed }s`,
				  }
				: {},
		} );

		const setAttributesWithGradientCheck = ( updates ) => {
			const newUpdates = { ...updates };

			if ( updates.gradient || updates.style?.color?.gradient ) {
				const newGradient =
					updates.gradient || updates.style?.color?.gradient;
				const currentGradient =
					attributes.gradient || attributes.style?.color?.gradient;

				if (
					newGradient &&
					( ! attributes?.gradientId ||
						newGradient !== currentGradient )
				) {
					const newGradientId = generateGradientId(
						newGradient,
						clientId
					);
					newUpdates.gradientId = newGradientId;
				}
			}

			setAttributes( newUpdates );
		};

		useEffect( () => {
			if (
				name !== 'core/separator' ||
				! isSparkle ||
				! containerRef.current ||
				! window.ResizeObserver
			) {
				return;
			}

			const observer = new window.ResizeObserver( ( [ entry ] ) => {
				const { width, height: svgHeight } = entry.contentRect;
				if ( width > 0 && svgHeight > 0 ) {
					setViewport( { width, height: svgHeight } );
				}
			} );
			observer.observe( containerRef.current );
			return () => observer.disconnect();
		}, [ name, isSparkle ] );

		const {
			sparkleSize,
			sparkleVerticalAmplitude,
			sparkleRandomness,
			animationId,
			textColor,
			customTextColor,
			backgroundColor,
			customBackgroundColor,
			style,
			gradient,
			gradientId,
		} = attributes || {};

		useEffect( () => {
			if ( name !== 'core/separator' || ! isSparkle ) {
				return;
			}

			if ( sparkleSize === undefined ) {
				const currentGradient =
					gradient || style?.color?.gradient || '';
				setSecureAttributes( setAttributes, {
					sparkleSize: 18,
					sparkleVerticalAmplitude: 15,
					sparkleRandomness: 100,
					animationSpeed: 6,
					height: '100px',
					animationId: generateAnimationId( clientId, 18 ),
					gradientId: generateGradientId( currentGradient, clientId ),
				} );
				return;
			}

			if ( ! animationId ) {
				setSecureAttributes( setAttributes, {
					animationId: generateAnimationId(
						clientId,
						sparkleSize || 18
					),
				} );
			}

			if ( ! gradientId ) {
				setSecureAttributes( setAttributes, {
					gradientId: generateGradientId( '', '' ),
				} );
			}
		}, [
			name,
			isSparkle,
			sparkleSize,
			gradient,
			style,
			setAttributes,
			clientId,
			animationId,
			gradientId,
		] );

		useEffect( () => {
			if (
				name === 'core/separator' &&
				className?.includes( 'is-paused' ) &&
				! finalPaused
			) {
				setAttributes( {
					className: className
						.replace( /\bis-paused\b/g, '' )
						.replace( /\s+/g, ' ' )
						.trim(),
				} );
			}
		}, [ name, className, finalPaused, setAttributes ] );

		if ( name !== 'core/separator' ) {
			return <BlockEdit { ...props } />;
		}

		// Extract color from className
		const extractColorFromClassName = ( className ) => {
			if ( ! className ) return null;

			const bgColorMatch = className.match(
				/has-([a-zA-Z0-9-]+)-background-color/
			);
			if ( bgColorMatch ) {
				const colorSlug = bgColorMatch[ 1 ];
				return `var(--wp--preset--color--${ colorSlug })`;
			}

			const textColorMatch = className.match(
				/has-([a-zA-Z0-9-]+)-color(?!\s*background)/
			);
			if ( textColorMatch ) {
				const colorSlug = textColorMatch[ 1 ];
				return `var(--wp--preset--color--${ colorSlug })`;
			}

			return null;
		};

		// Get sparkle color for editor preview
		let sparkleColor = 'currentColor';
		let editorSparkleColor = 'currentColor';
		let finalGradient = null;

		if ( isSparkle ) {
			const customGradient = gradient || style?.color?.gradient;

			if ( customGradient ) {
				finalGradient = customGradient;
				if ( gradientId ) {
					editorSparkleColor = `url(#${ gradientId })`;
				} else {
					editorSparkleColor = 'currentColor';
				}
			} else {
				if ( backgroundColor ) {
					sparkleColor = `var(--wp--preset--color--${ backgroundColor })`;
				} else if ( customBackgroundColor ) {
					sparkleColor = customBackgroundColor;
				} else if ( style?.color?.background ) {
					sparkleColor = style.color.background;
				} else {
					const classNameColor =
						extractColorFromClassName( className );
					if ( classNameColor ) {
						sparkleColor = classNameColor;
					} else if ( textColor ) {
						sparkleColor = `var(--wp--preset--color--${ textColor })`;
					} else if ( customTextColor ) {
						sparkleColor = customTextColor;
					} else if ( style?.color?.text ) {
						sparkleColor = style.color.text;
					}
				}
				editorSparkleColor = sparkleColor;
			}
		}

		// If not a sparkle style, just return the normal block edit
		if ( ! isSparkle ) {
			return (
				<BlockEdit
					{ ...props }
					setAttributes={ setAttributesWithGradientCheck }
				/>
			);
		}

		return (
			<>
				<div style={ { display: 'none' } }>
					<BlockEdit
						{ ...props }
						setAttributes={ setAttributesWithGradientCheck }
					/>
				</div>

				<style>
					{ `
						@keyframes sparkle-shimmer {
							0% { opacity: 0.3; }
							50% { opacity: 1; }
							100% { opacity: 0.3; }
						}
						.awesome-sparkles-editor-preview .sparkle-element {
							animation: sparkle-shimmer var(--animation-duration, 1.6s) ease-in-out infinite;
						}
					` }
				</style>
				<div { ...blockProps }>
					<div
						className="awesome-sparkles-editor-preview"
						style={ {
							width: '100%',
							height: '100%',
							backgroundColor: 'transparent',
							display: 'flex',
							alignItems: 'center',
						} }
					>
						<svg
							ref={ containerRef }
							viewBox={ `0 0 ${ viewport.width } ${ viewport.height }` }
							preserveAspectRatio="xMidYMid meet"
							role="img"
							aria-label={ __(
								'Decorative sparkle divider',
								'awesome-sparkles'
							) }
							style={ {
								width: '100%',
								height: '100%',
								display: 'block',
							} }
						>
							<title>
								{ __( 'Sparkle separator', 'awesome-sparkles' ) }
							</title>
							<desc>
								{ __(
									'A decorative sparkle pattern used as a visual divider between content sections.',
									'awesome-sparkles'
								) }
							</desc>
							{ finalGradient &&
								gradientId &&
								( () => {
									const gradientData =
										parseGradient( finalGradient );
									return (
										<defs>
											<linearGradient
												id={ gradientId }
												x1="0%"
												y1="0%"
												x2="100%"
												y2="0%"
											>
												{ gradientData?.stops?.length >
												0
													? gradientData.stops.map(
															( stop, index ) => (
																<stop
																	key={
																		index
																	}
																	offset={
																		stop.offset
																	}
																	stopColor={
																		stop.color
																	}
																/>
															)
													  )
													: [
															<stop
																key="fallback-0"
																offset="0%"
																stopColor="#ff6b35"
															/>,
															<stop
																key="fallback-1"
																offset="100%"
																stopColor="#f7931e"
															/>,
													  ] }
											</linearGradient>
										</defs>
									);
								} )() }
							<g
								className={ `sparkle-group sparkle-group-${
									animationId || 'default'
								}` }
								fill={ editorSparkleColor }
							>
								{ generateSparkleElements(
									sparkleSize || 18,
									sparkleVerticalAmplitude ?? 15,
									viewport.width,
									sparkleRandomness ?? 100,
									viewport.height
								).map( ( sparkle, index ) => (
									<polygon
										key={ index }
										points={ sparkle.points }
										className="sparkle-element"
										style={ sparkle.style }
									/>
								) ) }
							</g>
						</svg>
					</div>
				</div>

				<InspectorControls group="settings">
					<PanelBody
						title={ __( 'Sparkle Settings', 'awesome-sparkles' ) }
						initialOpen={ true }
					>
						{ isAnimated && (
							<>
								<RangeControl
									label={ __(
										'Animation Speed',
										'awesome-sparkles'
									) }
									value={
										animationSpeed
											? Math.round(
													11 - animationSpeed / 0.5
											  )
											: 6
									}
									onChange={ ( value ) =>
										setSecureAttributes( setAttributes, {
											animationSpeed: value,
										} )
									}
									min={ 1 }
									max={ 10 }
									step={ 1 }
									help={ __(
										'Control how fast the sparkles animate (higher = faster)',
										'awesome-sparkles'
									) }
								/>
								<ToggleControl
									label={ __(
										'Reverse Animation',
										'awesome-sparkles'
									) }
									checked={ false }
									onChange={ () => {} }
									help={ __(
										'Sparkle animation direction is random by default',
										'awesome-sparkles'
									) }
									disabled
								/>
							</>
						) }
						<RangeControl
							label={ __(
								'Sparkle Size',
								'awesome-sparkles'
							) }
							value={ sparkleSize || 18 }
							onChange={ ( value ) =>
								setSecureAttributes( setAttributes, {
									sparkleSize: value,
								} )
							}
							min={ 8 }
							max={ 35 }
							help={ __(
								'Adjust the size of the sparkles',
								'awesome-sparkles'
							) }
						/>
						<RangeControl
							label={ __(
								'Sparkle Vertical Spread',
								'awesome-sparkles'
							) }
							value={ sparkleVerticalAmplitude ?? 15 }
							onChange={ ( value ) =>
								setSecureAttributes( setAttributes, {
									sparkleVerticalAmplitude: value,
								} )
							}
							min={ 0 }
							max={ 30 }
							help={ __(
								'Control how high and low the sparkles spread from the center line',
								'awesome-sparkles'
							) }
						/>
						<RangeControl
							label={ __(
								'Twinkle Randomness',
								'awesome-sparkles'
							) }
							value={ sparkleRandomness ?? 100 }
							onChange={ ( value ) =>
								setSecureAttributes( setAttributes, {
									sparkleRandomness: value,
								} )
							}
							min={ 0 }
							max={ 200 }
							help={ __(
								'Controls how varied the sparkle twinkle timing is. 0% = uniform, 100% = normal, 200% = highly varied.',
								'awesome-sparkles'
							) }
						/>
					</PanelBody>
					<PanelBody
						title={ __(
							'Sparkle Dimensions',
							'awesome-sparkles'
						) }
						initialOpen={ false }
					>
						<SelectControl
							label={ __(
								'Container Height',
								'awesome-sparkles'
							) }
							value={ height || '100px' }
							options={ [
								{ label: '50px', value: '50px' },
								{ label: '75px', value: '75px' },
								{ label: '100px', value: '100px' },
								{ label: '125px', value: '125px' },
								{ label: '150px', value: '150px' },
								{ label: '200px', value: '200px' },
							] }
							onChange={ ( value ) =>
								setSecureAttributes( setAttributes, {
									height: value,
								} )
							}
							help={ __(
								'Set the height of the sparkle container',
								'awesome-sparkles'
							) }
						/>
					</PanelBody>
				</InspectorControls>
			</>
		);
	};
}, 'withSparkleControls' );

// Apply the sparkle controls enhancement to separator blocks
addFilter(
	'editor.BlockEdit',
	'awesome-sparkles/sparkle-controls',
	withSparkleControls,
	20
);

// Override the save element for sparkle separators
addFilter(
	'blocks.getSaveElement',
	'awesome-sparkles/separator-sparkle-save',
	( element, blockType, attributes ) => {
		if ( blockType.name !== 'core/separator' ) {
			return element;
		}

		const className =
			element?.props?.className || attributes?.className || '';
		const isSparkle = isSparkleStyle( className );

		if ( ! isSparkle ) {
			return element;
		}

		const {
			sparkleSize = 18,
			sparkleVerticalAmplitude = 15,
			sparkleRandomness = 100,
			animationSpeed = 2.5,
			height = '100px',
			animationId,
			textColor,
			customTextColor,
			backgroundColor,
			customBackgroundColor,
			style,
			gradient,
			gradientId,
		} = attributes;

		// Extract color from className
		const extractColorFromClassName = ( className ) => {
			if ( ! className ) return null;

			const bgColorMatch = className.match(
				/has-([a-zA-Z0-9-]+)-background-color/
			);
			if ( bgColorMatch ) {
				return `var(--wp--preset--color--${ bgColorMatch[ 1 ] })`;
			}

			const textColorMatch = className.match(
				/has-([a-zA-Z0-9-]+)-color(?!\s*background)/
			);
			if ( textColorMatch ) {
				return `var(--wp--preset--color--${ textColorMatch[ 1 ] })`;
			}

			return null;
		};

		let finalPaused = false;
		if ( className && className.includes( 'is-style-static-sparkle' ) ) {
			finalPaused = true;
		}

		// Get sparkle color
		let sparkleColor = 'currentColor';
		let finalGradient = null;
		let usedGradientId = null;

		const customGradient = gradient || style?.color?.gradient;

		if ( customGradient ) {
			if ( gradientId ) {
				usedGradientId = gradientId;
				finalGradient = customGradient;
				sparkleColor = `url(#${ usedGradientId })`;
			} else {
				sparkleColor = 'currentColor';
			}
		} else {
			if ( backgroundColor ) {
				sparkleColor = `var(--wp--preset--color--${ backgroundColor })`;
			} else if ( customBackgroundColor ) {
				sparkleColor = customBackgroundColor;
			} else if ( style?.color?.background ) {
				sparkleColor = style.color.background;
			} else {
				const classNameColor = extractColorFromClassName( className );
				if ( classNameColor ) {
					sparkleColor = classNameColor;
				} else if ( textColor ) {
					sparkleColor = `var(--wp--preset--color--${ textColor })`;
				} else if ( customTextColor ) {
					sparkleColor = customTextColor;
				} else if ( style?.color?.text ) {
					sparkleColor = style.color.text;
				}
			}
		}

		// Build class names
		let classNames = [ 'wp-block-separator', 'awesome-sparkles-container' ];

		if ( className ) {
			const existingClasses = className
				.split( ' ' )
				.filter(
					( cls ) =>
						cls &&
						cls !== 'wp-block-separator' &&
						cls !== 'awesome-sparkles-container'
				);
			classNames.push( ...existingClasses );
		}

		if ( finalPaused && ! classNames.includes( 'is-paused' ) ) {
			classNames.push( 'is-paused' );
		}

		const combinedClassName = [ ...new Set( classNames ) ].join( ' ' );

		const inlineStyles = {
			height: height,
			backgroundColor: 'transparent',
			[ '--animation-duration' ]: `${ animationSpeed }s`,
		};

		if ( style ) {
			const { color, ...otherStyles } = style;
			Object.assign( inlineStyles, otherStyles );
			inlineStyles.backgroundColor = 'transparent';
		}

		// Data attributes for frontend sparkle regeneration
		const sparkleDataAttrs = {
			'data-sparkle-size': String(
				Math.max( 8, Math.min( 35, sparkleSize || 18 ) )
			),
			'data-sparkle-vertical-amplitude': String(
				Math.max( 0, Math.min( 30, sparkleVerticalAmplitude || 15 ) )
			),
			'data-animation-speed': String(
				Math.max( 0.5, Math.min( 5, animationSpeed || 1.6 ) )
			),
			'data-sparkle-randomness': String(
				Math.max( 0, Math.min( 200, sparkleRandomness ?? 100 ) )
			),
		};

		const viewBoxWidth = 800;

		return (
			<div
				className={ combinedClassName }
				style={ inlineStyles }
				{ ...sparkleDataAttrs }
			>
				<svg
					viewBox={ `0 0 ${ viewBoxWidth } 100` }
					preserveAspectRatio="none"
					role="img"
					aria-label={ __(
						'Decorative sparkle divider',
						'awesome-sparkles'
					) }
					style={ {
						width: '100%',
						height: '100%',
						display: 'block',
					} }
				>
					<title>
						{ __( 'Sparkle separator', 'awesome-sparkles' ) }
					</title>
					<desc>
						{ __(
							'A decorative sparkle pattern used as a visual divider between content sections.',
							'awesome-sparkles'
						) }
					</desc>
					{ finalGradient &&
						usedGradientId &&
						( () => {
							const gradientData = parseGradient( finalGradient );
							return (
								<defs>
									<linearGradient
										id={ usedGradientId }
										x1="0%"
										y1="0%"
										x2="100%"
										y2="0%"
									>
										{ gradientData?.stops?.length > 0
											? gradientData.stops.map(
													( stop, index ) => (
														<stop
															key={ index }
															offset={
																stop.offset
															}
															stopColor={
																stop.color
															}
														/>
													)
											  )
											: [
													<stop
														key="fallback-0"
														offset="0%"
														stopColor="#ff6b35"
													/>,
													<stop
														key="fallback-1"
														offset="100%"
														stopColor="#f7931e"
													/>,
											  ] }
									</linearGradient>
								</defs>
							);
						} )() }
					<g
						className={ `sparkle-group ${
							animationId
								? `sparkle-group-${ animationId }`
								: ''
						}` }
						fill={ sparkleColor }
						style={ {
							transformOrigin: 'center',
							animation: 'none',
						} }
					>
						{ generateSparkleElements(
							sparkleSize,
							sparkleVerticalAmplitude,
							viewBoxWidth,
							sparkleRandomness
						).map( ( sparkle, index ) => (
							<polygon
								key={ index }
								points={ sparkle.points }
								className="sparkle-element"
								style={ sparkle.style }
							/>
						) ) }
					</g>
				</svg>
			</div>
		);
	},
	20
);

// Register block styles for sparkle options
wp.domReady( () => {
	// Animated Sparkle Style
	registerBlockStyle( 'core/separator', {
		name: 'animated-sparkle',
		label: __( 'Animated Sparkle', 'awesome-sparkles' ),
		isDefault: false,
	} );

	// Static Sparkle Style
	registerBlockStyle( 'core/separator', {
		name: 'static-sparkle',
		label: __( 'Static Sparkle', 'awesome-sparkles' ),
		isDefault: false,
	} );
} );
