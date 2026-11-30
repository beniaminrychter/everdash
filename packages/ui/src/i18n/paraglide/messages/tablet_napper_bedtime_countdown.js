/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ countdown: NonNullable<unknown> }} Tablet_Napper_Bedtime_CountdownInputs */



/**
* | output |
* | --- |
* | "Bedtime {countdown}" |
*
* @param {Tablet_Napper_Bedtime_CountdownInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_bedtime_countdown = /** @type {((inputs: Tablet_Napper_Bedtime_CountdownInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Bedtime_CountdownInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Sen nocny ${i?.countdown}`)
	return /** @type {LocalizedString} */ (`Bedtime ${i?.countdown}`)
});