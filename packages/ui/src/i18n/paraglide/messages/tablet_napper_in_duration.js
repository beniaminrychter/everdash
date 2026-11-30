/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ duration: NonNullable<unknown> }} Tablet_Napper_In_DurationInputs */



/**
* | output |
* | --- |
* | "in {duration}" |
*
* @param {Tablet_Napper_In_DurationInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_in_duration = /** @type {((inputs: Tablet_Napper_In_DurationInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_In_DurationInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`za ${i?.duration}`)
	return /** @type {LocalizedString} */ (`in ${i?.duration}`)
});