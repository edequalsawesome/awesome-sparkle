/**
 * Strip Debug Script
 *
 * Removes console.log statements from production PHP builds.
 * Run with: node scripts/strip-debug.js
 */

const fs = require( 'fs' );
const path = require( 'path' );

const phpFile = path.join( __dirname, '..', 'awesome-sparkles.php' );

try {
	let content = fs.readFileSync( phpFile, 'utf8' );

	// Remove any PHP error_log debug statements
	const originalLength = content.length;
	content = content.replace(
		/^\s*error_log\s*\([^)]+\);\s*$/gm,
		''
	);

	// Remove any commented debug lines
	content = content.replace(
		/^\s*\/\/\s*DEBUG:.*$/gm,
		''
	);

	// Clean up multiple consecutive blank lines
	content = content.replace( /\n{3,}/g, '\n\n' );

	if ( content.length !== originalLength ) {
		fs.writeFileSync( phpFile, content );
		console.log( 'Debug statements stripped from awesome-sparkles.php' );
	} else {
		console.log( 'No debug statements found to strip.' );
	}
} catch ( error ) {
	console.error( 'Error processing file:', error.message );
	process.exit( 1 );
}
