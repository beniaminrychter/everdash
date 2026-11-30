/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Next_BedtimeInputs */



/**
* | output |
* | --- |
* | "Next bedtime sensor" |
*
* @param {Admin_Inspector_Napper_Next_BedtimeInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_next_bedtime = /** @type {((inputs?: Admin_Inspector_Napper_Next_BedtimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Next_BedtimeInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik następnego snu nocnego")
	return /** @type {LocalizedString} */ ("Next bedtime sensor")
});