/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Last_Wake_UpInputs */



/**
* | output |
* | --- |
* | "Last wake-up sensor" |
*
* @param {Admin_Inspector_Napper_Last_Wake_UpInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_last_wake_up = /** @type {((inputs?: Admin_Inspector_Napper_Last_Wake_UpInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Last_Wake_UpInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik ostatniego przebudzenia")
	return /** @type {LocalizedString} */ ("Last wake-up sensor")
});