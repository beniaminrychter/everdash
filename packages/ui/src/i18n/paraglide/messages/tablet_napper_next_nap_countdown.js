/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ countdown: NonNullable<unknown> }} Tablet_Napper_Next_Nap_CountdownInputs */



/**
* | output |
* | --- |
* | "Next nap {countdown}" |
*
* @param {Tablet_Napper_Next_Nap_CountdownInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_next_nap_countdown = /** @type {((inputs: Tablet_Napper_Next_Nap_CountdownInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Next_Nap_CountdownInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Drzemka ${i?.countdown}`)
	return /** @type {LocalizedString} */ (`Next nap ${i?.countdown}`)
});