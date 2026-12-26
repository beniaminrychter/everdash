/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Error_Nap_EndedInputs */



/**
* | output |
* | --- |
* | "This nap has already ended." |
*
* @param {Tablet_Napper_Error_Nap_EndedInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_error_nap_ended = /** @type {((inputs?: Tablet_Napper_Error_Nap_EndedInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Error_Nap_EndedInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Ta drzemka jest już zakończona.")
	return /** @type {LocalizedString} */ ("This nap has already ended.")
});