/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Admin_Inspector_Pstryk_Auto_LinkedInputs */



/**
* | output |
* | --- |
* | "{count} Pstryk sensors auto-linked from Home Assistant." |
*
* @param {Admin_Inspector_Pstryk_Auto_LinkedInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_auto_linked = /** @type {((inputs: Admin_Inspector_Pstryk_Auto_LinkedInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Auto_LinkedInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Automatycznie połączono ${i?.count} sensorów Pstryk z Home Assistant.`)
	return /** @type {LocalizedString} */ (`${i?.count} Pstryk sensors auto-linked from Home Assistant.`)
});