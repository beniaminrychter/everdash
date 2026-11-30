/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Pstryk_Avg_PeakInputs */



/**
* | output |
* | --- |
* | "Avg / Peak" |
*
* @param {Tablet_Pstryk_Avg_PeakInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_pstryk_avg_peak = /** @type {((inputs?: Tablet_Pstryk_Avg_PeakInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Pstryk_Avg_PeakInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Średnia / Szczyt")
	return /** @type {LocalizedString} */ ("Avg / Peak")
});