/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Sell_ScheduleInputs */



/**
* | output |
* | --- |
* | "Sell schedule sensor" |
*
* @param {Admin_Inspector_Pstryk_Sell_ScheduleInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_sell_schedule = /** @type {((inputs?: Admin_Inspector_Pstryk_Sell_ScheduleInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Sell_ScheduleInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Sensor harmonogramu sprzedaży")
	return /** @type {LocalizedString} */ ("Sell schedule sensor")
});