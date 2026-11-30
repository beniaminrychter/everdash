/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Next_NapInputs */



/**
* | output |
* | --- |
* | "Next nap" |
*
* @param {Tablet_Napper_Next_NapInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_next_nap = /** @type {((inputs?: Tablet_Napper_Next_NapInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Next_NapInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Następna drzemka")
	return /** @type {LocalizedString} */ ("Next nap")
});