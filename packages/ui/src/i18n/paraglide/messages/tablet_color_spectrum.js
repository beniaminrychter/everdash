/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Color_SpectrumInputs */



/**
* | output |
* | --- |
* | "Color spectrum" |
*
* @param {Tablet_Color_SpectrumInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_color_spectrum = /** @type {((inputs?: Tablet_Color_SpectrumInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Color_SpectrumInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Spektrum kolorów")
	return /** @type {LocalizedString} */ ("Color spectrum")
});