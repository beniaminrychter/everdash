/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Custom_Overrides_HintInputs */



/**
* | output |
* | --- |
* | "Custom entity overrides are active." |
*
* @param {Admin_Inspector_Napper_Custom_Overrides_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_custom_overrides_hint = /** @type {((inputs?: Admin_Inspector_Napper_Custom_Overrides_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Custom_Overrides_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Aktywne są ręczne nadpisania encji.")
	return /** @type {LocalizedString} */ ("Custom entity overrides are active.")
});