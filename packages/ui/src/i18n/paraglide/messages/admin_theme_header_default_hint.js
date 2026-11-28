/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Header_Default_HintInputs */



/**
* | output |
* | --- |
* | "View dropdown on top with sensor badges on a second row." |
*
* @param {Admin_Theme_Header_Default_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_header_default_hint = /** @type {((inputs?: Admin_Theme_Header_Default_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Header_Default_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Rozwijana lista widoków na górze i plakietki czujników poniżej.")
	return /** @type {LocalizedString} */ ("View dropdown on top with sensor badges on a second row.")
});