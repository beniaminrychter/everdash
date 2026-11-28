/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Compact_HintInputs */



/**
* | output |
* | --- |
* | "Use shorter card heights and tighter top and section spacing to fit more controls on screen." |
*
* @param {Admin_Theme_Compact_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_compact_hint = /** @type {((inputs?: Admin_Theme_Compact_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Compact_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Użyj niższych kart oraz mniejszych odstępów u góry i między sekcjami, aby zmieścić więcej elementów.")
	return /** @type {LocalizedString} */ ("Use shorter card heights and tighter top and section spacing to fit more controls on screen.")
});