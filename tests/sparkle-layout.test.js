import { getSparkleLayout } from '../src/sparkle-layout';

test.each( [ 40, 315, 900, 1210 ] )(
	'places complete sparkles at both edges of a %ipx separator',
	( width ) => {
		const { radius, amplitude, centers } = getSparkleLayout(
			width,
			40,
			8,
			30
		);
		expect( radius ).toBe( 8 );
		expect( amplitude ).toBe( 12 );
		expect( centers[ 0 ] - radius ).toBe( 0 );
		expect( centers.at( -1 ) + radius ).toBe( width );
	}
);

test( 'fits one centered sparkle in a separator smaller than its diameter', () => {
	expect( getSparkleLayout( 9, 40, 8, 0 ) ).toEqual( {
		radius: 4.5,
		amplitude: 0,
		centers: [ 4.5 ],
	} );
} );

test( 'keeps large sparkles from overlapping in narrow separators', () => {
	expect( getSparkleLayout( 100, 100, 35, 0 ).centers ).toEqual( [ 50 ] );
} );
