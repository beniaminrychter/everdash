/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Expected_DurationInputs */



/**
* | output |
* | --- |
* | "Expected nap duration sensor" |
*
* @param {Admin_Inspector_Napper_Expected_DurationInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_expected_duration = /** @type {((inputs?: Admin_Inspector_Napper_Expected_DurationInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Expected_DurationInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik czasu trwania drzemki")
	return /** @type {LocalizedString} */ ("Expected nap duration sensor")
});