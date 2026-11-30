/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ name: NonNullable<unknown> }} Tablet_Napper_Open_Sleep_DetailsInputs */



/**
* | output |
* | --- |
* | "Open {name} sleep details" |
*
* @param {Tablet_Napper_Open_Sleep_DetailsInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_open_sleep_details = /** @type {((inputs: Tablet_Napper_Open_Sleep_DetailsInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Open_Sleep_DetailsInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Otwórz szczegóły snu: ${i?.name}`)
	return /** @type {LocalizedString} */ (`Open ${i?.name} sleep details`)
});