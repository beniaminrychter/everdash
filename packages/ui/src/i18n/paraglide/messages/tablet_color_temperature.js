/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Color_TemperatureInputs */



/**
* | output |
* | --- |
* | "Color temperature" |
*
* @param {Tablet_Color_TemperatureInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_color_temperature = /** @type {((inputs?: Tablet_Color_TemperatureInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Color_TemperatureInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Temperatura barwowa")
	return /** @type {LocalizedString} */ ("Color temperature")
});