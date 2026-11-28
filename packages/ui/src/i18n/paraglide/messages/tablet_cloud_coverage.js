/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Cloud_CoverageInputs */



/**
* | output |
* | --- |
* | "Cloud coverage" |
*
* @param {Tablet_Cloud_CoverageInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_cloud_coverage = /** @type {((inputs?: Tablet_Cloud_CoverageInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Cloud_CoverageInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Zachmurzenie")
	return /** @type {LocalizedString} */ ("Cloud coverage")
});