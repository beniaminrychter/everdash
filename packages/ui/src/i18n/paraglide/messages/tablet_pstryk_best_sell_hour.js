/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Pstryk_Best_Sell_HourInputs */



/**
* | output |
* | --- |
* | "Best sell hour" |
*
* @param {Tablet_Pstryk_Best_Sell_HourInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_pstryk_best_sell_hour = /** @type {((inputs?: Tablet_Pstryk_Best_Sell_HourInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Pstryk_Best_Sell_HourInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Najwyższa sprzedaż")
	return /** @type {LocalizedString} */ ("Best sell hour")
});