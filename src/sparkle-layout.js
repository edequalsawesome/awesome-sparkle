// Lay out complete stars in SVG units that match the rendered viewport.
export function getSparkleLayout( width, height, size, spread ) {
	const radius = Math.min( size, width / 2, height / 2 );
	const amplitude = Math.min(
		Number.isFinite( spread ) ? Math.max( 0, spread ) : 15,
		height / 2 - radius
	);
	const span = width - 2 * radius;
	const intervals = Math.min(
		Math.max( 1, Math.round( span / 50 ) ),
		Math.floor( span / ( 2 * radius ) )
	);
	const centers = intervals
		? Array.from(
				{ length: intervals + 1 },
				( _, index ) => radius + ( index * span ) / intervals
		  )
		: [ width / 2 ];

	return { radius, amplitude, centers };
}
