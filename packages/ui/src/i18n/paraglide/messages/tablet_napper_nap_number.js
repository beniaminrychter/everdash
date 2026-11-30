/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ number: NonNullable<unknown> }} Tablet_Napper_Nap_NumberInputs */



/**
* | output |
* | --- |
* | "Nap {number}" |
*
* @param {Tablet_Napper_Nap_NumberInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_nap_number = /** @type {((inputs: Tablet_Napper_Nap_NumberInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Nap_NumberInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Drzemka ${i?.number}`)
	return /** @type {LocalizedString} */ (`Nap ${i?.number}`)
});