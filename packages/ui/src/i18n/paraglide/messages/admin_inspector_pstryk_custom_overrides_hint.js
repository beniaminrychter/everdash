/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Custom_Overrides_HintInputs */



/**
* | output |
* | --- |
* | "Using custom sensor overrides." |
*
* @param {Admin_Inspector_Pstryk_Custom_Overrides_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_custom_overrides_hint = /** @type {((inputs?: Admin_Inspector_Pstryk_Custom_Overrides_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Custom_Overrides_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Używasz własnych nadpisań sensorów.")
	return /** @type {LocalizedString} */ ("Using custom sensor overrides.")
});