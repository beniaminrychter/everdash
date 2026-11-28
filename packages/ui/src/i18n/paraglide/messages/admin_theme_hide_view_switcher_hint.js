/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Hide_View_Switcher_HintInputs */



/**
* | output |
* | --- |
* | "Keep sensor badges inline with the Settings button and move view switching into Settings." |
*
* @param {Admin_Theme_Hide_View_Switcher_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_hide_view_switcher_hint = /** @type {((inputs?: Admin_Theme_Hide_View_Switcher_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Hide_View_Switcher_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Wyświetlaj plakietki czujników w jednej linii z przyciskiem Ustawienia i przenieś przełączanie widoków do Ustawień.")
	return /** @type {LocalizedString} */ ("Keep sensor badges inline with the Settings button and move view switching into Settings.")
});