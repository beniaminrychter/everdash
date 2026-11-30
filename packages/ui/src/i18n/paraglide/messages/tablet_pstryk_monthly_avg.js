/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Pstryk_Monthly_AvgInputs */



/**
* | output |
* | --- |
* | "Monthly avg" |
*
* @param {Tablet_Pstryk_Monthly_AvgInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_pstryk_monthly_avg = /** @type {((inputs?: Tablet_Pstryk_Monthly_AvgInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Pstryk_Monthly_AvgInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Śr. mies.")
	return /** @type {LocalizedString} */ ("Monthly avg")
});