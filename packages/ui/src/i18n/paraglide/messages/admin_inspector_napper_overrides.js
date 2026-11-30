/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_OverridesInputs */



/**
* | output |
* | --- |
* | "Entity overrides" |
*
* @param {Admin_Inspector_Napper_OverridesInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_overrides = /** @type {((inputs?: Admin_Inspector_Napper_OverridesInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_OverridesInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nadpisania encji")
	return /** @type {LocalizedString} */ ("Entity overrides")
});