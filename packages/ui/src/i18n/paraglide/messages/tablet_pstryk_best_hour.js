/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Pstryk_Best_HourInputs */



/**
* | output |
* | --- |
* | "Best hour" |
*
* @param {Tablet_Pstryk_Best_HourInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_pstryk_best_hour = /** @type {((inputs?: Tablet_Pstryk_Best_HourInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Pstryk_Best_HourInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Najtańsza godzina")
	return /** @type {LocalizedString} */ ("Best hour")
});