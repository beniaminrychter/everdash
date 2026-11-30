/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Last_BedtimeInputs */



/**
* | output |
* | --- |
* | "Last bedtime sensor" |
*
* @param {Admin_Inspector_Napper_Last_BedtimeInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_last_bedtime = /** @type {((inputs?: Admin_Inspector_Napper_Last_BedtimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Last_BedtimeInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik ostatniego snu nocnego")
	return /** @type {LocalizedString} */ ("Last bedtime sensor")
});