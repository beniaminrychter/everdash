/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ time: NonNullable<unknown> }} Tablet_Napper_Bedtime_TimeInputs */



/**
* | output |
* | --- |
* | "Bedtime {time}" |
*
* @param {Tablet_Napper_Bedtime_TimeInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_bedtime_time = /** @type {((inputs: Tablet_Napper_Bedtime_TimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Bedtime_TimeInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Sen nocny ${i?.time}`)
	return /** @type {LocalizedString} */ (`Bedtime ${i?.time}`)
});