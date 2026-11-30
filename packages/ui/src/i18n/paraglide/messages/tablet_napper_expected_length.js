/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Expected_LengthInputs */



/**
* | output |
* | --- |
* | "Expected length" |
*
* @param {Tablet_Napper_Expected_LengthInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_expected_length = /** @type {((inputs?: Tablet_Napper_Expected_LengthInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Expected_LengthInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Przewidywany czas")
	return /** @type {LocalizedString} */ ("Expected length")
});