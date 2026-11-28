/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Header_Tabs_HintInputs */



/**
* | output |
* | --- |
* | "One-tap view tabs on the left with inline sensor badges." |
*
* @param {Admin_Theme_Header_Tabs_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_header_tabs_hint = /** @type {((inputs?: Admin_Theme_Header_Tabs_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Header_Tabs_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Zakładki widoków po lewej i plakietki czujników w tej samej linii.")
	return /** @type {LocalizedString} */ ("One-tap view tabs on the left with inline sensor badges.")
});