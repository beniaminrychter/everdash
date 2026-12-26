/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Error_ConflictInputs */



/**
* | output |
* | --- |
* | "Another nap is still open. End it first." |
*
* @param {Tablet_Napper_Error_ConflictInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_error_conflict = /** @type {((inputs?: Tablet_Napper_Error_ConflictInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Error_ConflictInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Inna drzemka wciąż trwa. Najpierw ją zakończ.")
	return /** @type {LocalizedString} */ ("Another nap is still open. End it first.")
});