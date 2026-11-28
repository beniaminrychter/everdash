/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Next_24_HoursInputs */



/**
* | output |
* | --- |
* | "Next 24 hours" |
*
* @param {Tablet_Next_24_HoursInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_next_24_hours = /** @type {((inputs?: Tablet_Next_24_HoursInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Next_24_HoursInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Najbliższe 24 godziny")
	return /** @type {LocalizedString} */ ("Next 24 hours")
});