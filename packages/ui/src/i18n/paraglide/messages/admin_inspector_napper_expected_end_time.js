/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Expected_End_TimeInputs */



/**
* | output |
* | --- |
* | "Expected nap end sensor" |
*
* @param {Admin_Inspector_Napper_Expected_End_TimeInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_expected_end_time = /** @type {((inputs?: Admin_Inspector_Napper_Expected_End_TimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Expected_End_TimeInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik końca drzemki")
	return /** @type {LocalizedString} */ ("Expected nap end sensor")
});