/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Sleeping_SensorInputs */



/**
* | output |
* | --- |
* | "Sleeping binary sensor" |
*
* @param {Admin_Inspector_Napper_Sleeping_SensorInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_sleeping_sensor = /** @type {((inputs?: Admin_Inspector_Napper_Sleeping_SensorInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Sleeping_SensorInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Czujnik binarny snu")
	return /** @type {LocalizedString} */ ("Sleeping binary sensor")
});